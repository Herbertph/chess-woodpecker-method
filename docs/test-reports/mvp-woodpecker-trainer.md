# Test report: MVP Woodpecker Trainer

- **Verdict: PASS** — FR-10/AC-17 (dataset update keeps progress) works on the corrected dataset, the full suite is green (34/34 e2e, 51/51 unit) and the build passes. Open issues are minor only: #3, #4, #7, #9 and #10.
- Spec: `docs/specs/mvp-woodpecker-trainer.md`
- Test cases: `docs/test-cases/mvp-woodpecker-trainer.md`
- Branch: `feature/corrected-dataset`
- Code under test: `e4be536` (repair on load) and `7b3c6a9` (corrected dataset + spec FR-10/AC-17)
- Date: 2026-12-10

## What was run

| Command | Result |
| --- | --- |
| `npm test` | **51 tests passed** (6 files; includes the full dataset safety net) |
| `npm run build` | **passed**; `dist/sw.js` emitted |
| `npm run test:e2e` | **34 passed** (final run, 51 s) |

Playwright Chromium, Pixel 7 profile. TC-6 and TC-30 are now marked `test.slow()` after the timeout flake documented in #10; the final run passed without retries.

## FR-10 / AC-17 — dataset update keeps progress

| Test case | Result | What it proves |
| --- | --- | --- |
| TC-32 | Pass | A stored exercise-14 session on the obsolete line (`d8d3`, `f1g2`, `h4e1`) opens at the exercise start with the corrected dataset; 2 errors, 15 s, hint flag, the solved mark on exercise 2, cycle 2, history and orientation are all preserved; `open.moves` becomes `[]` with the elapsed time kept; the raw previous state is in `woodpecker-trainer/quarantine`; an invalid base64 restore still fails without touching state or quarantine; the repaired session plays the corrected line (`d8d3` → automatic reply). |
| TC-33 | Pass | A session that is still a valid prefix (`d8d3`, `f1g2`) is kept exactly as saved and nothing is quarantined. |
| TC-34 | Pass | A shape-valid backup with the obsolete sequence is rejected by the strict import (`That is not a Woodpecker trainer backup.`), the stored state is untouched, no quarantine is created and the error count stays 1. This is the AC-17 "imported backups stay strict" clause. |

Repair evidence from TC-32: `quarantine` is byte-for-byte the raw seeded state; the repaired entry keeps `errors: 2`, `timeMs: 15000`, `usedHint: true`, `solvedInCycle: false` and `open.elapsedMs >= 4200`, with only `open.moves` reset. The board shows exercise 14's start FEN, the header shows `1 / 222` solved and the app lands on the current exercise.

### Dataset validation

