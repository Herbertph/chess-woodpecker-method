# Review: corrected-dataset

- **Verdict:** APPROVED
- **Commit reviewed:** `d88785a` (code `e4be536` + dataset/spec `7b3c6a9`, on top of `main`)
- **Spec:** docs/specs/mvp-woodpecker-trainer.md (new FR-10 / AC-17)
- **Build and tests (run by the reviewer):**
  - `npm run build` → passes (`dist/sw.js` emitted)
  - `npm test` → 6 files, 51 tests passed (dataset safety net included)
  - `npx playwright test` → 34 passed (54.3 s, no retries)
- **QA report:** agrees with my run (docs/test-reports/mvp-woodpecker-trainer.md: same commands, same counts).
- Prior reviews: docs/reviews/mvp-woodpecker-trainer.md (APPROVED), docs/reviews/board-orientation-per-ply.md (APPROVED).

## Fix assessment (FR-10 / AC-17)

Addresses the root cause at the right layer. The repair lives in `loadState` (`src/engine/storage.js:168-208`), not in the UI: strict `normalizeState` is still the gate for **imports** (`importBackup` is untouched, so AC-13 stays all-or-nothing), while a stored state that is shape-valid but holds in-progress sequences that no longer prefix the updated solution lines is repaired — only `open.moves` is reset (`resetStaleSessions`, `storage.js:154-163`), keeping `elapsedMs`, errors, solved marks, cycle, history and orientation. The raw previous state is written to `woodpecker-trainer/quarantine` **before** the repaired state can be saved (`storage.js:204`), and a state that cannot be repaired at all (broken shape or unparseable JSON) is quarantined before starting fresh.

The behavior change versus the issue #1 fix is intentional and spec'd: FR-10 replaces "invalid stored state → fresh" with "repair + quarantine" for the dataset-update case. The strict-import test was adjusted accordingly; the strict *import* assertions remain (TC-14, TC-29, TC-34).

Dataset swap (`7b3c6a9`) verified: exactly the records the spec Data section describes (40 corrected solution lines, mate fixes #138/#168/#205 — spot-checked: #14 `d8d3 f1g2 h8d8`, #138/#205 mate, #168 non-mate, #185 confirmed FEN), and the unchanged data safety net in `tests/exercises.test.js` passes against it, pinning legality, mate flags and SAN↔UCI for all 222 records. The solve-state test that referenced exercise 22 was made dataset-independent — a good adaptation, not a weakened assertion.

Discriminating power of the new tests, checked by tracing the old behavior: on `main`, the TC-32 stale payload makes strict `normalizeState` fail → fresh state (progress destroyed), so TC-32's error-count and quarantine assertions would fail. TC-33 proves the valid-prefix path is untouched; TC-34 proves imports stay strict.

## Requirements coverage (this branch)

| Requirement | Implemented in | Tested by | Status |
| --- | --- | --- | --- |
| AC-17 repair on load keeps all other progress | `src/engine/storage.js` (`resetStaleSessions`, `loadState`) | TC-32, unit `storage.test.js` | Pass |
| AC-17 quarantine before any change | `src/engine/storage.js:204` | TC-32 (byte-for-byte raw) | Pass |
| AC-17 imports stay strict all-or-nothing | `importBackup` (untouched) | TC-34, TC-14, TC-29 | Pass |
| Valid prefix session kept, no quarantine | `src/engine/storage.js` | TC-33, unit | Pass |
| Corrected dataset safety net | `src/data/woodpecker-easy-222.json` | `tests/exercises.test.js` (unchanged, green) | Pass |
| AC-1…AC-16 regression | no UI changes; `e2e/helpers.js` additive `orientation` param | TC-1…TC-31 | Pass |

## Blockers

None.

## Should fix

- S-1 (issue #9, backlog): "Clear progress" resets the main key but leaves the full old state in `woodpecker-trainer/quarantine`, while the confirmation copy says everything is removed. Either delete the quarantine on the confirmed clear or change the copy. No remote exposure; local-only.
- S-2 (issue #10, flaky-test): TC-6/TC-30 exceeded the 30 s Playwright timeout under full-suite load; fixed by `test.slow()` without touching assertions. Stays open until merge per team convention.
- S-3/#3, #4, #7: pre-existing minors from earlier rounds, unchanged here (restore full-line state, drag state across exercise change, orientation across rollover).

## Suggestions

- R-1 (for the Analyst): FR-10 says the quarantine "remains recoverable", but nothing can read it outside devtools. Clarify whether devtools access satisfies the requirement or a Settings export is expected.
- R-2: a stale state is parsed twice (strict pass, then repair pass). Trivial cost; the current order is what preserves import semantics — no change needed.
- R-3: no unit case for multiple simultaneously stale entries; the loop is simple and the e2e covers one entry. Optional.

## Security notes

The repair path only reads `localStorage`; imported backups remain strictly validated at the boundary; the quarantine holds raw local progress text and is never parsed for display or rendered (no XSS surface). The dataset is bundled at build time and pinned by the safety-net suite. No secrets, no new dependencies, no dependency changes. No findings.

## Not reviewed

- A real GitHub Pages deployment of this branch (runs on merge to main).
- Multiple simultaneously stale sequences (reasoned, not automated — R-3).
- The quarantine-after-clear interaction (#9): filed with manual repro, tracked as backlog.
