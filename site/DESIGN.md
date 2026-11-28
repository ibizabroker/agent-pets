---
name: agent-pets
description: A warm pet bed of a page around a real dark terminal where the pets live.
colors:
  oat-cream: '#f6eee1'
  oat-cream-raised: '#fffaf3'
  dark-roast: '#2b1d14'
  dark-roast-soft: '#6a5444'
  oat-line: '#e3d4bf'
  ember: '#d65a1f'
  ember-ink: '#a8461a'
  cushion-orange: '#ec7a3c'
  cushion-seam: '#b9551f'
  cushion-ink: '#2b1607'
  cushion-ink-soft: '#4a2610'
  tag-linen: '#fff3e6'
  tag-linen-ink: '#2b1607'
  tag-linen-hover: '#ffe4c9'
  terminal-roast: '#1d1814'
  terminal-bar: '#2a221d'
  terminal-text: '#ece2d6'
  terminal-dim: '#a29383'
  terminal-line: '#3d332c'
  terminal-ember: '#f2894c'
  night-ground: '#1a1411'
  night-ground-raised: '#241c17'
  night-ink: '#f4e9dc'
  night-ink-soft: '#bba693'
  night-line: '#3a2e26'
  night-ember: '#f28c4f'
  night-ember-ink: '#f6a06b'
  night-cushion: '#b4501d'
  night-cushion-seam: '#e07a42'
  night-cushion-ink: '#fff1e3'
  night-cushion-ink-soft: '#fff4ea'
  night-tag: '#3b2519'
  night-tag-ink: '#fff1e3'
  night-tag-hover: '#4d3022'
  night-terminal-roast: '#15110e'
  night-terminal-bar: '#221b17'
typography:
  display:
    fontFamily: 'Fredoka, Figtree, ui-rounded, system-ui, sans-serif'
    fontSize: 'clamp(2.4rem, 1.6rem + 3.4vw, 4.25rem)'
    fontWeight: 600
    lineHeight: 1.05
    letterSpacing: '-0.01em'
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
  cushion: '36px'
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
  page-max: '1376px'
components:
  cushion:
    backgroundColor: '{colors.cushion-orange}'
    textColor: '{colors.cushion-ink}'
    rounded: '{rounded.cushion}'
    padding: 'clamp(16px, 3vw, 48px)'
  terminal:
    backgroundColor: '{colors.terminal-roast}'
    textColor: '{colors.terminal-text}'
    typography: '{typography.terminal}'
    rounded: '{rounded.lg}'
  terminal-titlebar:
    backgroundColor: '{colors.terminal-bar}'
    textColor: '{colors.terminal-dim}'
    typography: '{typography.label}'
    height: '44px'
    padding: '8px 16px'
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
---

# Design System: agent-pets

## Overview

**Creative North Star: "The Pet Bed"**

The page is a pet bed and the terminal is the pet. An oat-cream ground holds one stitched orange cushion, and a warm near-black terminal rests on it. Everything outside the cushion stays quiet: dark-roast ink, generous air, a few short sections. The cushion is the one committed field of color; the terminal is the stage; the pets are the stars.

The mood is warm, cozy and a little playful, never marketing. Softness comes from big radii, a rounded display face and a dashed seam stitched inside the cushion, not from gradients or ornament. The terminal stays believable: dark in both color schemes, monospace, a real title bar. The page follows the system scheme, warm light or warm dark, with no manual toggle.

**Key Characteristics:**

- One cushion-orange field per page, under the stage; the rest is oat-cream (or night ground) and ink.
- A dark, warm terminal in both schemes.
- Fredoka headings, Figtree reading text, JetBrains Mono only for terminals and commands.
- Big soft corners, a dashed stitch seam, pill-shaped fabric tags.
- Shipped pet art at its shipped size, always animating.

## Colors

A roasted-coffee-and-oats palette with one hot orange cushion; every neutral leans warm.

### Primary

- **Cushion Orange** (cushion-orange; night-cushion in dark): the stage field the terminal rests on. Used once per page, edge to edge inside the gutter.
- **Cushion Seam** (cushion-seam; night-cushion-seam): the dashed 2px stitch inset 10px inside the cushion (6px on phones).
- **Ember** (ember; night-ember): caret, text selection and focus ring on the page. **Ember Ink** (ember-ink; night-ember-ink) is the link color, darker for reading on cream.

### Secondary

- **Tag Linen** (tag-linen / tag-linen-ink / tag-linen-hover; night-tag family): fabric-tag chips that sit on the cushion.

