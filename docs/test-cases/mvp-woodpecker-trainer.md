# Test cases: MVP Woodpecker Trainer

Spec: `docs/specs/mvp-woodpecker-trainer.md`
Branch: `feature/mvp-woodpecker-trainer`

## Traceability summary

| Acceptance criterion | Test cases |
| --- | --- |
| AC-1 Restore session | TC-1, TC-22 |
| AC-2 Cycle progress persists | TC-2 |
| AC-3 Wrong move rejected | TC-3, TC-21 |
| AC-4 Full solution + mate | TC-4 |
| AC-5 Exercise 11 special case | TC-5 |
| AC-6 Backup and restore | TC-6, TC-27, TC-30 |
| AC-7 Correct rendering | TC-7, TC-8, TC-20, TC-23, TC-24, TC-31 |
| AC-8 Hint | TC-9 |
| AC-9 Solution playback | TC-10 |
| AC-10 Mid-sequence restore | TC-11 |
| AC-11 Illegal input | TC-12 |
| AC-12 Cycle rollover | TC-13 |
| AC-13 Invalid restore input | TC-14, TC-29 |
| AC-14 Jump navigation | TC-15, TC-16 |
| AC-15 Orientation | TC-17 |
| AC-16 Offline after load | TC-18 |
| AC-17 Dataset update keeps progress | TC-32, TC-33, TC-34 |
| FR-1 Drag input / promotion | TC-26, TC-28 |
| FR-5 Daily quota | TC-25 |
| FR-7 Keyboard use of the board | TC-19 |

---

### TC-1: Session reopens on the next unsolved exercise
- **Acceptance criterion:** AC-1
- **Priority:** high
- **Type:** functional
- **Preconditions:** clean storage, exercise 1 open
- **Test data:** solution of exercise 1: `h8h2`, auto reply `h1h2`, `a8h8`
- **Steps:**
  1. Play the exact line of exercise 1.
  2. Reload the page.
- **Expected result:** the app opens at exercise 2, header shows `1 / 222` solved, exercise 1 is stored as `solvedInCycle: true`, `current.num` is 2.
- **Automated by:** `e2e/session.spec.js` › `TC-1 (AC-1): restores the session on the next unsolved exercise`
- **Status:** Pass

### TC-2: Cycle progress and accuracy survive a reload
- **Acceptance criterion:** AC-2
- **Priority:** high
- **Type:** functional
- **Preconditions:** seeded state with exercises 1–8 solved cleanly in cycle 1, current exercise 8
- **Test data:** `solved = [1..8]`
- **Steps:**
  1. Open the app with the seeded state.
  2. Reload.
- **Expected result:** header shows `8 / 222` solved and `100%` accuracy before and after the reload; the app opens at exercise 9.
- **Automated by:** `e2e/session.spec.js` › `TC-2 (AC-2): cycle progress survives a reload`
- **Status:** Pass

### TC-3: A legal-but-wrong move is rejected, counted and persisted
- **Acceptance criterion:** AC-3
- **Priority:** high
- **Type:** negative
- **Preconditions:** clean storage, exercise 1 open (black to move)
- **Test data:** `a8` → `a7` (legal rook move, not the solution `h8h2`)
- **Steps:**
  1. Tap `a8`, then `a7`.
  2. Reload.
- **Expected result:** the rook stays on `a8`, `a7` stays empty, the board FEN is unchanged, the feedback says "wrong move", the error count is 1 and is still 1 after the reload.
- **Automated by:** `e2e/play.spec.js` › `TC-3 (AC-3): a legal-but-wrong move is rejected and counted, and survives reload`
- **Status:** Pass

### TC-4: The exact line plays the replies automatically and ends in mate
- **Acceptance criterion:** AC-4
- **Priority:** high
- **Type:** functional
- **Preconditions:** clean storage, exercise 1 open
- **Test data:** user moves `h8h2`, `a8h8`; automatic reply `h1h2`
- **Steps:**
  1. Tap `h8`, then `h2`.
  2. Wait for the opponent reply.
  3. Tap `a8`, then `h8`.
