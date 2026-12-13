---
name: add-a-dashboard-widget
description: Add a new widget (card) to the Vision 2030 dashboard in src/app/vision/domain/dashboard. Use when asked to add a card, tile or widget to "My Dashboard" or the new dashboard.
---

# Add a dashboard widget

Read [`ai/principles.md`](../../principles.md) first. The archive list and checklist widgets are the worked examples.

1. **Types.** Add the stela response type to `domain/dashboard/data-access/<thing>.ts`. Match stela's shape exactly; check it against stela's controller or a real response, not memory.
2. **Facade.** In `dashboard.facade.ts`, add an `httpResource` for the endpoint and a public `<thing>LoadState = computed(() => toWidgetLoadState(resource, mapFn))`, plus `reload<Thing>()`. Put any reshaping in a pure, exported mapping function.
3. **Widget.** Create `domain/dashboard/ui/<thing>-widget/` with a standalone OnPush component, selector `pr-vision-<thing>-widget`:
   - one `input.required<WidgetLoadState<...>>()` and a `retryRequested` output;
   - wrap the content in `<pr-vision-widget-card>`, which renders loading, error and retry for you;
   - render an empty state when the list is empty.
4. **Page.** Add the widget to `dashboard-page.component.html`, binding the facade's load state and reload method. The grid fits as many columns as the screen allows, so no layout change should be needed.
5. **Tests.**
   - Facade spec: request URL and params, mapping, error and reload.
   - Widget spec with `MockBuilder(...).keep(WidgetCardComponent)`: ready, empty, loading, error, and every output.
   - Stories: ready, empty, loading, error, using `visionThemeDecorator`.
   - Playwright: extend `e2e/tests/dashboard.spec.ts` to compare the widget with the stela response captured in the same run (add a capture helper to `e2e/support/stela-responses.ts`).
6. Run the definition of done.
