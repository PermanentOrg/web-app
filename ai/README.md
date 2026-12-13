# AI guidance

Guidance for people and AI tools working on the Vision 2030 code in this repo (`src/app/vision/`). Everything here is tool-agnostic plain Markdown.

| File                                                                       | What it's for                                                                    |
| -------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| [`principles.md`](principles.md)                                           | The rules: where vision code lives, how it talks to the old app, how it's tested |
| [`skills/build-a-vision-piece/`](skills/build-a-vision-piece/SKILL.md)     | Step by step: move one more screen ("piece") into `src/app/vision/`              |
| [`skills/add-a-dashboard-widget/`](skills/add-a-dashboard-widget/SKILL.md) | Step by step: add a widget to the new dashboard                                  |
| [`skills/write-an-e2e-test/`](skills/write-an-e2e-test/SKILL.md)           | Step by step: add a Playwright test in `e2e/`                                    |

Each skill folder holds a `SKILL.md` with a short front matter (`name`, `description`), so tools that understand skills can load it as one. Tools that don't can read it like any other page.

The old app (everything outside `src/app/vision/`) keeps its own conventions. These rules apply to vision code and to the few places the old app hands over to it.
