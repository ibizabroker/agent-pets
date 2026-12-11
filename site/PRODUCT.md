# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Vite + TypeScript, built to static files in `site/` and hosted on GitHub Pages. The demo imports `@agent-pets/core` and the shipped pet art from the monorepo, so it runs the same pet runtime and `/pet` commands as the real plugins rather than a re-implementation.

## Users

Two audiences, served in this order:

1. Anyone who lands on the site, often from a shared link, and wants to play with the pets. They type `/pet` commands into a terminal on the page and watch what happens.
2. Developers who use a coding agent in the terminal (Claude Code, OpenCode, Pi, omp or Kilo) and want the pets in their own setup. After playing, they need the install path for their harness.

## Product Purpose

agent-pets puts small pets into a 2-row strip inside coding-agent terminal UIs. The pets walk, sit, chase a ball, look busy while the agent works and fall asleep when it is idle. The site is the demo: a visitor should get the real experience in the browser first, then find out how to get it in their own terminal. Success is a visitor who plays with the demo, and, if they use one of the supported harnesses, leaves with the right install command.

## Positioning

The pets live inside the coding agent's own terminal UI, in the same strip across five harnesses, and share one roster file (`~/.agent-pets/pets.json`) so the same pets follow you between agents. They react to the agent's real work: busy during a turn, asleep when idle. `/pet` commands are handled locally and never sent to the model.

## Operating Context

- In the real product, pets are controlled with `/pet` commands: `add`, `rename`, `remove`, `list`, `ball`, `adopt`, `unadopt`, `hide`, `show`, `help`. Up to 3 pets.
- `adopt <id>` and `unadopt <id>` bring a pet in from the library and send it back. In the real agents an adopted pet is installed once in `~/.agent-pets/library/` and shared by every agent. In the demo it loads from the library the site serves at `/agent-pets/library/` and lasts for the visit. The demo starts with two pets, Mochi the cat and Noodle the dog, so the first adopted pet fits on the strip.
- Pets appear as kitty-graphics pictures in terminals that support them (Kitty, Ghostty, WezTerm, Rex) and as coloured block cells elsewhere (for example Terminal.app).
- Pet states: walking, sitting, sleeping (after about 3 minutes idle), busy while the agent works, and a play celebration when chasing the ball.
- Install differs per harness: a git-hosted plugin for Claude Code, npm packages for the others (Pi and omp share one).

## Capabilities and Constraints

- The demo terminal must support every `/pet` command, including `adopt` and `unadopt`, and both picture and block-cell rendering.
- The demo should show busy and idle reactions; how the page simulates agent activity is undecided.
- Undecided: whether packages are published yet when the site launches. Install instructions must match what actually exists at that time.
- The site lives entirely in `site/`. Static hosting only, so no server-side code.

## Brand Commitments

- Pet kinds: cat, duck, crab, dog. Use the existing art and picture size exactly as shipped (`harnesses/*/art`). Do not redraw or resize pets.
- Name and link the supported harnesses as their users know them: Claude Code, OpenCode, Pi, omp (oh-my-pi's command name), Kilo.

## Evidence on Hand

- Pet art: PNG frames and `art.json` in `harnesses/claude-code/art` (also copied to the other harnesses), generated from `packages/sprites`.
- Block-cell art: `packages/core/src/cells.ts`.
- There are no user counts, testimonials, stars or install numbers to show. Do not invent any.

## Product Principles

1. Let people play first. The terminal demo is the main event, not a screenshot of it.
2. The demo is the real thing. It runs the same runtime and art as the plugins, so what visitors see is what they get.
3. Respect the terminal. The pets are small companions in a working tool, not a mascot that takes over.
4. Honest about support. Show both picture and block pets, and only claim harnesses and install paths that really work.