- **Expected result:** the black rook moves to `h2`, the white king recaptures on `h2` automatically, the final position is the mate FEN, feedback says "Solved. Checkmate.", the move list shows `Rxh2+` and `Rh8#`, and solved is `1 / 222`.
- **Automated by:** `e2e/play.spec.js` › `TC-4 (AC-4): the exact line plays the replies automatically and ends in mate`
- **Status:** Pass

### TC-5: Exercise 11 is the book-error special case
- **Acceptance criterion:** AC-5
- **Priority:** high
- **Type:** functional
- **Preconditions:** clean storage, app open
- **Test data:** exercise 11
- **Steps:**
  1. Jump to exercise 11.
  2. Read the note and press "Mark as read".
  3. Press Next.
- **Expected result:** no Hint and no Solution button exist, the book-error note is visible, "Mark as read" solves the exercise (`1 / 222`, `solvedInCycle: true`), and Next opens exercise 12.
- **Automated by:** `e2e/help.spec.js` › `TC-5 (AC-5): exercise 11 offers only the book-error note and Mark as read`
- **Status:** Pass

### TC-6: Backup round-trip from file and from base64 code
- **Acceptance criterion:** AC-6
- **Priority:** high
- **Type:** functional
- **Preconditions:** exercise 1 solved cleanly
- **Test data:** downloaded JSON backup and its base64 code
- **Steps:**
  1. Solve exercise 1.
  2. Open Settings, download the backup, create the backup code.
  3. Clear progress (confirm).
  4. Restore from the downloaded file.
  5. Clear progress again, restore from the pasted code.
- **Expected result:** after each restore the app returns to the same exercise, cycle and progress (`1 / 222`, exercise 1 solved and clean) with no data lost.
- **Automated by:** `e2e/backup.spec.js` › `TC-6 (AC-6): backup download and restore from file and from base64 code round-trip`
- **Status:** Pass

### TC-7: Board shows the exact FEN and auto-orients to the side to move
- **Acceptance criterion:** AC-7
- **Priority:** high
- **Type:** functional
- **Preconditions:** clean storage
- **Test data:** exercises 1 (black to move) and 2 (white to move)
- **Steps:**
  1. Open the app and read the board.
  2. Jump to exercise 2 and read the board.
- **Expected result:** exercise 1 has its exact FEN, orientation `black`, black rook on `h8`, white king on `h1` and white pawn on `h2`; exercise 2 has its exact FEN, orientation `white`, and header exercise number 2.
- **Automated by:** `e2e/play.spec.js` › `TC-7 (AC-7): the board shows the exact FEN and is oriented to the side to move`
- **Status:** Pass

### TC-8: White and black pieces render with distinct ink
- **Acceptance criterion:** AC-7
- **Priority:** medium
- **Type:** functional
- **Preconditions:** clean storage, exercise 1 open
- **Test data:** white king on `h1`, black rook on `h8`
- **Steps:**
  1. Read the computed `fill` of the SVG glyph for `h1` and `h8`.
- **Expected result:** the white piece uses the light fill (`rgb(250, 245, 232)`) and class `piece--w`; the black piece uses the dark fill (`rgb(23, 18, 13)`) and class `piece--b`.
- **Automated by:** `e2e/play.spec.js` › `TC-8 (AC-7): white and black pieces render with distinct ink`
- **Status:** Pass

### TC-9: Hint reveals only the next move and marks the exercise not clean
- **Acceptance criterion:** AC-8
- **Priority:** high
- **Type:** functional
- **Preconditions:** clean storage, exercise 1 open
- **Test data:** hint on exercise 1 (next move `Rxh2+`)
- **Steps:**
  1. Tap Hint.
  2. Inspect the highlighted squares and the move list.
  3. Play the full line.
- **Expected result:** only `h8` and `h2` are highlighted, the feedback shows `Next move: Rxh2+`, the rest of the line (`Rh8`) is not revealed, `usedHint` and `solvedClean: false` are stored, and after solving the accuracy is `0%`.
- **Automated by:** `e2e/help.spec.js` › `TC-9 (AC-8): hint reveals only the next move and marks the exercise not clean`
- **Status:** Pass

