# DEBUG: All-day event test fails west of UTC
## Ask
The all-day event test in src/services/calendar/icalHelper.test.ts fails west of UTC and passes with TZ=UTC. Whether the code (formatDateOnly) or the test is wrong is my decision: put it to me as options before changing either. docs/STARTER.md section 9 has the trap.
## Status
done
## Model
Middle tier, row "fixes a bug that reproduces on demand"; this session runs on Opus 5.5 (top tier, dearer than needed).
## Scope
In: `src/services/calendar/icalHelper.test.ts` or `formatDateOnly()` in `src/services/calendar/icalHelper.ts` (Marshall picks which), and the docs that describe the failing test (`docs/STARTER.md` section 9, `docs/BACKLOG.md` Bugs).
Out: the calendar UI, the Google Calendar provider, every other test.
## Plan
- [x] Symptom: "generates an all-day event with VALUE=DATE format" gives `20251224` for a `2025-12-25T00:00:00Z` start on a Mac west of UTC.
- [x] Find what input the app really gives `generateVEvent()` for an all-day event.
- [x] Prove, with the real `icalHelper.ts`, what the current code and a UTC-based `formatDateOnly()` would each write in three time zones.
- [x] Decision: fix the test (Marshall, 2026-12-10).
- [x] Make the change Marshall picks; update `docs/STARTER.md` section 9 and `docs/BACKLOG.md`.
- [ ] Done gate; draft pull request.
## Acceptance
- [x] `TZ=America/Chicago npx vitest run src/services/calendar/icalHelper.test.ts`, `TZ=UTC ...` and `TZ=Asia/Tokyo ...` all pass.
- [x] Done gate (`docs/STARTER.md` section 5): `npx tsc --noEmit` clean, `npx vitest run` with no failure, `npm run build` passes. No change under `src-tauri/`, so `cargo test` and `cargo clippy` do not apply.
- [x] Docs match the code: `docs/STARTER.md` section 9 (the trap goes) and `docs/BACKLOG.md` Bugs (the line moves to In review).
- [x] What only the desktop app can prove: nothing; only the test changed.
## Stop point
After the draft pull request is open, report and wait for Marshall's review.
## Reference notes
<!-- one line per doc section used: file, heading, what it requires -->
- `docs/STARTER.md`, 9 Traps: the test fails on a Mac set to America/Chicago, passes with `TZ=UTC`; code or test not decided.
- `docs/STARTER.md`, 5 Commands and the done gate: tsc, tests, build; cargo only for `src-tauri/` changes.
- `docs/GUARDRAILS.md`, 5 Dates: date-only values go through one parse helper; a date-only string parsed as a timestamp lands on UTC midnight and shows the previous day west of UTC.
- `docs/GUARDRAILS.md`, 7 Testing and release: never mark a bug fixed without reproducing the fix.
## Progress
- File created. Docs read: `AGENTS.md` (all); `docs/STARTER.md` (all); `docs/BACKLOG.md` (all); `docs/GUARDRAILS.md` (all, sections 1, 5, 7 apply); `docs/REF_architecture.md`, `docs/REF_database.md`, `docs/REF_email_providers.md` (all, for the session's other bugs).
- Branch `fix/allday-event-test-timezone` made from `main` at `3bf6df5`.
- Ran `TZ=America/Chicago npx vitest run src/services/calendar/icalHelper.test.ts`: 1 failed ("generates an all-day event with VALUE=DATE format", wanted `DTSTART;VALUE=DATE:20251225`). `TZ=UTC`: 30 passed. `TZ=Asia/Tokyo`: 30 passed. Reproduces on demand.
- Read `src/services/calendar/icalHelper.ts`: `formatDateOnly()` uses local getters (`getFullYear`, `getMonth`, `getDate`); `parseICalDateTime()` turns a `VALUE=DATE` value into local midnight (`new Date(y, m, d)`). Generate and parse use the same convention: an all-day date is local midnight.
- Read the test (lines 50 to 63): it feeds UTC midnight (`2025-12-25T00:00:00Z`). The parse test at lines 191 to 209 expects local midnight (`new Date(2025, 6, 1)`).
- Callers of `generateVEvent()`: only `src/services/calendar/caldavProvider.ts` (create and update). `CalendarPage.tsx` (create, line 225) and `EventDetailModal.tsx` (update, line 39) never set `isAllDay`; `EventCreateModal.tsx` has no all-day control. The one path that reaches the all-day branch is `caldavProvider.updateEvent()`, which keeps `parsed.isAllDay` when editing an all-day event that came from the server.
- That path's input: `EventDetailModal` shows `toLocalISOString(new Date(start_time * 1000))` and saves `new Date(<that>).toISOString()`, so an all-day event reaches `generateVEvent()` as local midnight, never UTC midnight.
- Ran `/private/tmp/claude-501/s/893337193015/scratchpad/roundtrip.mts` (imports the real `icalHelper.ts`, parses `DTSTART;VALUE=DATE:20251225`, runs the edit path above, generates again) under three zones. Current code: `20251225`/`20251226` in America/Chicago, UTC and Asia/Tokyo. `formatDateOnly()` with UTC getters instead: right in Chicago and UTC, `20251224`/`20251225` in Tokyo (a day early). The test's UTC-midnight input with current code: a day early in Chicago only.
- Conclusion: the code is right for every input the app gives it, and switching it to UTC would break editing all-day events east of UTC. The test is wrong: it feeds UTC midnight, which the app never produces.
- SUGGESTION: `googleCalendarProvider.ts` lines 98 to 100 and 130 to 132 take an all-day date with `startTime.split("T")[0]` from a UTC ISO string, which is a day early east of UTC for a local-midnight input. No UI path sets `isAllDay` for Google today, so it is not reached.
- SUGGESTION: the calendar UI cannot create an all-day event (no control in `EventCreateModal.tsx`).
- NEEDS DECISION: fix the test (recommended) or the code. Put to Marshall as options.
- Decision (Marshall, 2026-12-10, from the options): fix the test. No code change.
- Edited `src/services/calendar/icalHelper.test.ts`: the test's start and end are now `new Date(2025, 11, 25).toISOString()` and `new Date(2025, 11, 26).toISOString()`, local midnight, with a comment saying why.
- Ran `TZ=<zone> npx vitest run src/services/calendar/icalHelper.test.ts` for America/Chicago, UTC, Asia/Tokyo, Pacific/Honolulu, Pacific/Kiritimati: `Tests 30 passed (30)` in each.
- Edited `docs/STARTER.md` section 9: the "One test fails west of UTC" trap is replaced by "An all-day date is local midnight". Edited `docs/BACKLOG.md`: the Bugs line is removed and an In review line added.
- Done gate on this Mac (America/Chicago): `npx tsc --noEmit` clean; `npx vitest run` `Test Files 135 passed (135)`, `Tests 1582 passed (1582)`; `npm run build` `built in 3.27s` (only the existing chunk-size warning). No change under `src-tauri/`, so `cargo test` and `cargo clippy` were not run.
- Pushed `fix/allday-event-test-timezone` to GitHub (red-stick-digital/velo) and opened draft PR #10, assigned to and review requested from `marshall-naquin-rsd`. Stop point reached.
- Merged on Marshall's word on 2026-12-12 as PR #10 (merge commit `735a3c1`), after `main` was merged into the branch and the done gate rerun. Moved to `docs/archive/`.