### Neutral

- **Oat Cream** (oat-cream; night-ground): the page ground. **Oat Cream Raised** (oat-cream-raised; night-ground-raised): inline command wells.
- **Dark Roast** (dark-roast; night-ink): headings and body. **Dark Roast Soft** (dark-roast-soft; night-ink-soft): lead lines, section leads, footer.
- **Oat Line** (oat-line; night-line): hairlines, the footer rule, inline code borders, scrollbar.
- **Cushion Ink** (cushion-ink / cushion-ink-soft; night pair): text and focus ring on the cushion.
- **Terminal Roast** (terminal-roast; night-terminal-roast), **Terminal Bar**, **Terminal Text**, **Terminal Dim**, **Terminal Line**, **Terminal Ember**: the terminal's own world. Text, dim, line and ember are shared by both schemes.

### Named Rules

**The One Cushion Rule.** Cushion orange is a field, not an accent: it appears once, under the terminal. Don't spend it on buttons, borders or backgrounds elsewhere.

**The Always-Dark Terminal Rule.** The terminal is near-black warm brown in light and dark schemes alike; only its ground deepens slightly at night.

## Typography

**Display Font:** Fredoka (with Figtree, ui-rounded)
**Body Font:** Figtree (with system-ui)
**Mono Font:** JetBrains Mono (with ui-monospace, SF Mono, Menlo)

**Character:** A round, friendly display face over a clean, warm sans; the mono belongs to the terminal and nowhere else. All three are self-hosted.

### Hierarchy

- **Display** (600, clamp 2.4rem to 4.25rem, 1.05): the one-line hero headline, top left.
- **Title** (600, clamp 1.6rem to 2.25rem, 1.05): section headings (Install, Meet the pets).
- **Lead** (400, clamp 1.05rem to 1.25rem, 1.55): the one sentence under the headline, in soft ink.
- **Body** (400, 1rem, 1.55): reading text, max 68ch, pretty wrapping.
- **Label** (400, 0.875rem): title bar, blocks note, footer.
- **Terminal** (14px on a 21px row, 10px column): everything inside the terminal screen. The row and column are a cell grid, not a type suggestion.

### Named Rules

**The Mono Means Terminal Rule.** JetBrains Mono appears only inside the terminal and in commands (`/pet ...`, install lines). Never for labels, numbers or decoration.

## Layout

A single centered column, max 1376px, with a 16px gutter (or the safe-area inset, whichever is larger). The hero fills at least one small-viewport height: headline and lead take the top, at most a fifth of it; the cushion takes the rest. The terminal screen is at least clamp(18rem, 48svh, 34rem) tall. Sections below sit 112px apart (72px on phones) and stay short. Spacing runs on a 4px-based scale (4, 8, 12, 16, 24, 32, 48, 72, 112).

At 640px and below, the cushion drops to the 22px radius with 24px padding, and the harness switcher moves to its own row in the title bar.

## Elevation & Depth

Flat page, one lifted object. The ground, sections and cushion are flat; only the terminal casts a shadow, a soft warm-brown drop that makes it rest on the cushion. Dark mode swaps the brown for black at higher opacity.

### Shadow Vocabulary

- **Stage** (`0 18px 40px -18px rgb(74 30 6 / 0.55), 0 4px 10px -4px rgb(74 30 6 / 0.3)`): the terminal on the cushion. Nothing else.
- **Tag** (`0 1px 3px rgb(74 30 6 / 0.25)`): a blurred lift under fabric-tag chips.

### Named Rules

**The Resting Rule.** Shadows are soft and blurred, warm-tinted, and fall downward as if the object rests on fabric. No hard offset shadows.

## Shapes

Big, soft corners throughout: 36px on the cushion, 22px on the terminal, 14px medium, 8px small (inline code, focus ring), and full pills for tags. The cushion carries a 2px dashed seam inset 10px whose radius follows the cushion's, minus the inset. Title-bar dots are 11px circles in terminal-line.

## Components

### Cushion

Soft, stitched, warm. Cushion orange, 36px corners, fluid padding (16px to 48px), dashed seam inside. It settles in once on load (translateY 18px, scale 0.985, 700ms, cubic-bezier(0.16, 1, 0.3, 1)). Focus rings on it use cushion ink.

### Terminal

Believable and dark. Terminal roast, 22px corners, the stage shadow. A 44px title bar in terminal bar with a terminal-line bottom border holds three dots, the harness switcher and the Pictures/Blocks toggle in Figtree label type. The screen uses the 14px/21px mono grid. Selection and focus use terminal ember.

