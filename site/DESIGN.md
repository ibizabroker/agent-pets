---
name: agent-pets
description: A sunny cream page with a real dark terminal window on it, where the pets live and lounge.
colors:
  oat-cream: '#f6eee1'
  oat-cream-raised: '#fffaf3'
  dark-roast: '#2b1d14'
  dark-roast-soft: '#6a5444'
  oat-line: '#e3d4bf'
  ember: '#d65a1f'
  ember-ink: '#a8461a'
  tag-linen: '#fffaf3'
  tag-linen-ink: '#2b1d14'
  tag-linen-hover: '#fff1e1'
  terminal-roast: '#1d1814'
  terminal-bar: '#2a221d'
  terminal-text: '#ece2d6'
  terminal-dim: '#a29383'
  terminal-line: '#3d332c'
  terminal-ember: '#f2894c'
  terminal-tab-hover: '#31281f'
  light-close: '#e9685c'
  light-minimize: '#e9b448'
  light-zoom: '#5fb860'
  night-ground: '#1a1411'
  night-ground-raised: '#241c17'
  night-ink: '#f4e9dc'
  night-ink-soft: '#bba693'
  night-line: '#3a2e26'
  night-ember: '#f28c4f'
  night-ember-ink: '#f6a06b'
  night-tag: '#2a201a'
  night-tag-ink: '#f4e9dc'
  night-tag-hover: '#35281f'
  night-terminal-roast: '#15110e'
  night-terminal-bar: '#221b17'
  night-terminal-tab-hover: '#2a221d'
typography:
  display:
    fontFamily: 'Fredoka, Figtree, ui-rounded, system-ui, sans-serif'
    fontSize: 'clamp(2.75rem, 1.4rem + 4.6vw, 5.25rem)'
    fontWeight: 600
    lineHeight: 0.98
    letterSpacing: '-0.02em'
  title:
    fontFamily: 'Fredoka, Figtree, ui-rounded, system-ui, sans-serif'
    fontSize: 'clamp(1.6rem, 1.3rem + 1.2vw, 2.25rem)'
    fontWeight: 600
    lineHeight: 1.05
    letterSpacing: '-0.01em'
  lead:
    fontFamily: 'Figtree, system-ui, -apple-system, Segoe UI, sans-serif'
    fontSize: 'clamp(1.05rem, 1rem + 0.3vw, 1.25rem)'
    lineHeight: 1.55
  body:
    fontFamily: 'Figtree, system-ui, -apple-system, Segoe UI, sans-serif'
    fontSize: '1rem'
    lineHeight: 1.55
  label:
    fontFamily: 'Figtree, system-ui, -apple-system, Segoe UI, sans-serif'
    fontSize: '0.875rem'
    lineHeight: 1.55
  terminal:
    fontFamily: 'JetBrains Mono, ui-monospace, SF Mono, Menlo, monospace'
    fontSize: '14px'
    lineHeight: '21px'
rounded:
  sm: '8px'
  md: '14px'
  lg: '22px'
  window: '14px'
  pill: '999px'
spacing:
  '1': '4px'
  '2': '8px'
  '3': '12px'
  '4': '16px'
  '5': '24px'
  '6': '32px'
  '7': '48px'
  '8': '72px'
  '9': '112px'
  window-max: '960px'
