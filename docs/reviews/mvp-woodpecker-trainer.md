# Review: mvp-woodpecker-trainer

- **Verdict:** APPROVED
- **Commit reviewed:** `544d2f8` (re-review; previous fix verified in `ee06ad8`)
- **Spec:** docs/specs/mvp-woodpecker-trainer.md
- **Build and tests (run by the reviewer):**
  - `npm run build` → passes (`dist/sw.js` emitted)
  - `npm test` → 6 files, 48 tests passed
  - `npx playwright test` → 30 passed (47.2 s, no retries)
- **QA report:** agrees with my run (docs/test-reports/mvp-woodpecker-trainer.md: same commands, same counts, TC-30 green).

## Requirements coverage

| AC | Implemented in | Tested by | Status |
| --- | --- | --- | --- |
| AC-1 restore session | `src/ui/app.js` (`resumeNum`, `init`) | TC-1, TC-22 | Pass |
| AC-2 cycle progress persists | `src/engine/storage.js` + `stats.js` | TC-2 | Pass |
| AC-3 wrong move rejected + count survives reload | `solve-state.js` (`classifyUserMove`), `app.js` (`registerError`) | TC-3, TC-21 | Pass |
| AC-4 full solution + mate | `solve-state.js` (`applyUserMove` reply), `app.js` (`commitMove`) | TC-4 | Pass |
| AC-5 exercise 11 special case | `app.js` (`renderControls`, `markAsRead`), `exercises.js` | TC-5 | Pass |
| AC-6 backup/restore (file + base64) | `storage.js` (`exportBackup*`, `importBackup*`), `app.js` | TC-6, TC-27, TC-30 | Pass |
| AC-7 correct rendering + orientation | `ui/board.js` | TC-7, TC-8, TC-20, TC-23, TC-24 | Pass |
| AC-8 hint | `app.js` (`useHint`), `solve-state.js` (`nextExpectedMove`) | TC-9 | Pass |
| AC-9 solution playback | `app.js` (`useSolution`) | TC-10 | Pass |
| AC-10 mid-sequence restore | `storage.js` + `solve-state.js` (`resumeMoves`), `app.js` (`openExercise`) | TC-11 | Pass |
| AC-11 illegal input never an error | `solve-state.js` (`classifyUserMove` → `illegal`) | TC-12 | Pass |
| AC-12 cycle rollover | `cycles.js` (`shouldRollover`, `closeCycle`), `app.js` (`goNext`) | TC-13, unit `cycles.test.js` | Pass |
| AC-13 invalid restore input | `storage.js` (`normalizeState`, `importBackup`) | TC-14, TC-29 | Pass |
| AC-14 jump navigation | `app.js` (`jump-form` handler) | TC-15, TC-16 | Pass |
| AC-15 orientation persists / auto wins | `app.js` (`flip`, `openExercise` side-change reset) | TC-17 | Pass |
| AC-16 offline after load | `vite.config.js` (`offlineCachePlugin` emits `dist/sw.js`) | TC-18 | Pass |

Extra, in-spec behavior verified: FR-1 drag + promotion picker (TC-26, TC-28), FR-5 daily quota (TC-25), FR-7 keyboard play (TC-19). Dataset safety net (222 FENs, UCI legality, mate flags, SAN-vs-UCI) pinned in `tests/exercises.test.js`. Nothing out of spec was added.

## Blockers

None.

## Re-review of issue #1

Fixed at the root: validation happens in `normalizeState` (the storage boundary), which now rejects any `open.moves` list that is not a prefix of the exercise UCI line (`src/engine/storage.js:63-67,78`). Import rejects before overwriting; a corrupt `localStorage` load starts fresh instead of crashing. Covered by a new unit test (`tests/storage.test.js:143-158`) and by e2e TC-29 + TC-30. Commented "Verified fixed" with my evidence on the issue.

## Should fix

- S-1 (issue #3, already triaged as backlog): `normalizeState` accepts a **full-length** `open.moves` with `solvedInCycle: false`; the exercise then opens on the final position with "0 moves to play" and Hint/Solution cannot finish it (`app.js:553-566` return early). Only reachable through a crafted/corrupted backup; no crash, no data loss. Follow-up: reject a full-length open list unless the entry is solved, or normalize it to solved.
- S-2: `openExercise` (`app.js:209-255`) resets most interaction state but not `dragFrom`/`ignoreClickUntil`; a drag that ends exactly across an exercise change is theoretical but the fields belong in the same reset block.

## Suggestions

- R-1: spec FR-7 vs AC-1 wording (reopen "exact previous session" vs skipping solved exercises) — the implementation follows AC-1; the spec should say FR-7 applies to unsolved/mid-sequence exercises (already flagged by QA for the Analyst).
- R-2: spec FR-8 quotes button labels ("Download progress backup", "Restore progress") that differ from the shipped copy ("Download backup", "Restore from code"); AC-6 passes — align the spec copy.
- R-3: spec FR-5 says cycle 3 ≈ 31/day; `SCHEDULE` uses 32 (correct rounding of 222/7, guidance only).

## Security notes

Restore input (file, pasted code) is validated at the boundary by `normalizeState` (version, shape, enums, counts, solution-prefix) before any overwrite; exercise titles/notes are rendered as text nodes, never HTML; no secrets in the diff or history; only runtime dependency is chess.js (bundled at build time); service worker is cache-first for a static single-origin site, generated from the build output. No findings.

## Not reviewed

- A real GitHub Pages deployment (runs only on merge to main); workflows reviewed statically.
- Timer behavior on a hidden real tab (unit-tested with mocked visibility; not reproducible in Playwright).
