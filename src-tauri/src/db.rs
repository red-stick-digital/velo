//! SQLite connection setup for the `sqlite:velo.db` database.
//!
//! tauri-plugin-sql opens the database with sqlx's default pool (up to 10
//! connections, rollback journal). The frontend runs multi-statement
//! transactions as separate `BEGIN` / statement / `COMMIT` calls, and with a
//! pool each call can land on a different connection. One connection then
//! holds the write lock while another waits on it, which shows up as
//! `SQLITE_BUSY` (code 5) "database is locked" during IMAP sync (issue #240).
//!
//! This module replaces the plugin's preloaded pool with a single-connection
//! pool in WAL mode, so every statement of a transaction runs on the same
//! connection and readers never block the writer.

use std::str::FromStr;
use std::time::Duration;

use sqlx::sqlite::{SqliteConnectOptions, SqliteJournalMode, SqlitePoolOptions, SqliteSynchronous};
use tauri::{AppHandle, Manager, Runtime};
use tauri_plugin_sql::{DbInstances, DbPool};

/// Database key used by the frontend (`Database.get("sqlite:velo.db")`)
/// and listed under `plugins.sql.preload` in tauri.conf.json.
pub const DB_KEY: &str = "sqlite:velo.db";
const DB_FILE: &str = "velo.db";

/// Build the connection options used for Velo's database file.
pub fn connect_options(path: &std::path::Path) -> Result<SqliteConnectOptions, String> {
    let url = format!("sqlite:{}", path.to_string_lossy());
    Ok(SqliteConnectOptions::from_str(&url)
        .map_err(|e| format!("Invalid database path: {e}"))?
        .create_if_missing(true)
        .journal_mode(SqliteJournalMode::Wal)
        .synchronous(SqliteSynchronous::Normal)
        .busy_timeout(Duration::from_secs(30))
        .foreign_keys(true))
}

/// Pool options: exactly one connection, so `BEGIN` .. `COMMIT` issued as
/// separate calls from the frontend always share a connection.
pub fn pool_options() -> SqlitePoolOptions {
    SqlitePoolOptions::new()
        .max_connections(1)
        .min_connections(1)
        .acquire_timeout(Duration::from_secs(60))
        // Never recycle the connection: an idle timeout or max lifetime
        // could close it while a frontend transaction is open.
        .idle_timeout(None)
        .max_lifetime(None)
}

/// Replace the plugin's preloaded pool for `sqlite:velo.db` with a
/// single-connection WAL pool. Must run after the SQL plugin is set up and
/// before the frontend touches the database.
pub fn install_single_connection_pool<R: Runtime>(app: &AppHandle<R>) -> Result<(), String> {
    let dir = app
        .path()
        .app_config_dir()
        .map_err(|e| format!("No app config dir: {e}"))?;
    std::fs::create_dir_all(&dir).map_err(|e| format!("Couldn't create app config dir: {e}"))?;
    let options = connect_options(&dir.join(DB_FILE))?;

    tauri::async_runtime::block_on(async {
        let pool = pool_options()
            .connect_with(options)
            .await
            .map_err(|e| format!("Failed to open database: {e}"))?;

        let instances = app.state::<DbInstances>();
        let mut map = instances.0.write().await;
        if let Some(DbPool::Sqlite(old)) = map.insert(DB_KEY.to_string(), DbPool::Sqlite(pool)) {
            old.close().await;
        }
        Ok(())
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn transaction_statements_share_one_connection() {
        let dir = std::env::temp_dir().join(format!("velo-db-test-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let path = dir.join("t.db");
        let _ = std::fs::remove_file(&path);

        let pool = pool_options()
            .connect_with(connect_options(&path).unwrap())
            .await
            .unwrap();

        let mode: (String,) = sqlx::query_as("PRAGMA journal_mode")
            .fetch_one(&pool)
            .await
            .unwrap();
        assert_eq!(mode.0.to_lowercase(), "wal");

        sqlx::query("CREATE TABLE t (id INTEGER)").execute(&pool).await.unwrap();

        // Mirrors the frontend: BEGIN, writes, and COMMIT as separate calls
        // through the pool. With a multi-connection pool this pattern is what
        // produced SQLITE_BUSY; with one connection it must succeed.
        sqlx::query("BEGIN").execute(&pool).await.unwrap();
        let mut handles = Vec::new();
        for i in 0..20 {
            let p = pool.clone();
            handles.push(tokio::spawn(async move {
                sqlx::query("INSERT INTO t (id) VALUES (?)")
                    .bind(i)
                    .execute(&p)
                    .await
                    .unwrap();
            }));
        }
        for h in handles {
            h.await.unwrap();
        }
        sqlx::query("COMMIT").execute(&pool).await.unwrap();

        let count: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM t")
            .fetch_one(&pool)
            .await
            .unwrap();
        assert_eq!(count.0, 20);

        pool.close().await;
        let _ = std::fs::remove_dir_all(&dir);
    }
}