components:
  terminal:
    backgroundColor: '{colors.terminal-roast}'
    textColor: '{colors.terminal-text}'
    typography: '{typography.terminal}'
    rounded: '{rounded.window}'
    width: '960px max'
  terminal-titlebar:
    backgroundColor: '{colors.terminal-bar}'
    textColor: '{colors.terminal-dim}'
    typography: '{typography.label}'
    height: '44px'
    padding: '0 12px 0 16px'
  harness-tab:
    backgroundColor: 'transparent'
    textColor: '{colors.terminal-dim}'
    rounded: '9px 9px 0 0'
    height: '36px'
    padding: '0 24px'
  harness-tab-selected:
    backgroundColor: '{colors.terminal-roast}'
    textColor: '{colors.terminal-text}'
  inline-command:
    backgroundColor: '{colors.oat-cream-raised}'
    textColor: '{colors.dark-roast}'
    rounded: '{rounded.sm}'
    padding: '0.05em 0.35em'
  fabric-tag:
    backgroundColor: '{colors.tag-linen}'
    textColor: '{colors.tag-linen-ink}'
    rounded: '{rounded.pill}'
    padding: '4px 16px'
    height: '36px'
  fabric-tag-hover:
    backgroundColor: '{colors.tag-linen-hover}'
  library-search:
    backgroundColor: '{colors.oat-cream-raised}'
    textColor: '{colors.dark-roast}'
    rounded: '{rounded.md}'
    height: '56px'
    padding: '0 56px 0 52px'
  kind-chip:
    backgroundColor: 'transparent'
    textColor: '{colors.dark-roast-soft}'
    rounded: '{rounded.pill}'
    height: '36px'
    padding: '0 14px'
  kind-chip-selected:
    backgroundColor: '{colors.dark-roast}'
    textColor: '{colors.oat-cream}'
  adopt-button:
    backgroundColor: '{colors.dark-roast}'
    textColor: '{colors.oat-cream}'
    rounded: '{rounded.pill}'
    height: '40px min'
    padding: '0 16px'
  library-toast:
    backgroundColor: '{colors.terminal-roast}'
    textColor: '{colors.terminal-text}'
    rounded: '{rounded.md}'
    padding: '12px 16px'
---

# Design System: agent-pets

## Overview

**Creative North Star: "The Sunny Windowsill"**

The page is a warm, sunlit room and the terminal is a real window in it. An oat-cream ground holds one dark terminal window with a native edge, tabs and shadow, and the pets live inside it. A few of them also lounge outside: a cat asleep on the word "Pets" in the headline, and a crab pottering along the top edge of the window, waiting to be let in. Everything else stays quiet: dark-roast ink, generous air, a few short sections on one 960px column.

A second page, the library at `/agent-pets/library/`, is where visitors find more pets to adopt. It has no terminal window. It is a search-first catalog on the same cream ground, with each pet in a card whose dark well is the terminal's ground.

The mood is warm, cozy and a little playful, never marketing. Warmth comes from the cream ground, the rounded display face, the ember accent and the pets themselves, not from gradients, fields of color or ornament. The terminal stays believable: dark in both color schemes, monospace, a tab bar like Ghostty or macOS Terminal. The page follows the system scheme, warm light or warm dark, with no manual toggle.

**Key Characteristics:**

- Oat-cream (or night ground) and ink, with ember as the one accent: one word in each page's headline, links, caret, focus.
- A dark, warm terminal window in both schemes, at most 960px wide, casting a soft natural shadow.
- One tab per harness in the window's title bar.
- Fredoka headings, Figtree reading text, JetBrains Mono only for terminals, commands and the library's `/` key hint.
- Shipped pet art at its shipped size, always animating, inside the terminal and on the page.

## Colors

A roasted-coffee-and-oats palette with one ember accent; every neutral leans warm.

### Primary

- **Ember** (ember; night-ember): the first word of the home headline ("Pets") and the last word of the library's ("pet."), caret, text selection and focus ring on the page. **Ember Ink** (ember-ink; night-ember-ink) is the link color, darker for reading on cream.

### Secondary

- **Tag Linen** (tag-linen / tag-linen-ink / tag-linen-hover; night-tag family): fabric-tag chips under the terminal, a shade lifted off the ground.
- **Window lights** (light-close, light-minimize, light-zoom): the title bar's three dots, shown only while the terminal has focus, the way a macOS window lights up when it becomes the key window. Unfocused, they are terminal line.

### Neutral

- **Oat Cream** (oat-cream; night-ground): the page ground. **Oat Cream Raised** (oat-cream-raised; night-ground-raised): inline command wells, cards, the Install panel.
- **Dark Roast** (dark-roast; night-ink): headings and body. **Dark Roast Soft** (dark-roast-soft; night-ink-soft): the lead, section leads, footer, blocks note.
- **Oat Line** (oat-line; night-line): hairlines, the footer rule, inline code borders, scrollbar.
- **Terminal Roast** (terminal-roast; night-terminal-roast), **Terminal Bar**, **Terminal Text**, **Terminal Dim**, **Terminal Line**, **Terminal Ember**, **Terminal Tab Hover**: the terminal's own world. Every harness screen, every pet card well and the library's Adopt toast sit on terminal roast, and the selected tab is terminal roast too, so it joins the screen. Harnesses share Terminal Text, Terminal Dim and Terminal Bar as their neutrals and keep only their own accents.

