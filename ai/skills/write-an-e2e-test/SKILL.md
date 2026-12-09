---
name: write-an-e2e-test
description: Write or extend a Playwright end-to-end test in e2e/ for Vision 2030 pieces, run against devenv. Use when asked for automated tests, e2e tests, Playwright tests, or to prove a flow works in the real app.
---

# Write an e2e test

Read [`e2e/README.md`](../../../e2e/README.md) for setup. The tests run against devenv at `https://local.permanent.org`, signed in as a local test account.

## Rules

- **Black-box.** Never import app code. The few URLs a test needs are repeated in `e2e/support/e2e-environment.ts` on purpose.
- **Drive the UI like a user:** `getByRole`, `getByLabel` and visible text. Fall back to a class selector only for things that have no role or name, such as a list row.
- **Never hardcode an account's data.** Capture the stela response in the same run (`e2e/support/stela-responses.ts`) and compare the screen with it.
- **Prove in-app navigation.** When a link should move between vision and old screens without a reload, call `markCurrentDocument(page)` before the click and `expectStillOnMarkedDocument(page)` after it.
- **One spec file per thing a user does**, named after it (`dashboard.spec.ts`, `side-menu.spec.ts`). Phone-only checks go in `phone.spec.ts`, which runs in the `phone` project (Pixel 7). Everything else runs on desktop (1440×900).
- **Tests share one account** and run one at a time. A test that changes the account's state (such as switching archives) says so in its name or a one-line comment.
- **Skip, don't fail, on missing preconditions** the test account can't meet, with `test.skip(condition, reason)`.
- **No secrets in code.** Read them with `readRequiredEnvironmentVariable`.

## Steps

1. Add or extend a spec in `e2e/tests/`.
2. If you need new stela data, add a capture helper to `e2e/support/stela-responses.ts` that waits for the response before `page.goto`.
3. `npm run lint:tsc` type-checks `e2e/`.
4. `npm run e2e`, or `npm run e2e -- --ui` to watch it, and `npm run e2e:report` for the last report.
