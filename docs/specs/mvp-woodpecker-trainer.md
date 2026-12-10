# Spec: MVP Woodpecker Trainer Web

## Context

Herbert trains chess tactics with the Woodpecker Method (Axel Smith & Hans Tikkanen, Quality Chess 2018): the same fixed set of positions is repeated in cycles, each cycle faster than the last, until the patterns become reflex. The current training file is a single HTML page kept on an iPhone, but iOS Files opens it in Quick Look, which does not run JavaScript — the board never renders and progress never saves. This MVP replaces it with a hosted static site (GitHub Pages) opened in a real browser.

Single user (Herbert), personal use, mobile-first. The content of the book must not be distributed beyond his own site; the repo is public, but it contains exercise data only.

The full PRD lives in the project brief (section references below). This spec translates it into buildable requirements.

## Scope

**In scope**
- The 222 easy exercises of the book, in book order (1–222), embedded in the site from `src/data/woodpecker-easy-222.json`.
- Interactive board, exact-solution enforcement, hints, full solution playback, cycle tracking, per-exercise and per-cycle statistics, navigation, robust persistence with backup/restore.
- Deployment to GitHub Pages via a GitHub Actions workflow on merge to `main`.

**Out of scope**
- Intermediate (762) and advanced (144) exercise sets.
- Login, accounts, cross-device sync, leaderboard, multiplayer.
- Training by theme; order is always the book order.
- PWA installability (nice-to-have later; the site must already work offline after first load because everything is bundled and storage is local).

## Data