### TC-10: Solution playback finishes the line and marks it solved with help
- **Acceptance criterion:** AC-9
- **Priority:** high
- **Type:** functional
- **Preconditions:** clean storage, exercise 1 with `h8h2` played and the reply completed
- **Test data:** solution button mid-line
- **Steps:**
  1. Play the first user move and wait for the reply.
  2. Tap Solution and wait.
- **Expected result:** the remaining line is played to the final mate FEN, feedback says "Solved with help.", solved is `1 / 222`, and `usedSolution: true`, `solvedClean: false`.
- **Automated by:** `e2e/help.spec.js` › `TC-10 (AC-9): solution playback finishes the line and marks it solved with help`
- **Status:** Pass

### TC-11: Mid-sequence reload keeps position, errors and elapsed time
- **Acceptance criterion:** AC-10
- **Priority:** high
- **Type:** functional
- **Preconditions:** clean storage, exercise 1 open
- **Test data:** `h8h2` plus auto reply `h1h2`, then wrong move `a8a7`, wait > 1 s
- **Steps:**
  1. Play the first user move.
  2. Play a legal-but-wrong move.
  3. Wait 1.2 s and reload.
- **Expected result:** after the reload the board shows the position after `Rxh2 Kxh2` (black to move), the play list still contains `Rxh2+`, the error count is 1 and the elapsed time is greater than zero.
- **Automated by:** `e2e/session.spec.js` › `TC-11 (AC-10): mid-sequence reload keeps moves, errors and elapsed time`
- **Status:** Pass

### TC-12: Illegal input moves nothing and is not an error
- **Acceptance criterion:** AC-11
- **Priority:** high
- **Type:** negative
- **Preconditions:** clean storage, exercise 1 open
- **Test data:** `b7` → `b5` (blocked by the bishop on `b6`), then `e4` → `e3` (legal but wrong), then a tap on empty `d4`
- **Steps:**
  1. Attempt the blocked pawn move.
  2. Attempt a legal-but-wrong move.
  3. Tap an empty square with nothing selected.
- **Expected result:** the illegal move and the empty tap change nothing and count no error; only the legal-but-wrong move registers one error.
- **Automated by:** `e2e/play.spec.js` › `TC-12 (AC-11): illegal input moves nothing and does not count as an error`
- **Status:** Pass

### TC-13: Advancing after exercise 222 closes the cycle
- **Acceptance criterion:** AC-12
- **Priority:** high
- **Type:** functional
- **Preconditions:** clean storage, exercise 222 opened; solved via Solution
- **Test data:** exercise 222
- **Steps:**
  1. Jump to 222 and solve it with the Solution button.
  2. Press Next.
- **Expected result:** cycle becomes 2, the app opens exercise 1 with `0 / 222`, feedback says cycle 1 is complete, history has one entry `{ cycle: 1, solved: 1 }`, and no exercise remains solved in the new cycle.
- **Automated by:** `e2e/navigation.spec.js` › `TC-13 (AC-12): advancing after exercise 222 closes the cycle and starts the next one`
- **Status:** Pass

### TC-14: Corrupt restore input never overwrites progress
- **Acceptance criterion:** AC-13
- **Priority:** high
- **Type:** negative / security
- **Preconditions:** exercise 1 has one error recorded
- **Test data:** `{not valid json`, JSON `{ version: 1, current: { num: 999 } }`, base64 string `!!!not base64!!!`
- **Steps:**
  1. Record the current state.
  2. Try to restore each invalid input.
- **Expected result:** each attempt shows a clear error message, the stored state is byte-for-byte unchanged, and the error count is still 1.
- **Automated by:** `e2e/backup.spec.js` › `TC-14 (AC-13): corrupt file or invalid base64 leaves progress untouched`
- **Status:** Pass

### TC-15: Jump opens a valid exercise and rejects out-of-range values
- **Acceptance criterion:** AC-14
- **Priority:** high
- **Type:** functional / negative
- **Preconditions:** clean storage
- **Test data:** `100`, `500`, `0`; a partially played exercise 1
- **Steps:**
  1. Jump to 100; try 500; try 0.
  2. Play `h8h2` on exercise 1, jump away and back.
