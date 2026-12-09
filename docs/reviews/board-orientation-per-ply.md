# Review: board-orientation-per-ply

- **Verdict:** APPROVED
- **Commit reviewed:** `a50266a` (fix `cf4c68b` on top of `main`/`0ae7aed`; retest commit reviewed as-is)
- **Spec:** docs/specs/mvp-woodpecker-trainer.md (issue #6: FR-1 "auto-oriented at exercise start", AC-7, AC-15)
- **Build and tests (run by the reviewer):**
  - `npm run build` → passes (`dist/sw.js` emitted)
  - `npm test` → 6 files, 48 tests passed
  - `npx playwright test` → 31 passed (42.7 s, no retries)
- **QA report:** agrees with my run (docs/test-reports/mvp-woodpecker-trainer.md: same commands, same counts, TC-31 green).
- Prior full review of the merged MVP: docs/reviews/mvp-woodpecker-trainer.md (APPROVED at `544d2f8`).

## Fix assessment (issue #6)

Addresses the root cause at the right layer. Previously `renderStage()` re-resolved the orientation from the live side to move on every render (`resolvedOrientation(side, state.orientation)`), so every intermediate position flipped the board. Now orientation is resolved **once** in `openExercise()` from the exercise's starting FEN and pinned in the `boardOrientation` view state (`src/ui/app.js:221`), and the render path no longer recomputes it (`app.js:292`). `flip()` keeps the pinned and persisted values consistent (`app.js:623-624`). No dead code left (`currentOrientation` removed; all `boardOrientation` uses accounted for).

Regression check on the touched paths, traced in code and confirmed by the suite:
- AC-15 manual flip persists across reload; auto-orientation wins when an exercise with the other side to move is opened (side-change reset in `openExercise`, plus the pre-existing `init()` reset) — TC-17 passes.
- First open after reload applies the stored manual orientation (first open has no previous side) — TC-17 reload assertion passes.
- Mid-line pinning — TC-31: a MutationObserver asserts **zero** `data-orientation` changes while the whole exercise-1 line is played. The same observer recorded `['white','black','white']` on the pre-fix build (issue #6 repro), so the test genuinely discriminates the bug.
- Restore (`applyImportedState`) and jump/navigation paths go through `openExercise()` and inherit the pinned resolution — TC-6, TC-15, TC-29, TC-30 pass.

## Requirements coverage

| Requirement | Implemented in | Tested by | Status |
| --- | --- | --- | --- |
| Orientation pinned for the whole line (issue #6) | `src/ui/app.js:154,221,292` | TC-31 | Pass |
| AC-7 / AC-15 unaffected paths | `src/ui/app.js:206-255,620-626` | TC-7, TC-17 | Pass |
| Full AC suite (unchanged code paths) | — | TC-1…TC-30 | Pass |

## Blockers

None.

## Should fix

- S-1 (issue #7, already triaged as backlog): on a cycle rollover, `goNext()` nulls `exercise` before `openExercise(1)`, so `sideChanged` is false and a manual orientation survives into the new cycle even if the side to move changed. Pre-existing on `main`; once per cycle, user can tap Flip. Follow-up: pass the outgoing side into `openExercise()` explicitly instead of relying on the module variable.
- S-2 (issue #3, backlog): restore accepts a full-length `open.moves` with `solvedInCycle: false` (from the prior review; unrelated to this fix).

## Suggestions

- S-3: the `keepOrientation` parameter of `openExercise()` has no call site passing `true` — pre-existing dead parameter, candidate for removal next time this function is touched.
- Spec issues (FR-7 vs AC-1, FR-8 button labels, FR-5 quota 31→32) remain open with the Analyst, as listed in the QA report.

## Security notes

The diff touches only board-orientation view state and a Playwright test: no new input path, no storage change, no rendering of untrusted data. No findings.

## Not reviewed

- A real GitHub Pages deployment of this fix (runs on merge to main).
- Timer pause on a hidden real tab (unit-tested with mocked visibility).
