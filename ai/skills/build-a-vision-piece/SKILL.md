---
name: build-a-vision-piece
description: Move one more screen of the web app into src/app/vision as a flagged Vision 2030 piece. Use when asked to build, port or rewrite a screen "the vision way", "slice by slice", or "in the new app".
---

# Build a vision piece

Read [`ai/principles.md`](../../principles.md) first. This is the order that worked for the dashboard pilot.

## 1. Check what stela gives you

- List every piece of data the screen shows and find the stela endpoint for each (`stela/packages/api/src/routes/index.ts` lists the mounts). Prefer the plural, non-deprecated path (`/accounts`, not `/account`).
- If something only exists in the old PHP API, stop and raise it: it gets built in stela first. Don't call PHP from vision code.

## 2. Add the flag and the route

- Pick a flag name (`vision-<piece>`) and add it, with the route path and URL, to `src/app/vision/vision-entry-points.ts`.
- Add the route in `src/app/app.routes.ts` before the old catch-all routes, with `canMatch: [requireVisionFeatureFlag(FLAG)]` and `loadChildren` pointing at `vision.routes.ts` (or a child route inside `VISION_ROUTES` if it shares the shell).
- Locally, turn the flag on with a row in devenv's `feature_flag` table (`globally_enabled = true`).

## 3. Build the domain

```
src/app/vision/domain/<domain>/
  data-access/   <thing>.ts (response types), <domain>.facade.ts (+ spec)
  feature/       <domain>-page/ (smart page, provides the facade)
  ui/            one folder per presentational component (+ spec + stories)
```

- The facade is `@Injectable()` (not root) and is provided by the page. It uses `httpResource` with `StelaApiUrlService.buildStelaApiUrl(...)` and exposes `WidgetLoadState` signals.
- Shared shapes or helpers that two domains need go to `vision/core/` or `vision/ui/`, not into another domain.

## 4. Reach the old app only through the legacy door

- Need the session, the token, a flag or an environment value? Add a method to a service in `vision/core/legacy/`.
- Need to link to an old screen? Add its URL to `core/legacy/legacy-app-urls.ts` and turn it into a `UrlTree` with `Router.parseUrl`.
- Run `npm run lint:eslint`. If the fence complains, the import belongs in `core/legacy/`.

## 5. Hand off from the old app

- The only old-app change should be the way in, such as a link that reads `vision-entry-points.ts` and checks the flag with `FeatureFlagService.isEnabled`. Give it a spec.
- Leave any other cleanup of the old screen as a follow-up ticket.

## 6. Test it

- Unit specs for the facade, the mapping functions and every component. See the testing notes in the principles.
- Stories for every `ui/` component: ready, empty, loading, error.
- Playwright tests for what the user sees, including that leaving to an old screen doesn't reload the page (`e2e/support/same-document.ts`). Use the `write-an-e2e-test` skill.

## 7. Write down what got in the way

Add anything confusing or blocking to `docs/vision-2030-pilot-notes.md`, then run the definition of done.
