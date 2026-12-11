# End-to-end tests

Playwright tests for the Vision 2030 pieces, run against devenv at `https://local.permanent.org`, signed in as a local test account.

## Setup

1. Have devenv running. After any new dependency in `package.json`, rebuild the web-app image (`docker compose build web-app` in devenv), because the container bakes `node_modules` into the image.
2. Turn on the `vision-dashboard` feature flag in devenv's database:
   `INSERT INTO feature_flag (name, description, globally_enabled) VALUES ('vision-dashboard', 'Vision 2030 dashboard', true);`
3. Create a test account in your local devenv. It should own **at least two archives**, or the archive-switch test skips itself.
4. Add `E2E_ACCOUNT_EMAIL` and `E2E_ACCOUNT_PASSWORD` for that account to `.env` in the repo root (see `.env.template`). The email must pass the old login form's email check. Never use a real account.

## Run

| Command               | What it does                                   |
| --------------------- | ---------------------------------------------- |
| `npm run e2e`         | Every test, headless                           |
| `npm run e2e -- --ui` | Playwright's UI mode, to watch and debug tests |
| `npm run e2e:report`  | Opens the HTML report of the last run          |

## How it works

- `global-setup.ts` checks the `vision-dashboard` flag is on, then signs in once through the old login page and saves the session to `e2e/.auth/session.json` (git-ignored, it holds the token). Every test reuses it.
- Tests run one at a time, because they share one account and switching archives changes that account's state.
- Two projects: `desktop` (1440×900) for everything, and `phone` (Pixel 7) for `phone.spec.ts`.

Writing tests: see [`ai/skills/write-an-e2e-test`](../ai/skills/write-an-e2e-test/SKILL.md).