### Named Rules

**The One Accent Rule.** Ember is an accent, not a field: a word, a link, a caret, a ring. No orange panels, cushions or backgrounds.

**The Always-Dark Terminal Rule.** The terminal is near-black warm brown in light and dark schemes alike; only its ground deepens slightly at night (#1d1814 by day, #15110e at night). It stays dark because the shipped pets and the harness accents (Kilo's yellow, omp's cyan and green) were drawn for dark terminals and lose contrast on cream.

**The One Ground Rule.** Every harness draws on the same terminal roast; a harness brings its accent, never its own background or text colours.

## Typography

**Display Font:** Fredoka (with Figtree, ui-rounded)
**Body Font:** Figtree (with system-ui)
**Mono Font:** JetBrains Mono (with ui-monospace, SF Mono, Menlo)

**Character:** A round, friendly display face over a clean, warm sans; the mono belongs to the terminal, commands and the library's `/` key hint. All three are self-hosted.

### Hierarchy

- **Display** (600, clamp 2.75rem to 5.25rem, 0.98, -0.02em): the two-line hero headline, where "Pets" is set in ember, and the library's "Adopt a pet.", where "pet." is.
- **Title** (600, clamp 1.6rem to 2.25rem, 1.05): section headings (Install, Meet the pets).
- **Lead** (400, clamp 1.05rem to 1.25rem, 1.55): the sentence beside the headline, in soft ink.
- **Body** (400, 1rem, 1.55): reading text, max 68ch, pretty wrapping.
- **Label** (400, 0.875rem): title bar, blocks note, footer. Harness tabs use 0.8125rem.
- **Terminal** (14px on a 21px row, 10px column): everything inside the terminal screen. The row and column are a cell grid, not a type suggestion.

### Named Rules

**The Mono Means Terminal Rule.** JetBrains Mono appears only inside the terminal and in commands (`/pet ...`, install lines, the library's copy-failed field), plus the `/` key hint in the library's search box. Never for labels, numbers or decoration.

## Layout

One centered 960px column (`--window-max`) inside a 16px gutter (or the safe-area inset, whichever is larger). The width comes from the harness screens: about 92 terminal columns at 10px, enough for every harness wordmark and footer. The hero, the terminal, Install, Meet the pets and the footer all share that column.

The hero fills at least one small-viewport height. At the top, the headline takes the left of the column and the lead plus a "Get them for your agent" link to Install sit on the right, aligned to the headline's last line; 72px of air above leaves room for the sleeping cat. 48px below leaves room for the crab on the window's top edge. The terminal takes the rest; its screen is at least clamp(18rem, 48svh, 34rem) tall. Sections below sit 112px apart (72px on phones) and stay short. Spacing runs on a 4px-based scale (4, 8, 12, 16, 24, 32, 48, 72, 112).

At 760px and below, the hero copy stacks (headline, lead, link). At 640px and below, the title bar takes two rows: the dots and the Pictures/Blocks toggle on top, the tab bar full width beneath.

### Library page

The library uses the same 960px column and gutter. A slim top row holds the "agent-pets" wordmark (Fredoka 600, 1.375rem, ink, linking home) on the left and a "Get agent-pets" link to the home page's Install on the right. 48px below it, the intro holds the "Adopt a pet." heading and a three-sentence lead, at most 36rem wide. Then come the search box, the kind chips, the results bar and the grid, 24px apart, and a soft-ink line under the grid that names the four starter pets and links to them on the home page. The home page's footer closes the page.

The grid has 4 columns, 3 at 960px and below, 2 at 720px and below, and 1 at 340px and below. At 640px and below, the chips become one sideways-scrolling row, the results bar stacks the count over Clear filters, and the spotlight stacks its note above its card.

## Elevation & Depth

Flat page, one lifted object. The ground and sections are flat; the terminal window casts the only large shadow (the library's Adopt toast borrows it as a small piece of terminal), layered like a native window: a 1px edge ring, a tight contact shadow and two long soft drops in warm brown. Dark mode swaps the brown for black at higher opacity and the edge ring for a faint light one, so the window's edge still reads on the night ground. A 1px inner highlight runs along the window's top edge.

### Shadow Vocabulary

- **Window** (`--shadow-window`: `0 0 0 1px rgb(43 29 20 / 0.16), 0 1px 2px rgb(74 30 6 / 0.1), 0 22px 44px -18px rgb(74 30 6 / 0.38), 0 50px 90px -40px rgb(74 30 6 / 0.3)`): the terminal window, and the library's Adopt toast, a small piece of terminal floating over the page. Nothing else.
- **Tag** (`0 1px 3px rgb(74 30 6 / 0.25)`): a blurred lift under fabric-tag chips.

### Named Rules

**The Resting Rule.** Shadows are soft and blurred, warm-tinted, and fall downward. No hard offset shadows.

## Shapes

Soft but not bubbly: 14px on the terminal window (a native window radius), the library's search box and its toast, 9px on the top corners of a tab, 22px on cards, notices and the Install panel, 8px small (inline code, focus ring), and full pills for tags, toggles, kind chips, the sort menu, and the Adopt and Show more buttons. Title-bar dots are 12px circles.

## Components

### Terminal window

Believable and dark. Terminal roast, 14px corners, the window shadow, max 960px wide. A 44px title bar in terminal bar holds three dots, the harness tabs and the Pictures/Blocks toggle in Figtree label type; a 1px terminal-line rule runs along its bottom. The dots light up red, yellow and green while focus is inside the terminal. The screen uses the 14px/21px mono grid. Selection and focus use terminal ember.

### Harness tabs

One tab per harness (Claude Code, OpenCode, Pi, omp, Kilo), in the title bar like Ghostty's or macOS Terminal's tabs. Tabs share the bar's width equally (up to 168px each), 36px tall, sitting on the bar's bottom rule. The selected tab is terminal roast with a 1px terminal-line border on the top and sides and no bottom edge, so it joins the screen below; the others are transparent in terminal dim, separated by 1px terminal-line hairlines, and fill with terminal tab hover on hover. On phones the tabs size to their labels with 10px padding; all five fit at 390px, and the bar scrolls sideways when narrower.

The tabs follow the ARIA tabs pattern: a `tablist` named "Harness", each tab a `tab` controlling the screen (`role="tabpanel"`, labelled by the selected tab). Only the selected tab is in the tab order; Left and Right arrows (wrapping), Home and End move and select. Selecting a tab calls `site.update({ harness })`, and the tabs follow `state` events, so Install's tabs move them too.

### Pets on the page

The shipped pictures at their shipped size (100 by 84 PNG drawn at 50 by 42 CSS px), never redrawn or resized, always animating at the manifest's frame rates. A cat sleeps on top of the headline's "Pets". A crab walks along the window's top edge at 26px a second, stops to sit for two to five seconds, and walks off again, facing where it goes. It is a button: hovering or focusing it makes it sit still, and clicking types `/pet add crab` into the prompt, where the real runtime adds the crab as the third pet, because the demo starts with two. Under reduced motion the crab stays sitting in one place; both pets keep animating.

### Fabric-tag chips

Pill-shaped tags in tag linen under the terminal, one per `/pet` verb (add, ball, adopt, unadopt, rename, remove, list, hide, show, help), in a wrapping row 8px apart. Each is JetBrains Mono at the label size on a 28px line with 4px by 16px padding (36px tall), tag-linen ink, and the tag shadow. Hover swaps to tag-hover; press nudges it down 1px. The label is the bare verb; the accessible name is "Type /pet <verb>". Clicking one types the command into the prompt (with a trailing space when it takes an argument), focuses the prompt and never runs it. Chips are commands, so the mono is within the Mono Means Terminal Rule.

### Harness chromes

Each harness gets its own real screen inside the terminal, built from one spec per harness in `src/harness/specs.ts`, drawn on the shared terminal roast with the shared terminal neutrals plus that tool's own accents (`--term-cc-mascot`, `--term-oc-accent`, `--term-pi-rule`, `--term-omp-*`, `--term-kilo-accent`). The logos are the tools' own glyph rows, copied from their shipped bundles into `src/harness/logos.ts` and drawn as SVG from a 2 by 6 sub-cell grid, so half blocks, quadrants and sextants render exactly and scale down on phones. Every screen is generic: the model is "Model x.x" (Pi's footer writes it as `model-x.x • medium`), the folder is `agent-pets`, and there are no key hints, tips or shortcut lines. Claude Code shows its mascot beside its name, the model and the path, and its `❯` prompt between rules. OpenCode and Kilo show their block wordmarks over a centred home prompt with a left bar and a mode · model line. Pi shows only its pixel logo, then a teal-ruled prompt and its footer. omp shows its gradient π lockup and its powerline status bar. No screen shows a version number, a user's status line or plan. The strip is always the last rows: right under the prompt (Claude Code), under the footer (Pi), under the status bar (omp), at the bottom of the screen (OpenCode, Kilo). Inline harnesses (Claude Code, Pi, omp) print their header into the scrollback, so it scrolls away with the chat; full-screen harnesses (OpenCode, Kilo) keep a home screen until the first chat message.

The prompt has no marker of its own: it sits in the chrome's prompt row after the chrome's lead, and takes the chrome's placeholder (Try "/pet ball" where the harness has none). Toasts sit in the top-right corner of the screen in terminal bar; the `/pet` dialog is centred, sizes to its widest line (at least 60ch, never wider than the screen), and dims the screen behind it. Replies keep their line breaks (`pre-wrap`) in every chrome. A one-line reply (a toast, a joke) wraps flush with its first line; a multi-line reply (`/pet help`, `/pet list`) hangs its wrapped rows by 2ch so each row stays readable.

The completion menu and usage hint never take layout space: they float over the screen in terminal bar with a 1px terminal-line border, as wide as the prompt box, on whichever side of it has more room inside the screen (above when it fits), capped to that room and scrolling past it. Typing `/pet ` therefore never moves the strip; on a phone in omp, where the prompt sits high, the menu opens downward over the strip until it closes.

### Pet strip and block cells

Pets sit on the 10 by 21 px cell grid: a picture is the shipped 100 by 84 PNG drawn at 50 by 42 CSS px (5 by 2 cells). Block pets are drawn on the same cells, with block elements (`█ ▀ ▄ ▌ ▐`, quadrants and eighths) painted as rectangles snapped to whole pixels, never font glyphs, so rows tile without seams. The gallery uses the same painter (`paintCell` in `src/terminal/blocks.ts`), so a card's picture and blocks are the same size as on the strip. Other characters in the block art (eyes and mouths such as `ʘ ᴗ ‿ ˘`) and the pet emoji in `/pet list` fall back to the system's mono and emoji fonts; the self-hosted JetBrains Mono subsets do not carry them.

### Pet cards

One card per kind in an auto-fit grid (min 10rem): oat-cream-raised with a 1px oat-line border and 22px corners. Inside, a terminal-roast well (14px corners) shows the picture and the blocks side by side with "picture" and "blocks" captions in terminal dim, then the kind name in Fredoka, the pose word in soft ink and the `/pet add <kind>` command. The whole card is one button that types the command. The well and its figures (`.pet-stage` in `src/shared/pet-well.css`) are shared with the library card, and both cards cycle walking, sitting, sleeping and playing for 3.2 seconds each.

### Library search

The search box sticks to the top of the viewport, on the page ground with 12px above and below it. A 1px oat-line hairline shows under it only while it is stuck, fading in over 160ms. The field is 56px tall (52px on phones), oat-cream-raised with a 1px oat-line border that turns soft ink on hover and focus, 14px corners, and 1.125rem text (1rem on phones). A magnifier sits on the left. On the right, a `/` key hint shows while the field is empty and a clear button while it has text; phones never show the hint. The placeholder is "Search by name or kind". A search matches the start of any word in a pet's name or kind, ignores case and accents, and knows a few kind nicknames such as kitty, puppy and bunny.

### Kind chips

One outline pill per kind, with its count after the name: 36px tall (40px on phones), a 1px oat-line border, soft ink at 0.9375rem and weight 500, and the count in 0.8125rem tabular figures. A pressed chip fills with dark roast and oat-cream text, like a selected Install tab. Chips run from the kind with the most pets to the fewest, then by name. Counts follow the search text, and a chip with no match is dimmed and disabled unless it is pressed. Pressing several kinds shows the pets of any of them. Above 640px the row wraps and shows the first 8 kinds plus any pressed ones, then a dashed "N more kinds" chip that shows the rest and becomes "Fewer kinds". At 640px and below, every chip sits in one row that scrolls sideways from edge to edge, with no scrollbar and no more chip. When the page loads or the visitor goes back or forward, the row scrolls the first pressed chip into view.

### Results bar

The count is the bar's heading (Fredoka, 1.5rem; 1.25rem on phones): "500 pets" when nothing is filtered, "37 of 500 pets" when something is. A Clear filters text button follows it while a search or a kind is active, and empties both. The sort menu sits on the right, a 40px pill-shaped native select with a chevron: Newest first (the default and the library's own order), Name A to Z, and Grouped by kind.

### Library cards

The library card has the home card's shell: oat-cream-raised, a 1px oat-line border, 22px corners, and 12px padding with 16px at the bottom (8px and 12px at 720px and below). The shared well shows the picture and the blocks side by side with their captions. Under the well sit the pet's name (Fredoka 600, 1.375rem, cut with an ellipsis when long) and, under the name, the pose word in soft ink. The last row has the kind in soft ink on the left and Adopt on the right. At 720px and below, Adopt goes full width under the kind and grows to 44px. The name links to the pet's `?pet=` address, and a plain click opens the spotlight in place.

Adopt is a dark-roast pill with oat-cream text, at least 40px tall and weight 600. It turns soft ink on hover and nudges down 1px when pressed. Its accessible name is "Adopt <name> the <kind>". Pressing it copies `/pet adopt <id>`. The button reads "Copied" for 2.4 seconds, and a toast says "Copied. Paste it into your agent." for 4 seconds. The toast is a small piece of terminal: terminal roast, a 1px terminal-line border, 14px corners and the window shadow, centred 24px above the bottom of the viewport and at most 28rem wide. It fades in and rises 8px over 160ms. If the browser blocks the copy, the toast says "Your browser blocked the copy. Copy this command and paste it into your agent." over a read-only mono field that holds the command, focused and selected, and a Dismiss pill. That toast stays until Dismiss or Esc, and focus then goes back to the Adopt button. Outside the copied command, a pet's id shows only in the address bar and that field.

### Grid paging and lazy art

A flat list shows its first 24 pets. Under them sit "Showing 24 of N" in soft ink and a "Show 48 more" pill (oat-cream-raised, a 1px dark-roast border, 44px tall). The pill adds the next 48, or the rest when fewer remain, and moves focus to the first new card's Adopt. The row is hidden when the list fits in the first 24, and the pill is hidden once every pet shows.

Each card starts with its still `thumb.png`. Once a card has stayed within 120px of the viewport for 200 ms, it joins a queue that fetches its `sheet.png` and `blocks.json`, with at most 4 cards loading at once. A card that leaves before its turn drops out of the queue, and each new view of the grid cancels the loads in flight. Until its blocks arrive, a card's blocks side and pose word stay empty at their full size. One requestAnimationFrame clock drives every card. It draws only the cards on screen and stops when none are on screen or the tab is hidden, and since every card reads the same clock, the pets on screen change pose together.

### Library states

While the pet list loads, placeholders hold the real layout so nothing moves when the pets arrive: a search-box outline, seven chip outlines, a bar, and eight skeleton cards with real wells and oat-line bars where the name and kind go. If the list fails to load, the controls go away and a notice says "The library didn’t load." and "Check your connection and try again. The starter pets work without it." with a Try again button. A query with no results shows "No pets match “<search>”." (or "No pets match those filters." without a search) and "Try a shorter name or a different kind.", with Clear filters and, when a known word is within two edits of the search, "Search for “<word>” instead". Both notices are centred in a 1px dashed oat-line box with 22px corners and 48px of padding above and below.

A `?pet=<id>` address opens on one pet. A section above the results holds that pet's card, up to 17rem wide, beside a note: "Meet <name>." in Fredoka at 1.5rem, "This link opens on one pet. Tap Adopt to take it home." in soft ink, and a "Back to the library" text button. A 1px oat-line rule, with 32px of space on each side, separates it from the grid, which leaves that pet out so it shows only once; in the grouped view, that pet's kind heading and "See all N" count the others. At 640px and below, the note sits above the card. Back to the library, or typing a search, closes the spotlight.

Grouped by kind splits the results into one section per kind when they hold more than one kind, the biggest kind first and then by name. Each section has the kind as a Fredoka heading at 1.375rem with its total in small soft ink, the kind's 4 newest pets, and, when the kind has more than 4, a "See all N" text button that filters to that kind. With one kind the results stay a flat grid. The bar's count still counts every matching pet.

### Library keyboard and screen readers

`/` focuses the search from anywhere outside a text field, without Ctrl, Cmd or Alt; the field carries `aria-keyshortcuts="/"`. Esc in a search with text clears it. Every search, kind, sort and spotlight change writes the address (`q`, `kind`, `sort`, `pet`, defaults left out), so Back and Forward step through them. Typing replaces the current history entry instead of adding one, except when the typing closes a spotlight.

A hidden status reads "Fetching the pets" while the list loads, and the failure's title and text if it fails. The bar's count is a hidden status too: it is read at load, then again only once a new count has held for 500 ms, so typing does not read out every keystroke. The chips are a group named "Kind" with `aria-pressed`, and the more chip carries `aria-expanded`. When a new render removes the focused chip, focus moves to the more chip, or to the search box if there is none. Group totals read as ", 12 pets" after the kind name. The well and the pose word are hidden from screen readers, and the toast is a status. Focus follows each action: opening a spotlight focuses its "Meet" heading; Back to the library and See all focus the first card's name; Clear filters and the search suggestion focus the search box; Try again focuses the search box once the list loads, or the Try again button if it fails again.

### Install tabs

Pill tabs (44px tall) with a 1px oat-line border and soft ink; the selected tab fills with dark roast and oat-cream text. The panel below is oat-cream-raised with a 1px border and 22px corners, max 68ch.

### Inline command

`/pet` in prose: mono at 0.92em on oat-cream-raised, 1px oat-line border, 8px corners.

### Links

Ember ink, 1.5px underline offset 0.2em, thickening to 2.5px on hover. The library's text buttons (Clear filters, See all, Back to the library, Try again, the search suggestion) look the same at weight 600.

## Do's and Don'ts

### Do:

- **Do** ship pet art as-is from `harnesses/claude-code/art`: 2x frames, one 100x84px picture per 5x2-cell box. Never redraw, rescale or recolor a pet.
- **Do** keep the terminal a dark, believable window in both color schemes: real tabs, a native edge, a soft shadow.
- **Do** honour reduced motion for page decoration (the crab's walk, scroll and entrance effects, the library toast's rise and Adopt's press), and keep the pets animating always; they are the product.
- **Do** use the 2px focus ring offset 3px, recolored per surface: ember on the page, terminal ember in the terminal (inset 4px on tabs).
- **Do** name the harnesses as their users know them: Claude Code, OpenCode, Pi, omp, Kilo.

### Don't:

- **Don't** invent numbers: no user counts, stars, install counts or testimonials.
- **Don't** add a hero-plus-screenshot or a feature grid; the live terminal is the hero.
- **Don't** put a colored field, cushion or frame around the terminal; it sits on the page like a window.
- **Don't** use JetBrains Mono outside terminals, commands and the library's `/` key hint.
- **Don't** add hard offset shadows, kickers or eyebrow labels above headings.