- **Expected result:** 100 opens and is stored as current; 500 and 0 show `Enter a whole number from 1 to 222.` and change nothing; the in-progress state of exercise 1 is kept when jumping away and back.
- **Automated by:** `e2e/navigation.spec.js` › `TC-15 (AC-14): jump opens a valid exercise and rejects out-of-range input`
- **Status:** Pass

### TC-16: Jump boundaries and malformed input
- **Acceptance criterion:** AC-14
- **Priority:** medium
- **Type:** boundary / negative
- **Preconditions:** clean storage
- **Test data:** `222`, `1`, `1.5`, `99999999`, empty value, typed `abc`
- **Steps:**
  1. Jump to 222, then to 1.
  2. Submit `1.5`, `99999999`, an empty value and text `abc`.
- **Expected result:** 222 and 1 open; every invalid value shows `Enter a whole number from 1 to 222.`, leaves the current exercise unchanged and does not corrupt the stored state.
- **Automated by:** `e2e/navigation.spec.js` › `TC-16 (AC-14): jump accepts the boundaries and rejects fractional, huge and text input`
- **Status:** Pass

### TC-17: Flip is remembered and auto-orientation wins on a new side
- **Acceptance criterion:** AC-15
- **Priority:** high
- **Type:** functional
- **Preconditions:** clean storage, exercise 1 (black to move)
- **Test data:** flip to white, reload, flip back, jump to exercise 2 (white to move), reload
- **Steps:**
  1. Flip and reload.
  2. Flip back and jump to exercise 2.
  3. Reload.
- **Expected result:** the manual choice survives reloads for the same side; exercise 2 with the other side to move re-orients to white automatically.
- **Automated by:** `e2e/navigation.spec.js` › `TC-17 (AC-15): the flip is remembered across reloads and auto-orientation wins on a new side`
- **Status:** Pass

### TC-18: The site reopens and plays offline
- **Acceptance criterion:** AC-16
- **Priority:** high
- **Type:** functional
- **Preconditions:** site loaded online once, service worker controlling the page
- **Test data:** offline reload, full line of exercise 1
- **Steps:**
  1. Wait for the service worker to control the page.
  2. Go offline and reload.
  3. Play the full line.
