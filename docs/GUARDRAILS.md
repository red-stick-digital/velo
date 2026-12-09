# Guardrails: Velo

Version: 2026-12-09

Lessons learned on earlier projects, kept to the ones that fit a desktop email client on Tauri, Rust, React and local SQLite. Lines marked PROVISIONAL are new for Velo and wait on Marshall's acceptance. Read section 1 on every task, then each section whose heading matches the work. This repo is public, so the lessons are written without naming where they were learned. A lesson learned on this project goes in `docs/STARTER.md` section 9 or the REF for its area; a rule that would hold on any project is added here (Adding a rule).

## 1. Always

- Read the docs for the installed major version of a framework before writing against it (Tauri v2, React 19, Tailwind 4, TipTap 3, Vite 7, Vitest 4). APIs change between majors, and what a model remembers is usually the previous one.
- One source of truth per fact, across stores as well as within one. A second copy is a regenerable cache or it does not exist.
- Define shared facts once and import them: app id, ports, URLs, provider endpoints, setting keys, and the hosts the content security policy allows.
- Never ship a privileged secret in the app bundle or the repo. A secret the user supplies stays on the user's machine, encrypted.
- Run the type check, the tests, and the production build before every push.
- Ship vertical slices: schema change, service, UI, and test together. No commented-out features, placeholder function bodies, or "ready for later" tables. An unfinished feature hides behind a setting, not a comment.
- Break every piece of work into small chunks that each carry a pass or fail check. The riskiest work shipped as one chunk stalls and cannot be debugged.
- Build the interface and one implementation; no second implementation until a real second consumer exists.
- Turn a rule into a test, type, or check whenever one can express it.
- Edit the generator's source, never the generated file (lock files, `src-tauri/gen/`, generated schemas).
- Stamp dates by tool, never by hand.
- A doc sentence that quotes a check's own search pattern makes that check hit the doc. Describe the check in words.

## 2. Data

### Access

- One module per area owns its tables (`src/services/db/` and the service for that area). No query in a component, hook, or store.
- Every write checks its result. Zero rows changed is a failure, not a success.
- Taking a field off a form means taking it off the save, or the handler writes its empty value on every save.
- Build a record that spans rows (a thread and its messages, a message and its attachments) in one transaction.
- Never enforce a data rule only in the UI. The database constraint or the service is the rule; the UI is a convenience.
- Do send-once and claim-once work (scheduled send, follow-up, queued operations) as one conditional update in the database, never with UI state or a disabled button.
- Never keep a preference in two places.
- Sanitize HTML when it is shown and again before it is stored or sent, and measure length limits against what is stored.

### Schema and migrations

- One ordered list of migrations, applied the same way on every machine. No SQL run by hand against a user's database.
- A migration that has shipped is never edited. A change is a new migration.
- Schema changes are additive where an older build may open the same database. Stop reading a column in one release and drop it in a later one.
- Status and kind columns are checked against a fixed list, never free text.
- Never store the same fact twice: a derived column that is a pure function of its siblings, or a count on both a parent and its rows.
- Ship a backfill with every new derived column, or existing rows stay empty.
- Read a constraint before recommending an option that depends on it.
- Never seed a test from a real user's data.

## 3. Credentials and sign-in

- Store every token, password, and key encrypted, and decrypt only where it is used. (New for Velo, PROVISIONAL.)
- OAuth on a native app uses PKCE and a random `state`, checked on return. (New for Velo, PROVISIONAL.)
- Never put a single-use token where a scanner or preview can spend it before the user does.
- Record the account an action was taken for separately from the account that took it.
- An error message that hides whether an account exists gives no debugging signal. Log the provider's own error body where the user cannot see it.

## 4. Sending email

- One send path reads the credentials, builds the message, and records the result. Never report success when the send failed.
- Blind copy recipients go in the envelope, never in the headers the server passes on. (New for Velo, PROVISIONAL.)
- A message stored as a template, not as its rendering, needs a test that captures what was actually sent.
- Stub sending in tests from the first test, and use addresses on reserved domains (`example.com`).

## 5. Dates

- Date-only values go through one parse helper. Parsing a date-only string as a full timestamp lands on UTC midnight and shows the previous day west of UTC.
- Count years from the anniversary, never `days / 365`. Test recurring dates across year and month ends.
- Keep every scheduled job in one checked-in list with its interval.
- Store timestamps in UTC and decide the calendar (week start, local zone) once.

## 6. Secrets

- No secrets in docs, settings files, test fixtures, or task logs. Name where a credential lives, never its value.
- Update the content security policy in the same change that adds a host, and keep the allowed hosts in one place.
- Confirm which account, machine, or repository a tool is pointed at before running a fix.

## 7. Testing and release

- Never merge on red, tick a test because the function exists, or mark a bug fixed without reproducing the fix end to end.
- Each test owns its data and cleans it up. A swallowed cleanup error breaks an unrelated test later.
- Green tests say nothing about how a screen reads. Before reporting a UI change, look at it in the app.
- A handler that catches an integration's error so the main action still succeeds must log the provider's error body.
- Writes to real data wait until the tests pass against fixtures.
- Document only the services and build targets in use.

## 8. AI features

- The model proposes; deterministic code validates, gates, and performs the change. The model never writes to the database, sends mail, or calls a connector directly.
- Tracing and replay come before the first real model call, and test fixtures include hostile content (prompt injection in a mail body).
- Any outbound message that combines private mail with a recipient or link taken from untrusted content is held for the user's confirmation.

## 9. Tauri, Rust and the webview

New for Velo, PROVISIONAL until Marshall accepts it.


- A new plugin or command needs its permission in `src-tauri/capabilities/default.json`; a new outbound host needs the content security policy. Widen neither to get past an error.
- Work that must keep running when the window is hidden, or that holds a socket, belongs in Rust, not in a webview timer.
- Every Tauri command returns a typed error the frontend can show; it never panics on bad input from the network.
- Desktop-only plugins and APIs (tray, global shortcut, autostart, single instance, updater, extra windows) are gated so a mobile target still builds.

## Adding a rule

One line under the right heading: the rule and why. Bump the version date. Put a lesson that only holds on this project in `docs/STARTER.md` section 9 instead.
