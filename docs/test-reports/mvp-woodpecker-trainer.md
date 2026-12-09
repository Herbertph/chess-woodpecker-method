# Retest report: MVP Woodpecker Trainer

- **Verdict: PASS** — issue #1 is verified fixed in `ee06ad8`; the full suite is green (30/30 e2e, 48/48 unit). One minor issue (#3) stays open as backlog; #1 and #2 stay open until the pull request merges (QA does not close issues).
- Spec: `docs/specs/mvp-woodpecker-trainer.md`
- Test cases: `docs/test-cases/mvp-woodpecker-trainer.md`
- Branch: `feature/mvp-woodpecker-trainer`
- Code under test: `ee06ad8` (fix) on top of `13e609d` (test commit)
- Date: 2026-12-09

## Retest of issue #1

| Step | Result |
| --- | --- |
| Read #1 and follow the reproduction (restore the backup with `open.moves: ["a1a8"]`) | Restore rejected; stored state untouched; no page error; board renders after a reload |
| `npx playwright test e2e/backup.spec.js -g "TC-29"` | **1 passed** |
| Full e2e suite | **30 passed** |
| `npm test` | **6 files, 48 tests passed** (new unit test for the prefix rule included) |
| `npm run build` | **passed** |

The fix (`src/engine/storage.js`, `ee06ad8`) adds `isSolutionPrefix`: every stored `open.moves` must be a prefix of the exercise UCI line, and an entry with an illegal, off-line or over-long move list makes `normalizeState` return null. `importBackup` therefore rejects it before `applyImportedState` can overwrite `localStorage`, and `loadState` falls back to a fresh state instead of crashing. The legit case of a missing reply (odd-length prefix) is still accepted, which TC-30 now pins for the restore flow.

QA commented "Verified fixed in ee06ad8. TC-29 passes; full suite passes." on #1 and did not close it.

## What was run

| Command | Result |
| --- | --- |
| `npm test` | **48 tests passed** (6 files) |
| `npm run build` | **passed**; `dist/sw.js` emitted |
| `npm run test:e2e` | **30 passed** |

Playwright Chromium, Pixel 7 profile. No retries were needed in this run; the previously flaky TC-18 passed in the full suite.

## Results by acceptance criterion

| AC | Test cases | Result |
| --- | --- | --- |
| AC-1 Restore session | TC-1, TC-22 | Pass |
| AC-2 Cycle progress persists | TC-2 | Pass |
| AC-3 Wrong move rejected | TC-3, TC-21 | Pass |
| AC-4 Full solution + mate | TC-4 | Pass |
| AC-5 Exercise 11 special case | TC-5 | Pass |
| AC-6 Backup and restore | TC-6, TC-27, TC-30 | Pass |
| AC-7 Correct rendering | TC-7, TC-8, TC-20, TC-23, TC-24 | Pass |
| AC-8 Hint | TC-9 | Pass |
| AC-9 Solution playback | TC-10 | Pass |
| AC-10 Mid-sequence restore | TC-11 | Pass |
| AC-11 Illegal input | TC-12 | Pass |
| AC-12 Cycle rollover | TC-13 | Pass |
| AC-13 Invalid restore input | TC-14, TC-29 | Pass |
| AC-14 Jump navigation | TC-15, TC-16 | Pass |
| AC-15 Orientation | TC-17 | Pass |
| AC-16 Offline after load | TC-18 | Pass |
| FR-1 Drag and promotion | TC-26, TC-28 | Pass |
| FR-5 Daily quota | TC-25 | Pass |
| FR-7 Keyboard play | TC-19 | Pass |

Counts: **30 test cases — 30 pass, 0 fail, 0 blocked, 0 not run.** Every acceptance criterion has at least one passing test case.

## Issues

- **#1 (critical): A restore with an illegal in-progress move overwrites progress and leaves the board broken.** Verified fixed in `ee06ad8`; commented on the issue. Open only until the PR merges (merging closes it).
- **#2 (minor, flaky-test): Offline acceptance test races the automatic opponent reply.** Fixed in the test commit `13e609d`; verified in this and the previous full run. Open until the PR merges.
- **#3 (minor, open, backlog): A restored state with the full solution already played leaves the exercise unsolvable.** Found during the retest while probing the new prefix rule: a **complete** `open.moves` with `solvedInCycle: false` passes the prefix check, opens on the mate position with "0 moves to play", and Hint/Solution can no longer finish it. Crafted/corrupted backups only; no crash. Sibling of #1, outside the ACs. Suggested follow-up: reject a full-length open list unless the entry is marked solved (or normalize it to solved). Not automated in the acceptance suite (outside the ACs); exact payload and repro are in the issue.

## Flaky tests

- `e2e/offline.spec.js` › `TC-18 (AC-16)`: no failure in this run; the race was removed in `13e609d` and every run since passes. Logged in #2.

## Spec issues (for the Analyst)

1. **AC-1 vs FR-7 on reopening a solved exercise.** AC-1 requires reopening at exercise 2 after exercise 1 is solved, while FR-7 asks for the "exact previous session" (the app remains on exercise 1 after solving it; Next is a separate action). The implementation follows AC-1 by skipping solved exercises on startup. Suggest clarifying that FR-7 applies to unsolved/mid-sequence exercises.
2. **FR-8 quotes button labels that do not exist.** The spec says `"Download progress backup"` and `"Restore progress"`; the UI uses "Download backup", "Create backup code", "Restore from code". The flow and AC-6 pass; only the copy differs.
3. **FR-5 cycle 3 quota** is `~31/day` in the spec and `32/day` in `SCHEDULE` (the correct rounding of 222/7, guidance only).

## Code review of the fix

Scope: `src/engine/storage.js` (+14/−3) and `tests/storage.test.js` (+16). The change keeps validation at the storage boundary, right where the bug was, and does not add UI-side special cases. `isSolutionPrefix` is pure, uses the existing `getExercise`, and is covered by a unit test for the illegal/off-line, invalid-storage and accepted-prefix paths. No new dependency, no secret, no rendering concern. Two observations, neither blocking:

- The prefix rule does not enforce consistency between `open` and `solvedInCycle`, which is the remaining gap in #3. A full-length open list is a prefix too.
- `sanitizeEntry` now takes `num`; the call site converts the key with `Number(key)` after `isValidNum(key)`, so the lookup is unambiguous. Fine.

The Front-End Dev's UI changes from the previous review are unchanged; the contrast, keyboard and touch-target checks from the full run still pass.

## Not covered

- A real GitHub Pages deployment: workflows were reviewed and the local build is green; deployment only runs on merge to `main`.
- Timer pause on a hidden tab: unit-tested with mocked timers; Playwright cannot reliably hide the tab.
- Every one of the 222 exercises in the browser: the dataset safety net validates every FEN, side and UCI line; the UI is exercised on exercises 1, 2, 11 and 90.
- Under-promotion (rook/bishop/knight): not part of any solution; only produces a counted wrong move.
- The full-length-open state from #3: manual repro only, outside the ACs.