- Source: `src/data/woodpecker-easy-222.json`. Each record: `num` (1–222), `title`, `fen`, `side` (`w`|`b`), `san` (array, book-style), `uci` (array, authoritative), `mate` (boolean), `note` (string, may be empty).
- Validation status (python-chess, 2026-12-09, corrected dataset v2 from Herbert): all 222 FENs are legal positions with exactly one king per side; `side` matches FEN turn; all 221 solutions play legally move by move; every `mate: true` line ends in checkmate and no `mate: false` line does; stored `san` matches UCI-generated SAN except that the book omits `+`/`#` symbols.
- Dataset history: the first delivered dataset had 20 corrupted records (14 FENs, 6 SAN capture marks), repaired during import and pinned by tests. Herbert then provided a corrected dataset (book errata) that supersedes both: 40 exercises have corrected solution lines (`san`+`uci`), including three mate-flag fixes (#138, #168, #205), one title fix (#143), and exercise 185's FEN confirmed as `2Ppp3`. The committed file is the single source of truth; any future data edit must keep the data safety-net suite green.
- **Exercise 11 is a known book error**: its diagram does not match the printed solution. It ships with empty `san`/`uci` and an explanatory `note` (in Portuguese). It must never be presented as a solvable exercise.
- The UI must generate the displayed move text from the UCI list (via chess.js SAN), never trusting the stored `san` array for display.

## Functional requirements

- **FR-1 Board.** Render an 8x8 board with coordinates; white pieces drawn as white, black pieces as black, for all six piece types (SVG set, no images to download at runtime). The board is auto-oriented to the side to move at exercise start; the user can flip orientation manually at any time. Piece interaction: tap piece → tap destination, or drag piece → drop on square. Only legal moves (per chess.js) are accepted as user input candidates; selecting a piece shows its legal destination squares.
- **FR-2 Solution enforcement.** Only the exact solution move (matching UCI from the current position) is accepted. A wrong candidate move does not move the piece, increments the exercise error count, and shows visible feedback ("wrong move" state), persisting immediately. After each correct user move, the app automatically plays the opponent's reply from the solution after a short delay (~400–600 ms).
- **FR-3 Completion.** The exercise is solved when the last UCI move of the line is played. `mate: true` exercises show the final checkmate state (e.g. `#` on the last move). Exercise 11 instead shows the explanatory note (rendered as text, not HTML) and a "Mark as read" button, which completes it without a board solution; no hint or solution button for it.
- **FR-4 Help.** "Hint" reveals the next correct move only (highlight from- and to-square + move text). "Solution" plays the remaining line move by move with board animation; using either marks the exercise as not-solved-without-help for accuracy purposes (a solution view counts the exercise as not solved cleanly that cycle: `solvedClean=false`, like errors do).
- **FR-5 Cycles.** Default schedule: cycle 1 = 4 weeks (8 exercises/day), cycle 2 = 2 weeks (16/day), cycle 3 = 1 week (32/day), cycle 4 = 4 days (56/day), cycle 5 = 2 days (111/day), cycle 6 = 1 day (222/day). Cycles 3–6 quotas are 222/days rounded up, guidance only. The app stores the current cycle number and per-cycle progress. Finishing the last exercise of the set closes the cycle and starts the next one, resetting per-cycle solved status while keeping the history of previous cycles. The daily quota is shown as guidance ("today: exercises N–M of cycle X") but not enforced — the user may do more or fewer.
- **FR-6 Statistics.** Per exercise: solved or not in the current cycle, error count, time spent (accumulated while the exercise is open; see Assumptions). Per cycle: solved count out of 222, accuracy (percentage of exercises finished without error and without viewing the solution that cycle), total time. Stats are visible in the header (current exercise, cycle, accuracy) without leaving the single screen.
- **FR-7 Navigation.** Next exercise, previous exercise, jump to any exercise number (input). Opening the site restores the session exactly for an unsolved or mid-sequence exercise: played moves, error count, elapsed time, cycle state. On startup the app lands on the current exercise if it is still unsolved; if it was already solved, the app advances to the next unsolved exercise (this matches AC-1).
- **FR-8 Persistence.** All state (exercise progress, in-progress sequence, errors, timers, cycle, stats history, board orientation) lives in `localStorage` under a versioned key (e.g. `woodpecker-trainer/v1`). Save on every relevant event: correct move, wrong move, opponent reply, exercise completion, hint/solution use, exercise/cycle change, orientation flip. Nothing may depend on the browser staying open. Backup: "Download backup" exports the full state as a JSON file; "Create backup code" shows the same state as a base64 text code to copy; "Restore from code" imports either a JSON file, or a base64 text code pasted into a text field (for files that arrive without an extension on mobile). Restoring must bring back the same exercise, cycle, and progress exactly.
- **FR-10 Data update must not destroy progress.** When the exercise dataset changes between versions (as it did when the corrected solutions shipped), existing stored progress must survive: on load, a stored per-exercise in-progress move list that is no longer a valid prefix of the (updated) solution is reset for that exercise only; every other field — solved marks, error counts, times, cycle, stats history, orientation — is kept. The app never silently deletes progress: before overwriting or resetting stored state it moves the previous raw state to a quarantine storage key (e.g. `woodpecker-trainer/quarantine`) so it remains recoverable — recoverable here means the raw previous state stays under that key and can be inspected or copied out with browser devtools; the MVP ships no UI to export it (a small export action can be added later if it ever matters in practice). Imported backup files keep the strict all-or-nothing validation introduced with the issue #1 fix.
- **FR-9 Deployment.** Static site, no backend, no network dependency after first load (chess.js and data bundled at build time). GitHub Actions workflow builds and deploys to GitHub Pages on every merge to `main` (Pages is already enabled with build type "workflow"). Site URL: `https://herbertph.github.io/chess-woodpecker-method/`.

## Acceptance criteria

- **AC-1 Restore session.** Given exercise 1 solved, when Herbert closes the browser and reopens the site, then the app opens at exercise 2 with exercise 1 marked solved in cycle 1. (PRD criterion 1)
- **AC-2 Cycle progress persists.** Given 8 exercises solved in cycle 1, when the browser is closed and reopened, then the stats show 8 of 222 solved in cycle 1. (PRD criterion 2)
- **AC-3 Wrong move rejected.** Given exercise 1 (black to move, solution starts Rxh2), when the user plays any legal-but-wrong move (e.g. Rh8+ first from a8... wrong candidate), then the piece does not move, an error message appears, and the exercise error count increases by 1 and survives a page reload. (PRD criterion 3)
- **AC-4 Full solution + mate.** Given exercise 1, when the user plays the exact line (Rxh2, Kxh2, Rh8), then the opponent's replies are played automatically between the user's moves and the final position is checkmate with the mate shown. (PRD criterion 4)
- **AC-5 Exercise 11 special case.** Given exercise 11 opened, then no hint and no solution button exist, the book-error note is visible, and "Mark as read" completes the exercise and advances progress. (PRD criterion 5)
- **AC-6 Backup and restore.** Given progress exists, when the user downloads the backup, clears progress (restore confirm), and restores from the downloaded JSON file — or from its base64 text — then the app returns to the same exercise, cycle, and progress with nothing lost. (PRD criterion 6)
- **AC-7 Correct rendering.** Given exercise 1 and exercise 2, then the board shows the exact FEN positions with white pieces white and black pieces black, and the board is oriented to the side to move. (PRD criterion 7)
- **AC-8 Hint.** Given any solvable exercise, when the user taps Hint, then the next correct move is highlighted (from/to squares) and the rest of the line is not revealed; using it sets `solvedClean=false` for that exercise in the current cycle.
- **AC-9 Solution playback.** Given a partially played exercise, when the user taps Solution, then the remaining line plays with animation from the current position, ending in the final state; the exercise is marked as solved-with-help, not clean.
- **AC-10 Mid-sequence restore.** Given exercise 1 with the first move played and one error, when the page is reloaded mid-sequence, then the board shows the position after Rxh2+Kxh2, black to move, with the error count and elapsed time preserved.
- **AC-11 Illegal input.** Given a piece is selected, when the user attempts a move that is not legal in the position (drag or tap), then nothing moves and no error count is registered (only wrong-but-legal moves count as errors).
- **AC-12 Cycle rollover.** Given exercise 222 solved in the current cycle, when the user advances, then the app closes the cycle, records its stats in history, and opens exercise 1 of the next cycle with reset per-cycle progress.
- **AC-13 Invalid restore input.** Given the restore dialog, when the user submits a corrupt file or a base64 string that does not decode to valid trainer state, then nothing is overwritten, and a clear error message appears; the existing progress is untouched.
- **AC-14 Jump navigation.** Given the jump input, when the user enters a number 1–222, then the app opens that exercise fresh (in-progress state of the previous exercise is kept as-is); entering a number outside 1–222 shows a validation message and changes nothing.
- **AC-15 Orientation.** Given the board is auto-oriented to the side to move, when the user taps the flip button, then the orientation flips and the choice persists across reload until an exercise with the other side to move is opened (auto-orientation wins at exercise start).
- **AC-16 Offline after load.** Given the site loaded once, when the user reopens it without network (except first visit), then the board and all features work from cache/local storage.
- **AC-17 Dataset update keeps progress.** Given existing progress saved with the previous dataset (including an in-progress move list for an exercise whose solution changed), when the app loads with the corrected dataset, then all progress is preserved (solved marks, errors, times, cycle, stats, orientation); only the stale in-progress sequence is reset to the exercise's start; the previous raw state is written to the quarantine key before any change; and importing a corrupt backup still fails without touching progress.

## Assumptions to confirm in review

1. **Timer semantics:** time spent on an exercise accumulates only while that exercise is the current one and the tab is visible; it freezes on navigation and resumes when the user returns to it mid-sequence.
2. **SAN display:** the app generates move text from UCI via chess.js; the stored book-style `san` is reference only.
3. **Accuracy definition:** per the PRD — exercises finished without error in the current cycle; we additionally treat solution-view as "not clean" (same bucket as errors) so accuracy reflects honest solving. Herbert can veto this in review.
4. **Cycle quotas for cycles 3–6 are derived** (222 / days), shown as guidance only, not enforced.
5. **Clear progress** is available but always behind a confirmation, mostly used before restoring a backup.
6. Data is validated and corrected as described in the Data section; Herbert should compare the 20 corrected records against his original file if he wants.

## Technical notes

**Stack** (proposed for the MVP, first PR sets it up): Vite + vanilla JavaScript (no framework needed for one screen), chess.js for rules/moves/SAN, Vitest for unit tests, Playwright for end-to-end tests. Everything bundled and hashed at build time.

**Project structure**

```
src/
  data/woodpecker-easy-222.json   # embedded exercise data (already committed)
  engine/                         # pure modules, no DOM
    exercises.js                  # data access (by num, totals)
    solve-state.js                # apply user move, validate vs solution, opponent reply, completion
    cycles.js                     # cycle schedule, rollover, quotas
    stats.js                      # per-exercise / per-cycle aggregation, accuracy
    storage.js                    # load/save/serialize state, backup import/export, base64 codec
    clock.js                      # visible-tab time accumulation
  ui/
    board.js                      # board rendering + interaction (SVG pieces)
    app.js                        # single-screen composition, header, buttons
    effects.js                    # animation for opponent replies and solution playback
tests/                            # Vitest unit tests (engine modules)
e2e/                              # Playwright specs named after AC ids (AC-1: ...)
.github/workflows/ci.yml          # test + build on every PR
.github/workflows/deploy.yml      # build + deploy to Pages on merge to main
```

**State schema sketch** (versioned; `storage.js` owns migration on load):

```js
{
  version: 1,
  cycle: { current: 1, startedAt: iso },
  exercises: {
    "1": { cycleErrors, timeMs, solvedInCycle, solvedClean, usedHint, usedSolution,
           inProgress: { movesPlayed: ["h8h2","h1h2"], errors, elapsedMs } }
  },
  history: [{ cycle: 1, solved, accuracy, totalMs, completedAt }],
  current: { num: 1 },
  orientation: "auto" | "white" | "black",
}
```

**Persistence rules (the most important requirement):**
- Every event writes synchronously to `localStorage` (it is fast enough for single-move writes; no debouncing that can lose the last event).
- On load: read state; if absent or invalid, start fresh; never crash on malformed stored data.
- Backup export/import operate on the whole state object; import validates `version` and shape before overwriting (AC-13).

**Constraints from CLAUDE.md:** business logic pure and DOM-free (engine/ must be unit-testable without a browser); never render user input as HTML (exercise titles/notes rendered as text nodes); accessible markup (board squares as buttons with aria-labels like "e4", buttons labelled, move list as a list region); tests named after AC ids; Conventional Commits; never commit to `main`.

**Ordered task list** (developer may subdivide; order matters):

1. **Scaffold:** Vite + vanilla JS, chess.js, Vitest, Playwright, CI workflow, Pages deploy workflow, fill in CLAUDE.md (Stack/Commands/Structure). Verify: `npm run build`, tests green, Pages deploy runs on the PR merge.
2. **Data module + data tests:** load `woodpecker-easy-222.json`; unit test that all 222 FENs parse, sides match, all UCI lines play legally (chess.js), mate flags consistent, exercise 11 empty. This is the safety net for the dataset.
3. **Engine: solve-state:** pure functions to apply a user move, compare with solution, produce opponent reply, detect completion; unit tests including wrong-move and illegal-move cases.
4. **Engine: storage:** state schema, save/load, backup export/import (file + base64), validation of imported state; unit tests including corrupt input (AC-13).
5. **Engine: cycles + stats:** schedule, rollover, quotas, accuracy; unit tests for AC-12 semantics.
6. **Engine: clock:** accumulate time only while tab visible; unit tests with mocked timers.
7. **Board UI:** SVG board, coordinates, piece colors, tap-tap and drag input, legal-move hints, auto/manual orientation (AC-7, AC-11, AC-15).
8. **Play flow UI:** wire engine + board; HUD (side to move, moves remaining), error feedback, opponent auto-reply with animation (AC-3, AC-4, AC-10).
9. **Help UI:** hint highlight, solution playback, exercise 11 note + "Mark as read" (AC-5, AC-8, AC-9).
10. **Navigation + cycles/stats UI:** next/prev/jump, header stats, cycle rollover, restore-on-open mid-sequence (AC-1, AC-2, AC-10, AC-12, AC-14).
11. **Backup UI:** download, restore from file and base64 code, clear-progress confirm (AC-6).
12. **E2E suite:** Playwright specs for all ACs (storage tests simulate reloads); run headless in CI.
13. **Mobile polish + a11y pass:** touch target sizes, viewport fit, labels/roles, reduced-motion for animation.

**Checkpoints:** after task 2 (data safety net green), after task 8 (playable flow end to end on desktop), after task 12 (full AC suite green before handoff to QA).

**Risks:**
- Dataset had 20 corrected records — the task-2 test suite pins this down permanently, so any future data edit that breaks legality fails CI.
- localStorage limits/evaporation on iOS Safari: keep state small (< 100 KB, trivially true), save synchronously, and provide the backup button prominently — the backup is the user's escape hatch (AC-6 covers restore round-trip in E2E).
- Drag-and-drop on touch requires pointer events handling; tap-tap must work even if drag fails (both supported, tap-tap is the baseline).
