# chess-woodpecker-method

Json a ser usado

Built with a multi-agent pipeline: requirements analyst → developer → tester → pull request. A human reviews and merges every PR.

## Stack

- Vite + vanilla JavaScript (no framework) — one static page, bundled and hashed at build time.
- chess.js for rules, move legality, SAN generation and mate detection.
- Vitest for unit tests of the DOM-free engine modules.
- Playwright (Chromium, Pixel 7 profile) for end-to-end acceptance tests.
- `localStorage` only, under the versioned key `woodpecker-trainer/v1`.
- A generated service worker (`dist/sw.js`) precaches the build so the site reopens offline.
- GitHub Actions: `ci.yml` runs build, unit and e2e tests on PRs and `main`; `deploy.yml` publishes `dist/` to GitHub Pages on merges to `main`.

## Commands

- `npm install` — install dependencies
- `npm run dev` — dev server on http://localhost:5173
- `npm run build` — production build into `dist/` (also emits `dist/sw.js`)
- `npm run preview` — serve the production build
- `npm test` — Vitest unit tests, once
- `npm run test:watch` — Vitest in watch mode
- `npm run test:e2e` — Playwright acceptance tests (builds and serves the site on port 4174)

Playwright manages its own server; never point tests at the app in another browser tab or at port 4545.

## Structure

- `src/data/woodpecker-easy-222.json` — embedded exercises, book order 1–222 (validated dataset)
- `src/engine/` — pure modules, no DOM; the business logic lives here
  - `exercises.js` — data access by number, totals, the exercise 11 exception
  - `solve-state.js` — apply a user move, validate against the solution, opponent reply, completion
  - `storage.js` — versioned state schema, load/save, validation, backup import/export and base64 codec
  - `cycles.js` — cycle schedule, quotas, rollover and history
  - `stats.js` — per-exercise and per-cycle aggregation, accuracy, duration formatting
  - `clock.js` — visible-tab time accumulation
- `src/ui/` — single-screen app
  - `board.js` — SVG board rendering, orientation, selection and legal-move marks
  - `app.js` — composition: HUD, play flow, hint/solution, navigation, settings and backup
  - `effects.js` — delays for automatic moves and reduced-motion helpers
  - `styles.css` — mobile-first theme
- `tests/` — Vitest unit tests (one file per engine module, plus the dataset safety net)
- `e2e/` — Playwright specs; test titles start with the acceptance criterion id (`AC-n: ...`)
- `.github/workflows/ci.yml` — build + unit + e2e on every PR and push to `main`
- `.github/workflows/deploy.yml` — build + deploy to GitHub Pages on merge to `main`

- `docs/specs/`: feature specs written by the requirements analyst
- `docs/test-cases/`: test cases (TC-n, with steps and expected results) written by the tester
- `docs/test-reports/`: test reports written by the tester
- Bugs found in testing are filed as GitHub issues labeled `bug` and `severity: *`. Fix commits reference the issue (`fix: ... (#12)`), and PRs close them with `Fixes #12`.

## Conventions

- Everything in the repository is written in English: code, comments, docs, commit messages, PR descriptions.
- Keep business logic in pure, testable functions, separate from UI code.
- Never render user input as HTML.
- Prefer accessible markup (labels, roles, `aria-*`). End-to-end tests locate elements with `getByRole`, `getByLabel` and `getByText` where possible.
- Name tests after behavior. Acceptance tests start with their criterion ID, for example `AC-2: rejects a blank title`.
- Commits follow Conventional Commits: `feat:`, `fix:`, `test:`, `docs:`, `refactor:`, `chore:`.
- Feature branches are named `feature/<slug>`, or keep the branch Claude Code created for a worktree session. Never commit to `main`.

## Definition of done

- Every acceptance criterion in the spec is covered by at least one test.
- Build, unit tests and end-to-end tests all pass.
- No unrelated changes in the diff.