### Fabric-tag chips

Pill-shaped tags in tag linen on the cushion, one per `/pet` verb (spawn, ball, rename, remove, list, hide, show, help), in a wrapping row 8px apart under the terminal. Each is JetBrains Mono at the label size on a 28px line with 4px by 16px padding (36px tall), tag-linen ink, and the tag shadow. Hover swaps to tag-hover; press nudges it down 1px. The label is the bare verb; the accessible name is "Type /pet <verb>". Clicking one types the command into the prompt (with a trailing space when it takes an argument), focuses the prompt and never runs it. Chips are commands, so the mono is within the Mono Means Terminal Rule.

### Harness chromes

Each harness gets a light version of its own screen inside the terminal, built from one spec per harness in `src/harness/specs.ts`: Claude Code's orange welcome box and `❯` prompt between rules, OpenCode's and Kilo's centred home prompt with an ember left bar, Pi's prompt between rules with its footer, oh-my-pi's wordmark and `π >` status line. The strip is always the last rows: under the hint line (Claude Code), under the footer (Pi), under the editor (oh-my-pi), in the footer area (OpenCode, Kilo). Inline harnesses (Claude Code, Pi, oh-my-pi) print their header into the scrollback, so it scrolls away with the chat; full-screen harnesses (OpenCode, Kilo) keep a home screen until the first chat message.

The prompt has no marker of its own: it sits in the chrome's prompt row after the chrome's lead, and takes the chrome's placeholder (Try "/pet ball" where the harness has none). Toasts sit in the top-right corner of the screen in terminal bar; the `/pet` dialog is centred, sizes to its widest line (at least 60ch, never wider than the screen), and dims the screen behind it. Replies keep their line breaks (`pre-wrap`) in every chrome.

### Pet strip and block cells

Pets sit on the 10 by 21 px cell grid: a picture is the shipped 100 by 84 PNG drawn at 50 by 42 CSS px (5 by 2 cells). Block pets are drawn on the same cells, with block elements (`█ ▀ ▄ ▌ ▐`, quadrants and eighths) painted as rectangles snapped to whole pixels, never font glyphs, so rows tile without seams. The gallery uses the same painter (`paintCell` in `src/terminal/blocks.ts`), so a card's picture and blocks are the same size as on the strip. Other characters in the block art (eyes and mouths such as `ʘ ᴗ ‿ ˘`) and the pet emoji in `/pet list` fall back to the system's mono and emoji fonts; the self-hosted JetBrains Mono subsets do not carry them.

### Pet cards

One card per kind in an auto-fit grid (min 10rem): oat-cream-raised with a 1px oat-line border and 22px corners. Inside, a terminal-roast well (14px corners) shows the picture and the blocks side by side with "picture" and "blocks" captions in terminal dim, then the kind name in Fredoka, the pose word in soft ink and the `/pet spawn <kind>` command. The whole card is one button that types the command.

### Install tabs

Pill tabs (44px tall) with a 1px oat-line border and soft ink; the selected tab fills with dark roast and oat-cream text. The panel below is oat-cream-raised with a 1px border and 22px corners, max 68ch.

### Inline command

`/pet` in prose: mono at 0.92em on oat-cream-raised, 1px oat-line border, 8px corners.

### Links

Ember ink, 1.5px underline offset 0.2em, thickening to 2.5px on hover.

## Do's and Don'ts

### Do:

- **Do** ship pet art as-is from `harnesses/claude-code/art`: 2x frames, one 100x84px picture per 5x2-cell box. Never redraw, rescale or recolor a pet.
- **Do** keep the terminal dark in both color schemes, resting on the one cushion.
- **Do** honour reduced motion for page decoration (the cushion settle, scroll and entrance effects), and keep the pets animating always; they are the product.
- **Do** use the 2px focus ring offset 3px, recolored per surface: ember on the page, cushion ink on the cushion, terminal ember in the terminal.
- **Do** name the harnesses by their real names: Claude Code, OpenCode, Pi, oh-my-pi, Kilo.

### Don't:

- **Don't** invent numbers: no user counts, stars, install counts or testimonials.
- **Don't** add a hero-plus-screenshot or a feature grid; the live terminal is the hero.
- **Don't** use cushion orange outside the cushion.
- **Don't** use JetBrains Mono outside terminals and commands.
- **Don't** add hard offset shadows, kickers or eyebrow labels above headings.
