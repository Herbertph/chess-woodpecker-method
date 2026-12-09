# Retest report: MVP Woodpecker Trainer

- **Verdict: PASS** — issue #6 (board flips on every ply) is verified fixed in `cf4c68b`; the suite is green (31/31 e2e, 48/48 unit). Open issues are minor only: #3, #4 and #7.
- Spec: `docs/specs/mvp-woodpecker-trainer.md`
- Test cases: `docs/test-cases/mvp-woodpecker-trainer.md`
- Branch: `fix/board-orientation-per-ply`
- Code under test: `cf4c68b` (fix) on top of `main`/`0ae7aed` (PR #5, deployed)
- Date: 2026-12-09

## Retest of issue #6

| Step | Result |
| --- | --- |
| Read #6 and follow the reproduction (play exercise 1 and watch the orientation) | Board stays black for the whole line; no flip between the user move and the automatic reply |
| `npx playwright test e2e/play.spec.js -g "AC-7"` | **5 passed**, including TC-31 |
| Full e2e suite | **31 passed** |
| `npm test` | **48 tests passed** |
| `npm run build` | **passed** |

The fix (`src/ui/app.js`, `cf4c68b`) introduces `boardOrientation`, resolved once in `openExercise()` from the exercise's starting FEN and `state.orientation`, and renders with it instead of resolving the live side to move on every render. `flip()` now updates the pinned value and persists it. Verified behaviour:

- Exercise 1 (black to move) stays `data-orientation="black"` before, between and after every ply; the mutation observer from TC-31 records no change.
- A manual flip still survives a reload and is applied on the same-side exercise.
- Opening an exercise with the other side to move resets to auto-orientation (TC-17 still passes).
- A correct move followed by the automatic reply no longer produces the transient white/black flip.

QA commented "Verified fixed in cf4c68b..." on #6 and did not close it (the pull request closes it).

## New finding during the retest

**#7 (minor): A manual orientation survives a cycle rollover instead of auto-orienting to the new exercise.** `goNext()` nulls `exercise` before `openExercise(1)` on rollover, so `sideChanged` is false and the manual `state.orientation` is not reset to `auto`; exercise 1 of the new cycle can open with the previous exercise's manual orientation even though the side to move changed. Reproduced on `cf4c68b` and pre-existing on `main`/`0ae7aed` (not a regression of #6). Needs a manual flip on the last exercise of a cycle, once per cycle; the user can tap Flip to correct it. No failing test added (edge case outside the acceptance scenarios); TC-17 covers the normal other-side path. Exact repro and root cause are in the issue.

## What was run

| Command | Result |
| --- | --- |
| `npm test` | **48 tests passed** (6 files) |
| `npm run build` | **passed**; `dist/sw.js` emitted |
| `npm run test:e2e` | **31 passed** |

Playwright Chromium, Pixel 7 profile. No retries were needed.

## Results by acceptance criterion

| AC | Test cases | Result |
| --- | --- | --- |
| AC-1 Restore session | TC-1, TC-22 | Pass |
| AC-2 Cycle progress persists | TC-2 | Pass |
| AC-3 Wrong move rejected | TC-3, TC-21 | Pass |
| AC-4 Full solution + mate | TC-4 | Pass |
| AC-5 Exercise 11 special case | TC-5 | Pass |
| AC-6 Backup and restore | TC-6, TC-27, TC-30 | Pass |
| AC-7 Correct rendering | TC-7, TC-8, TC-20, TC-23, TC-24, **TC-31** | Pass |
| AC-8 Hint | TC-9 | Pass |
| AC-9 Solution playback | TC-10 | Pass |
| AC-10 Mid-sequence restore | TC-11 | Pass |
| AC-11 Illegal input | TC-12 | Pass |
| AC-12 Cycle rollover | TC-13 | Pass |
| AC-13 Invalid restore input | TC-14, TC-29 | Pass |
| AC-14 Jump navigation | TC-15, TC-16 | Pass |
| AC-15 Orientation | TC-17 | Pass (rollover edge case #7, minor) |
| AC-16 Offline after load | TC-18 | Pass |
| FR-1 Drag and promotion | TC-26, TC-28 | Pass |
| FR-5 Daily quota | TC-25 | Pass |
| FR-7 Keyboard play | TC-19 | Pass |

Counts: **31 test cases — 31 pass, 0 fail, 0 blocked, 0 not run.** Every acceptance criterion has at least one passing test case.

## Issues

- **#6 (major): Board flips to the side to move after every correct ply and stays flipped after the last move.** Verified fixed in `cf4c68b`; commented, open until the PR merges.
- **#1 (critical), #2 (minor flaky):** both closed by the merge of PR #5 (`0ae7aed`); the fixes remain covered by TC-29 and TC-18.
- **#3 (minor):** full-length open state accepted on restore; backlog.
- **#4 (minor):** drag interaction state not reset when the exercise changes mid-drag; existing open issue, not touched by this fix.
- **#7 (minor):** manual orientation survives a cycle rollover; found in this retest, backlog.

## Flaky tests

No retry needed in this run. The previously flaky TC-18 (`e2e/offline.spec.js`) passed; its race was removed in `13e609d`.

## Code review of the fix

Scope: `src/ui/app.js` (+13/−6) and `e2e/play.spec.js` (+34). The fix addresses the root cause at the right layer: orientation is a per-exercise view state, resolved once on open, and the render path no longer recomputes it from the position. `flip()` keeps the persisted value and the pinned value consistent. No new dependency, no rendering/security concern, and the new Playwright test asserts the absence of orientation changes with a mutation observer (stronger than checking only the final attribute). The test was renamed `TC-31 (AC-7): ...` to follow the test-case convention. One observation: the rollover path still discards the previous exercise before computing `sideChanged`, which is #7; a follow-up should pass the outgoing side explicitly instead of relying on the module variable.

## Spec issues (for the Analyst)

1. **AC-1 vs FR-7 on reopening a solved exercise.** AC-1 requires reopening at exercise 2 after exercise 1 is solved, while FR-7 asks for the "exact previous session". The implementation follows AC-1 by skipping solved exercises on startup. Suggest clarifying that FR-7 applies to unsolved/mid-sequence exercises.
2. **FR-8 quotes button labels that do not exist.** The spec says `"Download progress backup"` and `"Restore progress"`; the UI uses "Download backup", "Create backup code", "Restore from code". The flow and AC-6 pass; only the copy differs.
3. **FR-5 cycle 3 quota** is `~31/day` in the spec and `32/day` in `SCHEDULE` (correct rounding of 222/7; guidance only).

## Not covered

- A real GitHub Pages deployment of this fix: it will happen on merge; the local build is green.
- Timer pause on a hidden tab: unit-tested with mocked timers; Playwright cannot reliably hide the tab.
- Every one of the 222 exercises in the browser: the dataset safety net validates every FEN, side and UCI line; the UI is exercised on exercises 1, 2, 11 and 90.
- Under-promotion (rook/bishop/knight): not part of any solution; only produces a counted wrong move.
- The full-length-open state (#3) and the rollover orientation (#7): manual repro only, outside the automated acceptance suite.