- **Expected result:** the board renders 64 squares, exercise 1 is shown with black to move, the moves play with the automatic reply and the exercise completes as `Solved. Checkmate.` while offline.
- **Automated by:** `e2e/offline.spec.js` › `TC-18 (AC-16): the site reopens offline from the service worker cache`
- **Status:** Pass (flaky on the first full run — #2; the race with the automatic reply was removed from the test)

### TC-19: Keyboard-only play and focus retention
- **Acceptance criterion:** FR-7 accessibility (no AC)
- **Priority:** medium
- **Type:** accessibility
- **Preconditions:** clean storage, exercise 1 open
- **Test data:** `h8`, six ArrowUp presses to `h2`, Enter
- **Steps:**
  1. Focus `h8`, press Enter to select it.
  2. Move the focus to `h2` with ArrowUp and press Enter.
  3. Wait for the automatic reply.
- **Expected result:** the square is selected (`aria-pressed="true"`), the move is played, the reply completes, focus stays on the board (`h2`) so the next move can be played without tabbing back.
- **Automated by:** `e2e/play.spec.js` › `TC-19 (FR-7): keyboard alone selects, plays and keeps focus on the board`
- **Status:** Pass

### TC-20: Selecting a piece shows its legal destinations with accessible names
- **Acceptance criterion:** AC-7 / FR-1
- **Priority:** medium
- **Type:** accessibility / functional
- **Preconditions:** clean storage, exercise 1 open
- **Test data:** select the rook on `h8`
- **Steps:**
  1. Click `h8`.
  2. Count the marked destination squares and read the aria labels.
- **Expected result:** `h8` is pressed and labelled "black rook, selected"; the 12 legal destinations of the rook are marked; `h2` is marked as a legal capture and labelled "h2, white pawn, legal capture"; the own rook on `a8` is not marked.
- **Automated by:** `e2e/play.spec.js` › `TC-20 (FR-1): selecting a piece marks exactly its legal destinations`
- **Status:** Pass

### TC-21: A rapid repeated tap does not double-count an error
- **Acceptance criterion:** AC-3 (error counting robustness)
- **Priority:** medium
- **Type:** boundary
- **Preconditions:** clean storage, exercise 1 open
- **Test data:** select `e4`, then tap `e3` twice in a row
- **Steps:**
  1. Tap `e4`.
  2. Tap `e3` twice quickly.
  3. Reload.
- **Expected result:** exactly one error is counted and stored after the reload.
- **Automated by:** `e2e/play.spec.js` › `TC-21 (AC-3): a rapid repeated tap does not double-count the error`
- **Status:** Pass

### TC-22: Malformed stored state starts a clean, working session
- **Acceptance criterion:** AC-1 / persistence rules
- **Priority:** medium
- **Type:** security / robustness
- **Preconditions:** `localStorage` contains truncated JSON under the versioned key
- **Test data:** `{"version":99,"current":`
- **Steps:**
  1. Open the app with the malformed value.
  2. Play a wrong move.
- **Expected result:** the app renders, opens exercise 1 with `0 / 222`, rewrites a valid state, and remains playable (error is recorded).
- **Automated by:** `e2e/session.spec.js` › `TC-22 (AC-1): malformed stored state starts a clean session`
- **Status:** Pass

### TC-23: Text contrast meets WCAG AA
- **Acceptance criterion:** AC-7 (visual legibility)
- **Priority:** medium
- **Type:** accessibility
- **Preconditions:** clean storage, exercise 1 open
- **Test data:** computed colours of body text, muted text, feedback tones, primary button and board coordinates on both square colours
- **Steps:**
  1. Read the computed colours from the rendered page and the CSS variables.
  2. Compute the WCAG contrast ratio of each pair.
- **Expected result:** every text pair is at least 4.5:1, including the coordinates on the light and dark squares.
- **Automated by:** `e2e/play.spec.js` › `TC-23 (AC-7): text and coordinate contrast meets WCAG AA`
- **Status:** Pass

### TC-24: Touch targets are at least 44 px
- **Acceptance criterion:** AC-7 / mobile polish
- **Priority:** low
- **Type:** accessibility
- **Preconditions:** clean storage, exercise 1 open
- **Test data:** all visible buttons and inputs, including the 64 board squares
- **Steps:**
  1. Measure the bounding box of every visible interactive element.
- **Expected result:** no interactive element is smaller than 44×44 CSS px.
- **Automated by:** `e2e/play.spec.js` › `TC-24 (AC-7): every interactive control is at least 44 px`
- **Status:** Pass

### TC-25: The daily quota is shown as guidance
- **Acceptance criterion:** FR-5 (no AC)
- **Priority:** low
- **Type:** functional
- **Preconditions:** clean storage, cycle 1 starting today
- **Test data:** none
- **Steps:**
  1. Open the app and read the quota line.
- **Expected result:** the header shows `Today: exercises 1–8 of cycle 1`.
- **Automated by:** `e2e/navigation.spec.js` › `TC-25 (FR-5): the header shows the daily quota guidance`
- **Status:** Pass

### TC-26: Drag and drop plays a move
- **Acceptance criterion:** FR-1
- **Priority:** medium
- **Type:** functional
- **Preconditions:** clean storage, exercise 1 open
- **Test data:** drag the rook from `h8` to `h2`
- **Steps:**
  1. Press the pointer on `h8`, move to `h2`, release.
- **Expected result:** the rook move is accepted exactly like tap-tap, the reply follows and the move list shows `Rxh2+`.
- **Automated by:** `e2e/play.spec.js` › `TC-26 (FR-1): dragging a piece to its destination plays the move`
- **Status:** Pass

### TC-27: Clearing progress requires confirmation and can be cancelled
- **Acceptance criterion:** AC-6 (clear progress is behind a confirmation)
- **Priority:** medium
- **Type:** negative / data safety
- **Preconditions:** exercise 1 solved
- **Test data:** none
- **Steps:**
  1. Open Settings, press "Clear progress".
  2. Press Cancel and close the dialog.
- **Expected result:** the confirmation appears, cancelling keeps the progress (`1 / 222`) and nothing is deleted.
- **Automated by:** `e2e/backup.spec.js` › `TC-27 (AC-6): cancelling the clear-progress confirmation keeps the data`
- **Status:** Pass

### TC-28: A user promotion asks for the piece and completes the line
- **Acceptance criterion:** FR-1
- **Priority:** medium
- **Type:** functional
- **Preconditions:** clean storage, exercise 90 opened (its line ends with `exd8=Q`)
- **Test data:** user moves `h4f6`, `e6e7`, `e7d8` with promotion `q`
- **Steps:**
  1. Play `Bxf6` and wait for the reply.
  2. Play `e7` and wait for the reply.
  3. Move the pawn to `d8` and choose Queen.
- **Expected result:** the promotion picker offers four pieces, choosing Queen plays `exd8=Q`, the exercise is solved and counted as `1 / 222`.
- **Automated by:** `e2e/play.spec.js` › `TC-28 (FR-1): a user promotion asks for the piece and completes the line`
- **Status:** Pass

### TC-29: A shape-valid backup with an illegal in-progress move is rejected
- **Acceptance criterion:** AC-13
- **Priority:** high
- **Type:** negative / security
- **Preconditions:** exercise 1 has one error recorded
- **Test data:** a backup whose state passes the schema but stores `open.moves: ["a1a8"]` for exercise 1 (a1 is empty; the move is illegal)
- **Steps:**
  1. Record the current state.
  2. Try to restore the crafted backup from a file.
  3. Reload the app.
- **Expected result:** the import is rejected with a clear message, nothing is overwritten, no page error is thrown, and the board still renders after the reload.
- **Automated by:** `e2e/backup.spec.js` › `TC-29 (AC-13): a shape-valid backup with an illegal in-progress move is rejected`
- **Status:** Pass (retested in `ee06ad8`; #1 verified fixed)

### TC-30: A mid-sequence backup restores the played moves and the error count
- **Acceptance criterion:** AC-6
- **Priority:** high
- **Type:** functional / regression
- **Preconditions:** clean storage, exercise 1 with `Rxh2 Kxh2` played and one wrong move recorded
- **Test data:** backup downloaded mid-sequence, progress cleared, then restored
- **Steps:**
  1. Play `h8h2`, wait for the reply, play the wrong move `a8a7`.
  2. Download the backup and clear progress.
  3. Restore the backup file.
- **Expected result:** the board is back on the position after `Rxh2 Kxh2` with black to move, the move list shows `Rxh2+`, the error count is 1, and `open.moves` is `["h8h2","h1h2"]` (the prefix the new validation must keep accepting).
- **Automated by:** `e2e/backup.spec.js` › `TC-30 (AC-6): a mid-sequence backup restores the played moves and the error count`
- **Status:** Pass

### TC-31: Orientation stays pinned to the exercise start through every ply
- **Acceptance criterion:** AC-7 (also protects AC-15)
- **Priority:** high
- **Type:** functional / regression
- **Preconditions:** clean storage, exercise 1 (black to move, auto-oriented black)
- **Test data:** full line `Rxh2`, `Kxh2`, `Rh8#`; `MutationObserver` on `#board[data-orientation]`
- **Steps:**
  1. Record the initial orientation and observe changes on the board element.
  2. Play the whole line, including the automatic reply.
  3. Read the final orientation and the recorded changes.
- **Expected result:** the board never changes orientation during the exercise; it ends `data-orientation="black"` and the recorded change list is empty. (Issue #6: the board used to flip to `white` after every correct move.)
- **Automated by:** `e2e/play.spec.js` › `TC-31 (AC-7): orientation stays pinned to the exercise start through every ply`
- **Status:** Pass (retested in `cf4c68b`; #6 verified fixed)

### TC-32: A dataset update keeps all progress and resets only the stale sequence
- **Acceptance criterion:** AC-17
- **Priority:** high
- **Type:** functional / data migration
- **Preconditions:** stored state from the previous dataset: cycle 2, orientation black, exercise 2 solved, one history entry, and exercise 14 in progress on the old line (`d8d3`, `f1g2`, `h4e1`) with 2 errors, 15 s, hint used and 4.2 s in the open sequence
- **Test data:** the state above, loaded with the corrected dataset
- **Steps:**
  1. Open the app with the stored state.
  2. Inspect the board, header, stored state and quarantine key.
  3. Try an invalid base64 restore.
  4. Play the first move of the corrected line (`d8d3`).
- **Expected result:** the app opens exercise 14 at its start FEN with 2 errors and `1 / 222` solved; the quarantine key holds the exact raw previous state; exercise 14's open sequence is `[]` with its elapsed time kept; every other field (solved mark on 2, cycle, history, orientation, current) is unchanged; the invalid restore still errors without touching state or quarantine; the repaired session plays against the corrected line.
- **Automated by:** `e2e/dataset-update.spec.js` › `TC-32 (AC-17): a dataset update keeps progress and resets only the stale sequence`
- **Status:** Pass

### TC-33: A valid mid-sequence session is kept and nothing is quarantined
- **Acceptance criterion:** AC-17
- **Priority:** high
- **Type:** functional
- **Preconditions:** stored exercise 14 with `open.moves: ["d8d3","f1g2"]` (a prefix shared by the old and corrected lines)
- **Test data:** as above
- **Steps:**
  1. Open the app.
  2. Read the stored state and the quarantine key.
- **Expected result:** the two played moves are still there and the quarantine key is null (nothing was changed, so nothing is quarantined).
- **Automated by:** `e2e/dataset-update.spec.js` › `TC-33 (AC-17): a valid mid-sequence session is kept as-is and nothing is quarantined`
- **Status:** Pass

### TC-34: A shape-valid backup with a stale sequence is rejected by strict import
- **Acceptance criterion:** AC-17 (last clause) / AC-13
- **Priority:** high
- **Type:** negative / security
- **Preconditions:** clean app with one error recorded on exercise 1
- **Test data:** a backup payload whose state is valid but stores exercise 14's obsolete line (`d8d3`, `f1g2`, `h4e1`) as `open.moves`
- **Steps:**
  1. Record the current state.
  2. Restore the crafted backup from a file.
  3. Close Settings and check the error count.
- **Expected result:** the import is rejected with "That is not a Woodpecker trainer backup.", the stored state (ignoring live elapsed time) is unchanged, no quarantine is created, and the error count is still 1. Imported backups keep the strict all-or-nothing validation; only local loads repair stale sequences.
- **Automated by:** `e2e/dataset-update.spec.js` › `TC-34 (AC-17): importing a shape-valid backup with a stale sequence is rejected untouched`
- **Status:** Pass

---

## Not covered

- **Deployment (FR-9):** the GitHub Actions workflows are inspected in code review and the build is run locally; an actual Pages deployment is outside a local test run.
- **Timer pausing on a hidden tab (FR-6/assumption 1):** covered by unit tests with mocked timers in `tests/clock.test.js`; Playwright cannot reliably simulate a hidden tab on Chromium mobile emulation.
- **Solving all 222 exercises manually:** the dataset safety net (`tests/exercises.test.js`) validates every FEN and UCI line; the UI is exercised on a representative exercise (1), a mate line (2 via jump) and the special case (11).
- **Promotion with a non-queen piece:** TC-28 covers the picker and the queen path for exercise 90; under-promotion (rook, bishop, knight) is not exercised end to end because it is not part of the solution and only produces a counted wrong move.
- **Settings dialog touch targets:** TC-24 measures the main screen; the dialog controls (file picker, code textareas) are measured at WCAG AA (≥24 px) but not at the stricter 44 px target.
- **Full-length `open.moves` with `solvedInCycle: false`:** a crafted backup whose open move list is the complete solution is still accepted and leaves the exercise impossible to finish; tracked as the minor issue #3. The acceptance suite does not automate this state because it is outside the ACs.
- **Manual orientation across a cycle rollover:** a manual flip on the last exercise of a cycle can survive into the next cycle's first exercise; tracked as the minor issue #7. TC-17 covers the normal "open another exercise with the other side" path, not the rollover path.
- **Clear progress after a quarantine:** an explicit clear leaves the quarantine copy behind; tracked as the minor issue #9. It is outside the AC-17 repair path, so it is not automated in the acceptance suite.
