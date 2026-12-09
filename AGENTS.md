# Working rules: Velo

Marshall owns this fork and approves every result. Velo is a desktop email client (Tauri v2, Rust, React 19, TypeScript, local SQLite) copied from `avihaymenahem/velo`, Apache-2.0, and detached from upstream's fork network on 2026-12-09. This repo, `red-stick-digital/velo`, is public: everything committed here can be read by anyone.

## Read before you start

| The task touches | Read first |
|---|---|
| Anything | `docs/STARTER.md`: what the fork is, its binding rules, commands, the done gate, traps. Then `docs/BACKLOG.md` for where the work stands |
| The app's layers, windows, Tauri commands, startup, routing, stores, or cross-window events | `docs/REF_architecture.md` |
| A table, column, migration, query helper, or the SQLite connection | `docs/REF_database.md` |
| Gmail, IMAP, SMTP, sync, threading, sending, drafts, labels and folders, or the offline queue | `docs/REF_email_providers.md` |
| Passwords, OAuth tokens, API keys, encryption, the content security policy, HTML rendering, or phishing checks | `docs/REF_security.md` |
| An AI feature or provider | `docs/REF_ai.md` |
| CI workflows, packaging, signing, versioning, the auto-updater, or a release | `docs/REF_build_and_release.md` |
| The iOS app, or anything that must also run on mobile | `docs/REF_mobile_readiness.md` |
| A stack-level choice (data access, schema, credentials, email, dates, secrets, testing, AI) | `docs/GUARDRAILS.md`: section 1, then each section whose heading matches |

Most tasks touch more than one row. Read every row that applies. `docs/architecture.md`, `docs/development.md`, `docs/keyboard-shortcuts.md`, `README.md` and `CONTRIBUTING.md` are the public overview docs, first written upstream and corrected against the code on 2026-12-09 (Marshall, 2026-12-09); keep them correct when a change touches what they say. Where they and a REF disagree, the REF and the code win.

## Rules

1. **Docs first.** Read the rows above that apply before opening code, writing a plan, or running a command. Open code only for what the docs do not answer and for the files you will change. Your first Progress line (or first reply, for a quick fix) names each doc and heading you read. A doc over 40,000 bytes (`wc -c`) is not read whole: list its headings (`grep -n '^#' <file>`) and read the sections that match.
2. **The Ask is the scope.** Do what the Ask and the Plan say and stop at the Stop point. No next phase, cleanup, refactor, or "while I'm here" fix. Write anything else worth doing as `SUGGESTION:` in Progress (or in the reply, for a quick fix) and leave it alone.
3. **Never fill a blank.** If a step needs a value you do not have (a name, wording, a column, a setting, a design choice), write `NEEDS DECISION: <what and why>` and put the question to Marshall as tappable options, the recommended one first. A question never stops the rest of the work. Where the answer is needed to go on and the choice can be undone, go on with the recommended option on your draft pull request, mark it `PROVISIONAL` in the task file and the pull request description, and list every provisional choice in your final reply. Nothing provisional is merged. Never provisional, these wait for his answer: a migration, how credentials are stored, the send path, anything that deletes mail, anything merged into `main`, a release, and any change to a GitHub setting or secret. A guess that turns out right still breaks this rule unless it was marked PROVISIONAL and asked.
4. **Verify before stating.** A file, function, command, column, or count you name was opened or run in this session, or read in a REF in this session and cited (file, heading), or it is marked `unverified`. A cause is a hypothesis until a test or a line of code proves it. Where code and a doc disagree, the code is the fact and the doc is fixed in the same step.
5. **One home per fact.** Before adding a function, constant, query, type, or doc statement, search for the one that already exists and extend it. Never a second copy. Docs point at what a file already records (`package.json`, `Cargo.toml`, `migrations.ts`, `tauri.conf.json`); they do not restate it.
6. **Docs move with the code.** When a change adds, renames, moves, or removes something a doc describes, fix that doc in the same step. When you had to open code because a doc was silent or wrong, add the fact then. This covers as-built facts only; a doc's rules change only on Marshall's decision (rule 3). If no REF covers the area, write `SUGGESTION:` naming what is missing; a new REF is Marshall's call.
7. **Log as you go.** In a task file, add one Progress line after each command, each file opened for a decision, and each conclusion. In a debug, log each attempt before making the next, so nothing is tried twice. Findings that live only in chat do not count. Never log, estimate, or report hours, minutes, or day counts unless Marshall asks.
8. **Done means proven.** Every Acceptance line was run and its output pasted into Progress. The done gate in `docs/STARTER.md` section 5 is green with nothing skipped, or each step that could not run is named with the reason. A checklist with an unchecked box is not done, and "should work" is not a status. A change that only the desktop app can prove says so, and stays unaccepted until Marshall has tried it.
9. **When stuck, stop.** After two failed attempts at the same thing, or when two docs conflict, write it in Progress, set Status to `blocked`, and ask. Never delete or skip a test, loosen a check, widen a Tauri permission or the content security policy, or bypass a guard to get past a failure.
10. **A reported problem is real.** Assume the steps were followed as described. Check the implementation before asking for a retry.
11. **Off limits unless the Ask names them:** this file, `docs/GUARDRAILS.md`, the rules sections of `docs/STARTER.md`, other task files, anything already released (tags, published builds), and generated files (`package-lock.json`, `Cargo.lock`, `src-tauri/gen/`) except through the tool that writes them.
12. **No secrets and no personal detail anywhere in docs, code, task logs, tests, or chat.** No keys, tokens, passwords, client IDs, or real mailbox contents: name where a credential lives, never its value. Test fixtures use invented addresses on reserved domains (`example.com`). This repo is public, so nothing from Marshall's other projects or his own mail goes in it.
13. **`docs/STARTER.md` is not a changelog.** Change it only when a fact in it changed. A finished piece of work goes in `docs/archive/HISTORY.md`.
14. **Recommend the cheapest safe model.** Before changing anything, name the tier the table below gives for this task, the one row that decided it, and the model you are running on (or "unknown"). Decide from what the task touches, never from how confident you feel. If you are on a cheaper tier than the table gives, stop and say so (on a fallback model, follow "Fallback models"). If you are on a dearer one, say so and carry on; Marshall chooses whether to switch.
15. **How a reply to Marshall is written.** (1) Every line of a reply is numbered, never bulleted, and the numbers run once across the whole session without restarting, so a number he quotes back names exactly one line (Marshall, 2026-12-09). (2) Every step or finding that concerns an outside service says which one: GitHub, the upstream repo, Apple, Google, Microsoft, or an AI provider. (3) Every decision is put to him as tappable options, the recommended option first, with an "Other" option on every card, never as a list of questions in prose (Marshall, 2026-12-09). (4) No em dashes. Numbered steps inside docs and task files keep their own numbering.

