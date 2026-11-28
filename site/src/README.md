# Site source

The page is static HTML in `site/index.html`. `main.ts` creates one `Site` and hands each module its regions. Each module owns its own folder and its own CSS, so three people can build at once without editing the same file.

## Shared contracts

These files are frozen for the parallel work. Change them only in a separate PR.

- `shared/site.ts` holds the shared state and the one action. `site.state()` returns `{ harness, drawMode }`. `site.update(patch)` changes state and tells subscribers with a `state` event (no event when nothing changed). `site.typeCommand(command)` sends a `type-command` event. It puts text into the prompt and never runs it. `site.subscribe(listener)` returns an unsubscribe function. `HARNESS_IDS`, `HARNESS_NAMES` and `DRAW_MODES` list the allowed values.
- `shared/regions.ts` finds the `data-region` elements in `index.html`. A test fails when a region is missing or duplicated.
- `shared/art.ts` gives URLs for the shipped art in `harnesses/claude-code/art`. Use `ART` (the manifest), `frameUrl(kind, pose, facing, index)` and `ballUrl()`. The PNGs ship byte for byte. Never redraw or resize them.
- `harness/chrome.ts` types sit between the terminal and the harness chromes. `chromeFor(harness).mount(screen)` lays out one harness inside the screen and returns `{ transcript, prompt, strip }`. `renderEntry(entry)` returns one transcript line in that harness's style, for a typed command or a core `Reply`.
- `styles/tokens.css` holds the colours, type, spacing and radii. Use the custom properties and add no new colours. The terminal is dark in both schemes: use `--term-*`. One strip cell is `--term-col` by `--term-row` (10 by 21 CSS px). The shipped frames are 100 by 84 px for a 5 by 2 cell box, so they are 2x art.

## Who owns what

**Terminal demo** owns `terminal/`. `mountTerminal` fills `screen`, `draw-mode-toggle`, `chips` and `blocks-note`. It runs `createPetRuntime` from `@agent-pets/core` (never `@agent-pets/core/node`) and keeps the roster in memory. On every harness change it calls `chromeFor(harness).mount(screen)`, then moves its own prompt and strip elements into the returned regions, so the roster and transcript survive the switch. It sets `drawMode` with `site.update`. On `type-command` it fills the prompt, focuses it and scrolls the terminal into view. Chips call `site.typeCommand`.

**Harness chromes** own `harness/`. Replace the plain chrome in `chrome.ts` with one chrome per harness, keeping the exported types. Each chrome places the strip where that harness really puts it. `mountHarnessSwitcher` fills `harness-switcher` with one tab per harness (the `screen` is its tab panel) and calls `site.update({ harness })`. It also follows `state` events, because Install changes the harness too.

**Install, gallery and footer** own `install/`, `gallery/` and the `footer` element in `index.html`. Install tabs read and set `harness` through `site`. Gallery cards call `site.typeCommand('/pet spawn <kind>')`. Verify each harness's real link and install command before using it. None are in the shared files yet.

Each module imports its own stylesheet, for example `import './terminal.css'` in `terminal/index.ts`. Do not edit `styles/page.css` or the other modules' folders. Page decoration honours `prefers-reduced-motion`. Pets always animate.
