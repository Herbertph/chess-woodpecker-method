# Test report: MVP Woodpecker Trainer

- **Verdict: FAIL** — one critical defect (AC-13) is open: invalid restore input overwrites progress and leaves the board broken.
- Spec: `docs/specs/mvp-woodpecker-trainer.md`
- Test cases: `docs/test-cases/mvp-woodpecker-trainer.md`
- Branch: `feature/mvp-woodpecker-trainer`
- Code under test: `224c5d0` (plus this branch's prior commits)
- Date: 2026-12-09

## What was run

| Command | Result |
| --- | --- |
| `npm test` | 6 files, **47 tests passed** |
| `npm run build` | **passed**; `dist/index.html`, hashed JS/CSS and the generated `dist/sw.js` |
| `npm run test:e2e` | **28 passed, 1 failed** (`TC-29`, issue #1) |
| `npm audit` | **0 vulnerabilities** |

Browser: Playwright Chromium, Pixel 7 profile, mobile viewport. Re-runs of the one flaky AC-16 test passed 3/3 in isolation; after removing the race it passed in the full suite (all later runs).

## Results by acceptance criterion

| AC | Test cases | Result |
| --- | --- | --- |
| AC-1 Restore session | TC-1, TC-22 | Pass |
| AC-2 Cycle progress persists | TC-2 | Pass |
| AC-3 Wrong move rejected | TC-3, TC-21 | Pass |
| AC-4 Full solution + mate | TC-4 | Pass |
| AC-5 Exercise 11 special case | TC-5 | Pass |
| AC-6 Backup and restore | TC-6, TC-27 | Pass |
| AC-7 Correct rendering | TC-7, TC-8, TC-20, TC-23, TC-24 | Pass |
| AC-8 Hint | TC-9 | Pass |
| AC-9 Solution playback | TC-10 | Pass |
| AC-10 Mid-sequence restore | TC-11 | Pass |
| AC-11 Illegal input | TC-12 | Pass |
| AC-12 Cycle rollover | TC-13 | Pass |
| AC-13 Invalid restore input | TC-14 **Pass**, TC-29 **Fail (#1)** | **Fail** |
| AC-14 Jump navigation | TC-15, TC-16 | Pass |
| AC-15 Orientation | TC-17 | Pass |
| AC-16 Offline after load | TC-18 | Pass (flaky test, #2) |
| FR-1 Drag and promotion | TC-26, TC-28 | Pass |
| FR-5 Daily quota | TC-25 | Pass |
| FR-7 Keyboard play | TC-19 | Pass |

Counts: **29 test cases — 28 pass, 1 fail, 0 blocked, 0 not run.**

## Issues opened

- **#1 (critical): A restore with an illegal in-progress move overwrites progress and leaves the board broken.** A shape-valid backup whose `open.moves` are illegal is accepted, saved over the user's state, and `positionAfter` throws while rendering; after a reload the board has 0 squares. Reproduced with the exact payload in the issue; failing test `TC-29` in `e2e/backup.spec.js`. Root cause: `sanitizeOpen` validates the syntax of the moves, never that they match the exercise solution.
- **#2 (minor, flaky-test): Offline acceptance test races the automatic opponent reply.** Failure rate seen: 1 in 4 runs before the test was made deterministic. No product impact; `TC-18` now waits for the automatic reply and then plays the whole line offline.

## Flaky tests

- `e2e/offline.spec.js` › `TC-18 (AC-16)` — `h2` was asserted to hold the black rook before the ~450 ms automatic `Kxh2` reply landed. Fixed in the test by waiting for `Black to move`, asserting the king on `h2`, the move list, and then finishing the line offline. Documented in #2. No other test needed a retry.

## Spec issues (for the Analyst)

1. **AC-1 vs FR-7 on reopening a solved exercise.** AC-1 requires reopening at exercise 2 after exercise 1 was solved, while FR-7 requires restoring the "exact previous session" (the app stays on exercise 1 after solving it; Next is a separate action). The implementation follows AC-1 by skipping solved exercises on startup. Suggestion: clarify that FR-7's "exact previous session" applies to unsolved/mid-sequence exercises, and that solved exercises are skipped on load by design.
2. **FR-8 quotes buttons that do not exist under those names.** The spec says `"Download progress backup"` and `"Restore progress"`; the UI has "Download backup", "Create backup code", "Restore from code". The flow and AC-6 pass; only the copy differs. Decide whether the quoted labels are normative.
3. **FR-5 cycle 3 quota** is `~31/day` in the spec and `32/day` in `SCHEDULE`. This is the correct rounding of 222/7 and is guidance only; no action needed unless the spec wants exact numbers.

## Code review (branch vs `main`)

Scope: 34 files / ~9.3k lines, dominated by the 222-exercise JSON. The UI change from the Front-End Dev is `src/ui/app.js` (1 line) and `src/ui/styles.css` (53 lines); the rest is the feature. Engine modules are DOM-free and unit-tested; UI is a single composition layer; no secrets, no network calls after load, no `innerHTML` with user data (exercise titles, notes, history and restore messages use `textContent`); `npm audit` is clean. Dependencies are the standard stack (chess.js, Vite, Vitest, Playwright) and earn their place.

### Required

- **Restore/load validation (#1).** `storage.js` validates shape but not move legality or correspondence to the solution. In-progress moves must be replayed against `exercise.uci` (or rejected) before the state is overwritten or rendered. Wrong-but-legal moves in a backup are the same class: they produce a position the user can never finish. This is the only blocking finding.

### Nits / suggestions (not filed as issues)

- `src/ui/effects.js` exports `prefersReducedMotion` and `clearAfter`, both unused; dead code.
- Every square carries `aria-pressed` even when it is not a toggle button; the selected tile is the exception. Consider `aria-current` or only setting `aria-pressed` on the selected square.
- The promotion picker is an unlabeled `div` with buttons; a `role="group"` + `aria-label="Choose promotion piece"` would read better.
- `#restore-message` keeps its old text when the dialog is closed and reopened; clear it when opening Settings.
- Closing Settings after pressing "Clear progress" leaves the destructive confirm armed for the next open (the red buttons are hidden, but the confirm is pre-opened). Reset it when the dialog closes.
- The service-worker cache name is a constant (`woodpecker-static-v1`). Any deploy that changes only `index.html` (not a hashed asset) keeps serving the old cached page because `sw.js` bytes do not change. Bumping the cache name with the build (or versioning it with the asset list) avoids stale shells.
- FR-8 button copy mismatch (see spec issues).

### Contrast evidence (Front-End Dev's "selection/focus contrast")

Measured on the rendered page (WCAG ratio):

| Pair | Ratio |
| --- | --- |
| Body text on page background | 16.41 |
| Muted text on panel | 6.62 |
| Accent on panel | 10.61 |
| Error / success / hint feedback | 9.46 / 10.81 / 10.61 |
| Primary button text | 10.33 |
| Coordinates on light / dark square | 12.57 / 4.88 |
| Selection amber ring on light / dark square | 1.37 / 1.88 |
| Selection dark inner edge / focus outline on light / dark square | 13.70 / 5.32 |

All text meets WCAG AA (≥ 4.5:1). The amber selection ring alone is below the 3:1 non-text threshold on both squares; what makes the selected state visible is the 2 px dark inner edge (`#17120d`, 13.70/5.32). Keep that dark separator if the ring colour is ever changed. Focus keeps a 3 px dark outline (13.70/5.32) and is not overridden by selection, which was the main defect the Front-End Dev fixed.

## Explorer session

Checked beyond the acceptance criteria: keyboard-only play (selection, arrow navigation, focus retention after the automatic reply), drag and drop, the promotion picker, rapid repeated taps (no double-counted error), malformed `localStorage` (self-heals), jump boundaries (1/222, 0/223, fractional, huge, empty, text), clear-progress cancellation, offline full line, touch-target sizes (all main-screen controls ≥ 44 px), and the text/coordinate contrast table above. One real defect came out of this session (#1); everything else passed.

## Not covered

- A real GitHub Pages deployment: workflows were reviewed and the build is green locally; deployment is exercised only on merge to `main`.
- Timer pause on a hidden tab: unit-tested with mocked timers (`tests/clock.test.js`); Playwright cannot reliably hide the tab.
- Every one of the 222 exercises in the browser: the dataset safety net validates every FEN, side and UCI line; the UI paths are covered on exercises 1, 2, 11 and 90.
- Under-promotion (rook/bishop/knight): it is not part of any solution and only produces a counted wrong move.

## Retest checklist for the fix of #1

1. Run `npx playwright test e2e/backup.spec.js -g "TC-29"`: the crafted backup must be rejected, the state before the restore must be unchanged, no page error, and the board must render after a reload.
2. Add/extend a storage unit test that rejects `open.moves` that are illegal or do not match the solution.
3. Run `npm test`, `npm run build` and `npm run test:e2e`; the full suite must be green before the verdict can move to PASS.
