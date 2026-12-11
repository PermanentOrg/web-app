# Vision 2030 principles

How we build the new pieces of the web app, one slice at a time, inside this repo. The old app keeps running around them, and each piece replaces an old screen once it's ready.

## Where things live

```
src/app/vision/
  vision-entry-points.ts   the only constants the old app may import (route path, URL, flag name)
  vision.routes.ts         lazy routes for every vision piece, with the vision HttpClient
  core/
    legacy/          the only door to the old app (see "The legacy boundary")
    stela/           StelaApiUrlService: builds and recognises /api/v2 URLs
    auth/            the vision route guard and the stela auth token interceptor
    feature-flags/   requireVisionFeatureFlag, the canMatch guard every piece sits behind
    account/         CurrentAccountFacade (stela /accounts/me)
    data-access/     WidgetLoadState and toWidgetLoadState
    layout/          the vision shell: side menu, account menu, "I want to go back"
  ui/                feature-agnostic presentational components, such as WidgetCard
  domain/<domain>/
    data-access/     stela response types, mapping functions and the domain's facade
    feature/         smart, route-level pages that inject a facade
    ui/              presentational components for this domain
  styles/            the vision theme: --pv-* tokens and the Angular Material theme
  testing/           test and Storybook helpers
e2e/                 Playwright tests that run against devenv
```

## Hard rules

- **Stela only.** Vision code calls `/api/v2/...` and nothing else. Never call the old PHP API. If stela lacks something, it gets built in stela first.
- **The legacy boundary is one folder.** Only `src/app/vision/core/legacy/` may import old app code, and only to read shared state (the session, the auth token, feature flags, the environment) or to name old screens' URLs. Everything else in `vision/` goes through it. ESLint enforces this both ways:
  - vision code outside `core/legacy/` can't import the old app's path aliases (`@shared/*`, `@core/*`, `@root/*`, ...) or reach outside `vision/` with a relative path;
  - the old app can only import `vision-entry-points.ts`, `vision.routes.ts` and `core/feature-flags/require-vision-feature-flag.guard.ts`.
- **Every piece sits behind a feature flag.** Its route uses `canMatch: [requireVisionFeatureFlag(FLAG_NAME)]`, so when the flag is off the route doesn't exist and the old screen still answers. Flags come from stela's `feature_flag` table (`globally_enabled`). Turn them on locally, in dev and in staging, and leave them off in production until the piece is ready.
- **Don't refactor the old app as part of a piece.** Touch only what the hand-off needs (a link, a route), and list anything else as a follow-up.

## Data

- **Facades own the data.** A domain's facade uses `httpResource` against stela and exposes readonly signals, usually one `WidgetLoadState` (`loading` / `error` / `ready`) per widget. Side effects that follow the data, such as polling while an archive avatar is generated, are `effect`s with `onCleanup` inside the facade.
- **Provide facades on the route or the page, never in root.** The vision routes provide their own `HttpClient` with the stela auth token interceptor. A root-provided facade would get the old app's `HttpClient` instead, which doesn't add the token.
- **Map before the UI sees it.** A pure function in the facade turns a stela response into what a widget renders, such as `toOwnedArchiveListItem`. Widgets never reshape raw responses.
- **No NgRx.** Signals and services.

## Navigation

- Links to old screens use `routerLink` with a `UrlTree` from `Router.parseUrl(...)`, so they navigate inside the same Angular app without reloading the page. `parseUrl` understands the old app's named outlets and fragments, such as `/app/(private//dialog:settings)#legacy-planning`.
- Every old URL the vision code uses is a constant in `core/legacy/legacy-app-urls.ts`, so they're easy to find and delete when the old screen goes away.
- External pages (the help desk) are plain `href`s with `target="_blank"`.

## Components

- Standalone, with `changeDetection: ChangeDetectionStrategy.OnPush` set explicitly (Angular 21 still defaults to `Default`).
- `input()`, `output()`, `computed()` and native control flow (`@if`, `@for`, `@switch`). Import only what the template uses.
- **Smart vs presentational:** pages in `feature/` inject a facade and wire it to components. Components in `ui/` only take inputs and emit outputs, so they render in Storybook without providers.
- Selectors use the `pr-vision-` prefix. File names follow this repo's `name.component.ts` pattern.
- Build with Angular Material, restyled with the `mat.*-overrides` mixins and the `--pv-*` tokens from `styles/_vision-theme.scss`, never raw hex values. Everything is scoped under `.pr-vision-theme` so it can't leak into the old app.
- Text uses `--pv-font-family`, the `VisionUsual` family the theme declares from `src/assets/fonts/Usual/`, with `--pv-font-weight-regular` (400) and `--pv-font-weight-medium` (600). Don't use the CDN `Usual` family: its stylesheet labels the italic files as upright, so weight 400 comes out italic.
- Icons are Font Awesome Pro (`@fortawesome/pro-regular-svg-icons`) through `FaIconComponent`. Import `IconDefinition` from the same Pro package, not from `@fortawesome/fontawesome-svg-core`, or the types won't match. Decorative icons get `aria-hidden="true"`.
- Names are verbose and descriptive. Comments only say what the code can't, in one line.

## Testing

Every change ships with unit tests, and every user-visible change ships with Playwright tests too.

| Kind       | Tool                      | Lives in                     | Covers                                                                       |
| ---------- | ------------------------- | ---------------------------- | ---------------------------------------------------------------------------- |
| Unit       | Karma + Jasmine, ng-mocks | `*.spec.ts` next to the code | Facades, mapping functions, guards, interceptors, components' inputs/outputs |
| Stories    | Storybook                 | `*.stories.ts` next to `ui/` | Ready, empty, loading and error states                                       |
| End-to-end | Playwright against devenv | `e2e/tests/`                 | What a user does in a real session, compared with real stela responses       |

Unit test notes, learned the hard way:

- Components: `MockBuilder(Component).keep(...)` and `MockRender`. Keep `WidgetCardComponent` (and `DatePipe` if you assert dates) when you check rendered text.
- Router links: leave `RouterLink` mocked and assert the binding with `ngMocks.input(element, 'routerLink')`. Keeping the real router under ng-mocks drags in half its internals.
- `httpResource`: `TestBed.tick()` sends the request, `HttpTestingController` answers it, then `await TestBed.inject(ApplicationRef).whenStable()` before asserting. `reload()` does nothing while a resource is still loading, so let it settle first.
- Timers in facades: `fakeAsync` with `tick(...)`, `flushMicrotasks()` and `TestBed.tick()` after each response.
- Image `error` events: dispatch `new Event('error')` on the element. `ngMocks.trigger(..., 'error')` fails the test with no message.

## Definition of done

From the repo root, in this order:

1. `npm run format`, then `npm run lint:stylelint`.
2. `npm run lint` (ESLint with the vision fence, Stylelint, Prettier, and the type check of `src/` and `e2e/`).
3. `npm run test:build`.
4. `npm run e2e` against devenv (see `e2e/README.md`).
5. `npm run build`.

And for the change itself:

- [ ] New or changed behaviour has unit tests next to the code.
- [ ] New or changed user-visible behaviour has Playwright tests in `e2e/tests/`.
- [ ] New or changed `ui/` components have stories for ready, empty, loading and error.
- [ ] Blockers and surprises are written down in `docs/vision-2030-pilot-notes.md`.
- [ ] No secrets, tokens, `.env` values or personal data anywhere in the diff.