## Model tiers

The highest row that matches wins. An upgrade can be planned on the top tier and its phases run on a cheaper one: give each phase in the Plan its own tier.

| Tier | Use when the task | Models as of 2026-12-09 |
|---|---|---|
| Top | touches a migration, credential storage or OAuth, the send path, deleting mail, the Tauri permissions or content security policy, or a release; crosses the Rust and TypeScript layers; changes a rule a doc records; has no REF covering its area; is a bug with no known cause; has failed twice on a cheaper tier (rule 9); or is the plan for an upgrade | Fable 5.2 or Opus 5.5 |
| Middle | builds or changes a feature inside one layer, following a pattern a REF records; writes tests; fixes a bug that reproduces on demand | Sonnet 5.5 |
| Cheapest | changes copy, help content, or docs; restyles with existing classes; follows a recipe in `docs/STARTER.md` section 8 step by step; makes a mechanical rename that the done gate proves | Haiku 5.5 |

Always top tier on this project: SQLite migrations, credential encryption and OAuth tokens, the send path (recipients, Bcc, raw MIME), and anything that deletes mail locally or on the server.

When a phase hits a problem on any tier, stop and take it up a tier to resolve it.

## Fallback models

Marshall falls back to other models when the usual ones run out. They work faster and check less, so the process does the checking. On one of them, or when you cannot tell which model you are:

1. Say so in your first reply, with the tier the task needs.
2. Cheapest-tier work proceeds as usual.
3. Middle-tier work always gets a task file, and Marshall approves its Plan before the first change, unless a top-tier session wrote the Plan. Follow the Plan exactly: no file, step, or design choice it does not name.
4. Top-tier work waits for a top-tier model unless Marshall says in this task to go ahead. Then it runs one phase per session under item 3.
5. Run the done gate after every Plan step and paste its output before starting the next. Never carry a red gate forward.
6. Put `Review: pending (<model>)` under Status. The task is not done until a top-tier session or Marshall has reviewed the diff and removed that line.

## Branches and pull requests

1. `main` is the only long-lived branch. Work happens on a short branch and reaches `main` by pull request; nothing is pushed to `main` directly.
2. Every pull request opens as a draft, carries the template in `.github/pull_request_template.md`, and is assigned to Marshall for review.
3. Only Marshall merges into `main`, or a session on his word for that pull request. Exception: once Marshall has reviewed a docs-only pull request once, the session that opened it may merge it without asking again (Marshall, 2026-12-09). Code, migrations and releases still wait for his word.
4. Commit messages follow Conventional Commits (`.claude/skills/commit/SKILL.md`), because release-please reads them (`docs/REF_build_and_release.md`).
5. One concern per pull request: a docs-only change does not ride along with code. Nothing from this repo is offered back to upstream (Marshall, 2026-12-09).

## Task files

Work gets a task file in `docs/` when it changes more than three files, touches anything in the always-top-tier list, or will not finish in one session. Name it for the work: `TASK_` (a build or a check), `UPGRADE_` (a change to something that works), `DEBUG_` (a bug, or a contradiction between docs). If the file already exists, continue from its last Progress line; never overwrite it. Anything smaller is a quick fix: no task file, the same rules, and the reply names the docs read and the checks run.

A new task file is this skeleton and nothing else. Do not copy rules or project sections into it; cite them in Reference notes. Keep it under 750 lines by moving lasting facts into a REF.

```md
# <TASK|UPGRADE|DEBUG>: <short name>
## Ask
<the request, copied verbatim>
## Status
not started | in progress | blocked | done
## Model
<tier, the table row that decided it, and the model this session runs on>
## Scope
In: <what this touches>
Out: <what it must not touch>
## Plan
- [ ] <steps; an upgrade lists phases, each with its tier; a debug lists the symptom, then one line per attempt not yet made>
## Acceptance
- [ ] <command to run and what it must show>
- [ ] Docs match the code: <doc and heading for each change, or "no doc change" and why>
- [ ] What only the desktop app can prove: <steps for Marshall to try, or "nothing">
## Stop point
<where to stop and report>
## Reference notes
<!-- one line per doc section used: file, heading, what it requires -->
## Progress
- File created. Docs read: <file, heading; ...>
```

## When Marshall has accepted the result

1. Add an entry at the top of `docs/archive/HISTORY.md`: date, what changed, the pull request, and the task file's name.
2. Put any lesson where the next agent will meet it: the REF for that area, or `docs/STARTER.md` section 9 if it is a trap.
3. Move the task file to `docs/archive/`, and update `docs/BACKLOG.md`.
