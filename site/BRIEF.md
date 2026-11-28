# Demo site brief

Agreed with the user in a design interview. Product truth lives in `PRODUCT.md`. This file is the page brief: what the page is and how it looks and behaves.

## Page

- One page at `https://ibizabroker.github.io/agent-pets/` (Vite `base: '/agent-pets/'`, so a custom domain later is a one-line change).
- Top: one short headline and one sentence, then the terminal demo filling the first screen.
- Below the terminal, three short sections and nothing else: **Install**, **Meet the pets**, footer with the GitHub link. No feature lists, no "how it works" essays.
- Voice: short, warm, a little playful, matching the pets. Example headline: "Pets for your coding agent." No marketing tone.

## Look

- Warm and cozy page around a believable dark terminal. Reference: the user's sprite picker page (cream background, rounded friendly display type, orange accent). The terminal is the stage, the pets are the stars.
- The page follows the system colour scheme: warm light, or warm dark. No manual toggle. The terminal is dark in both, on one warm ground shared by every harness and the pet cards.
- Reduced motion: pets always animate (they are the product). Page decoration, scroll and entrance animations do not move for those visitors.

## Terminal demo

- **Harness switcher** for Claude Code, OpenCode, Pi, omp and Kilo, starting on Claude Code. Each gets a light, recognisable version of its own chrome (prompt box, footer), not a pixel-perfect copy, with the pet strip where it really sits in that harness (Claude Code: below the prompt; Pi: under the footer; omp: under its status bar; OpenCode and Kilo: in the footer area). The roster carries across switches, like the real shared roster.
- **Pets start** as three: a cat, a dog and a duck (Mochi, Noodle, Squeaky). Nothing is saved: every visit starts with these three. No crab, so `/pet spawn crab` hits the real "You already have 3 pets" message and teaches `/pet remove`.
- **Behaviour** is the real runtime's: pets wander left and right, sit, and sometimes fall asleep, exactly as in an active terminal. No fake agent work, no "skip to sleep".
- **Commands**: every `/pet` command (spawn, rename, remove, list, ball, hide, show, help) works through `@agent-pets/core`, with the same replies and argument autocomplete as the real harness.
- **Anything else typed** gets a joke reply in the harness's own style, picked at random from 6 to 8 short lines, never the same as the last, each ending with a nudge to a real command. Examples: "this is not a real terminal :)", "I'm just here for the pets. Try /pet ball", "Nice try. The pets can't code either." The pets also look busy for a second or two, then go back to wandering. This is the only place visitors see the busy reaction.
- **Command chips** under the terminal (spawn, ball, rename, remove, list, hide, show, help). Clicking a chip types the command into the prompt, so visitors learn the real syntax. This is how the demo works on phones.
- **Pictures / Blocks toggle** in the terminal's title bar, starting on Pictures. In Blocks mode, one muted line under the terminal: "If your terminal doesn't support kitty graphics, this is what you'll see."
- **Phones** get the full demo: terminal scaled to the width, chips do most of the work, pets stay at their shipped size and the strip shows fewer columns.

## Install

- A tab per harness, synced with the terminal's harness switcher.
- Show only what works on launch day. A harness with a published package shows its real install command. One without gets the GitHub link and a "coming soon" note. Never a made-up command.

## Meet the pets

- One card per pet (cat, dog, duck, crab): the picture pet animated at its shipped size, cycling walk, sit, sleep and play, with its block version beside it and the pose name underneath.
- Clicking a card types `/pet spawn <kind>` into the terminal.

## Fixed

- Pet art and size exactly as shipped (`harnesses/claude-code/art`, `packages/core/src/cells.ts`). Never redrawn or resized.
- No invented numbers, testimonials, stars or install counts.
- Real harness names, linked.