- The corrected file changes exactly **40 records**: 40 solution lines (`san`+`uci`), 3 mate flags (#138 false→true, #168 true→false, #205 false→true), 1 title (#143, now Fischer–Gligorić), and exercise 185's FEN is the confirmed `2Ppp3` (unchanged from the previous commit). This matches the spec's Data section.
- The safety net in `tests/exercises.test.js` is green: 222 records, all FENs legal with one king per side, side matches the FEN turn, all 221 solutions play legally move by move, every `mate: true` line ends in checkmate and no other line does, stored SAN matches UCI-generated SAN apart from `+`/`#`, and exercise 11 is still the documented empty-solution case.
- Exercise 90 still exercises the promotion path (TC-28 green); exercise 14's corrected line is the fixture for TC-32/TC-33.

## Results by acceptance criterion

| AC | Test cases | Result |
| --- | --- | --- |
| AC-1 Restore session | TC-1, TC-22 | Pass |
| AC-2 Cycle progress persists | TC-2 | Pass |
| AC-3 Wrong move rejected | TC-3, TC-21 | Pass |
| AC-4 Full solution + mate | TC-4 | Pass |
| AC-5 Exercise 11 special case | TC-5 | Pass |
| AC-6 Backup and restore | TC-6, TC-27, TC-30 | Pass |
| AC-7 Correct rendering | TC-7, TC-8, TC-20, TC-23, TC-24, TC-31 | Pass |
| AC-8 Hint | TC-9 | Pass |
| AC-9 Solution playback | TC-10 | Pass |
| AC-10 Mid-sequence restore | TC-11 | Pass |
| AC-11 Illegal input | TC-12 | Pass |
| AC-12 Cycle rollover | TC-13 | Pass |
| AC-13 Invalid restore input | TC-14, TC-29 | Pass |
| AC-14 Jump navigation | TC-15, TC-16 | Pass |
| AC-15 Orientation | TC-17 | Pass (rollover edge case #7, minor) |
| AC-16 Offline after load | TC-18 | Pass |
| **AC-17 Dataset update keeps progress** | **TC-32, TC-33, TC-34** | **Pass** |
| FR-1 Drag and promotion | TC-26, TC-28 | Pass |
| FR-5 Daily quota | TC-25 | Pass |
| FR-7 Keyboard play | TC-19 | Pass |

Counts: **34 test cases — 34 pass, 0 fail, 0 blocked, 0 not run.** Every acceptance criterion has at least one passing test case.

## Issues

- **#9 (minor, new): Clear progress leaves the quarantined copy of the old progress in localStorage.** Reproduced on `e4be536`: after a repair writes the quarantine, Settings → Clear progress resets the main key but keeps the full previous state in `woodpecker-trainer/quarantine`, while the Progress copy promises that everything is removed. No crash, no remote exposure; the decision is either to delete the quarantine on clear or to state that a recovery snapshot is kept.
- **#10 (minor, flaky-test, new): Backup round-trip tests exceed the 30 s Playwright timeout under full-suite load.** TC-6 timed out in 2 of 3 full-suite runs and TC-30 in 1 of 3 (both pass in isolation in ~15–16 s; the page snapshot showed a healthy app). Fixed by marking both tests `test.slow()` (90 s) without touching assertions; commented on the issue, open until the PR merges.
- #3, #4 and #7 remain open as minor backlog items (restore full-line state, drag state across exercise change, orientation across a cycle rollover).
- #1, #2 and #6 are closed (verified in earlier retests; the fixes are covered by TC-29, TC-18 and TC-31).

## Flaky tests

- TC-6/TC-30 as described in #10. Failure rate observed in this turn: TC-6 2/3 full runs, TC-30 1/3; both 0/2 in isolation. Root cause is test timeout headroom under 6 parallel workers, not product behaviour. After `test.slow()` the final full run was green.
- TC-18 (offline) passed in all runs; its race was fixed earlier.

## Code review of the change

Scope: `src/engine/storage.js` (+58/−10), `src/data/woodpecker-easy-222.json` (40 corrected records), `docs/specs/...` (FR-10/AC-17, FR-7 and FR-8 clarifications), `e2e/dataset-update.spec.js` and the test updates. The change is in the right layer: dataset-aware repair lives in storage, the UI is untouched, and imports keep the strict `normalizeState` path while only `loadState` may repair. `resetStaleSessions` touches only `open.moves` and keeps `elapsedMs` and every other field; the quarantine is written from the raw string before the repaired state is saved. The change is covered at both unit and e2e level.

Observations, none blocking:

- The quarantine is never read by the app and is only reachable through devtools; FR-10 says "so it remains recoverable". If "recoverable" means the user can get it back, a future UI/export is needed. This is a spec clarification for the Analyst, not a defect.
- Quarantine is best effort (`try/catch`): if `localStorage` rejects the write, the repair proceeds without a copy. The raw state is tiny, so quota failure is unlikely; the code deliberately does not block loading.
- `clearState` does not remove `QUARANTINE_KEY` — filed as #9.
- `loadState` parses the JSON twice for a stale state (strict pass, then the repair pass). Trivial cost; keeping the strict path first preserves the all-or-nothing import semantics.
- Multiple stale exercises are handled by the same loop (one quarantine of the whole raw state). No automated case for multiple entries; the logic is a simple loop and the single-entry path is covered.

Security: the bundled data is trusted; the repair path only reads `localStorage`; imported backups remain strictly validated; the quarantine is never rendered (no XSS surface) and contains local chess progress only. No secrets, no new dependency, `npm audit` remains clean (no dependency changes).

## Spec issues (for the Analyst)

1. **FR-10 "remains recoverable":** is devtools access enough, or should the quarantine be recoverable/exportable from Settings? The current implementation stores it but offers no path back.
2. **FR-5 cycle 3 quota** is `~31/day` in the spec and `32/day` in `SCHEDULE` (correct rounding of 222/7; guidance only).
3. The previous clarifications landed in this spec update: FR-7 now resolves the AC-1 vs exact-session ambiguity, and FR-8 now names the real buttons ("Download backup", "Create backup code", "Restore from code"). No remaining ambiguity there.

## Not covered

- A real GitHub Pages deployment of this branch: it runs on merge; the local production build is green.
- Timer pause on a hidden tab: unit-tested with mocked timers; Playwright cannot reliably hide the tab.
- Every corrected exercise in the browser: the dataset safety net validates all 222 records; the UI is exercised on exercises 1, 2, 11, 14 (corrected) and 90 (promotion).
- Under-promotion (rook/bishop/knight): not part of any solution; only produces a counted wrong move.
- Multiple simultaneously stale sequences, the full-length-open state (#3), the rollover orientation (#7) and the quarantine-after-clear interaction (#9): manual/unit reasoning only, tracked as minor backlog.
