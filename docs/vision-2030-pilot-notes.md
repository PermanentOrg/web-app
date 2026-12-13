# Vision 2030 pilot notes: slice by slice (PER-10940)

What we learned building the dashboard pilot inside web-app (`src/app/vision/`), instead of as a second app. The second-app pilot (PER-10916) built the same scope, so the two can be compared directly.

## What was built

- `/app/dashboard`, behind the `vision-dashboard` feature flag: a new shell (side menu, account menu) with two widgets, the new user checklist and the list of archives the user owns. Same scope as the second-app pilot: checklist rows aren't links yet and "Create an Archive" doesn't do anything yet.
- A "Try out the new app" button in the old top bar (private files, flag on, wider than a phone), and "I want to go back" on the dashboard.
- An ESLint fence that keeps vision code and old code apart, both ways.
- Unit tests (68), Storybook stories, Playwright tests (19) and the `ai/` guidance folder.

## Blockers

1. **devenv can't serve the branch until the web-app image is rebuilt.** The container bakes `node_modules` into the image and only mounts `src/`, so new dependencies (`@angular/material`, `@playwright/test`) don't exist inside it. Fix: `docker compose build web-app` in devenv, then restart it. Every new dependency will need the same.
2. **Feature flags live in the database.** To see the dashboard locally, the `vision-dashboard` flag needs a row in devenv's `feature_flag` table with `globally_enabled = true` (or a POST to stela's admin `/api/v2/feature-flags`). Dev and staging need the same before anyone can try it there.
3. **The old feature flag service didn't say when it was ready.** It fetched flags in the background, so a route guard checking a flag on first load would always see "off". I added `FeatureFlagService.whenReady()` (with a spec) and the vision guard awaits it.

## Confusing or surprising

- **Node version.** `.node-version` and `engines` say 26. Installing with an older npm (11.6) rewrote unrelated lockfile metadata. npm 11.19 (Node 24.22) gave a clean, additions-only lockfile diff. Worth agreeing on one Node/npm pair for the team.
- **No HTTP interceptors in the old app.** The old app adds its token by hand in `HttpV2Service`. The vision route provides its own `HttpClient` with a stela-only token interceptor. Side effect: vision facades must be provided on the route or page, not in root, or they'd get the old `HttpClient` without the token.
- **`httpResource` is still experimental in Angular 21.** We use it anyway, as the second app does, because it gives loading and error states as signals. It may change shape before it's stable.
- **Angular 21 isn't Angular 22.** No `@Service()`, components default to `ChangeDetectionStrategy.Default` (so vision components set `OnPush` explicitly), the app runs on zone.js and the tests on Karma. The second app's guidance doesn't copy over word for word.
- **Font Awesome types.** The Pro icon packages carry their own copy of the icon types, which doesn't match `@fortawesome/fontawesome-svg-core`'s. Import `IconDefinition` from the Pro package. The old code never hit this because its templates aren't strictly type-checked.
- **Fonts.** The app loads `Usual` from a CDN whose stylesheet labels the italic files as upright, so text at weight 400 renders in italic. Separately, the `UsualRegular`/`UsualMedium` families only exist once a component that imports `_fonts.scss` has loaded. The vision theme declares its own `VisionUsual` family from `src/assets/fonts/Usual/`. As far as I can tell the CDN issue also touches old screens that use `Usual` at 400, but I haven't checked which ones. Worth a look.
- **ESLint can't follow TypeScript paths by default.** Only the Node import resolver is installed, so `import/no-restricted-paths` saw nothing until the fence blocks told it to try `.ts` files. Path aliases (`@shared/...`) still aren't resolved, so they're fenced by name with `no-restricted-imports`.
- **The old login doesn't come back.** Signing in always lands on `/app/private`, so a logged-out visitor sent from the dashboard to the login page doesn't return to the dashboard. Adding a return URL to the old login is a follow-up.
- **The old auth guard calls the v1 API** (`checkSession`). The vision guard only checks the session the old app already loaded, and a 401 from stela sends the visitor to the login page.
- **ng-mocks and the router.** Keeping the real `RouterLink` under ng-mocks pulls in half the router. Asserting the `routerLink` binding works better. `ngMocks.trigger(element, 'error')` fails the test with no message, so tests dispatch a plain `Event` instead.
- **The old app writes outlet URLs with `/__/`.** Its `DoubleSlashUrlSerializer` turns `/app/(private//dialog:settings)` into `/app/(private/__/dialog:settings)` so servers that collapse `//` don't break redirects. Vision links go through the same router, so they get this for free. Tests that compare `href`s must expect `/__/`.
- **The avatar status spelling** (`status.archive.gen_avatar` from archive search vs the documented `generate-avatar`) is carried over from the second-app pilot. I didn't re-check it against stela here.

## What worked well (the case for slice by slice)

- **No reload between old and new screens.** Links go through the same Angular router in both directions (the e2e tests prove it with a marker on `window`). The second app needs a full page load for every hand-off.
- **Shared session for free.** Same origin, same `AUTH_TOKEN`, same account state; no token hand-off to design.
- **Existing assets.** Font Awesome Pro, the Usual font files and the logo were already in the repo.
- **One deploy, one CI.** The vision code rides on web-app's lint, test and build pipelines.
- **Reuse is one import away.** For example, the old `TaskLinkPipe` could make the checklist rows clickable later. The fence decides how much of that is allowed.

## What it costs

- The vision code has to live with the old app's versions and tooling (Angular 21, zone.js, Karma, the old ESLint config) until the whole repo moves.
- The global stylesheet grows by the vision theme (about 11 kB raw, 2 kB gzipped). The vision JavaScript is lazy-loaded (about 21 kB gzipped across the shell and the page).
- The fence is only as good as its rules. SCSS imports aren't checked.

## Not verified yet

- The archive-switch Playwright test skips itself unless the test account owns at least two archives, so it hasn't run yet. The other 18 pass against devenv.
- The flag rollout for dev and staging.
