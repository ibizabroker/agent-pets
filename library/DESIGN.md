# agent-pets library: design

The library holds pets beyond the 4 starters (cat, duck, crab and dog). A library pet is data, never harness code. `library/` holds each pet's source files and the Bun scripts that build, check and review them.

## Hosting

- `bun run build:site` builds the site, then runs the library build into `site/dist/library/`. The Pages deploy serves it at:
  - `https://ibizabroker.github.io/agent-pets/library/index.json`
  - `https://ibizabroker.github.io/agent-pets/library/pets/<id>/<file>`
- A push that changes `library/` or `packages/sprites/` redeploys the site.
- Only a pet's source files are committed: `draw.ts`, `pet.json` and `blocks.json`. `sheet.png`, `thumb.png` and `index.json` are built.

## Reviewing pets

- Anyone can contribute a pet, as long as it follows the rules in this document.
- `bun run artifact <id...>` writes a review page: one card per pet that cycles its poses like the site's gallery, with an enlarged pixel-check view. Every pet of a round is reviewed on one shared page.

## A pet's files

Each pet is a folder, `library/pets/<id>/`:

| File          | Written by                                         | What it holds                                                                                              |
| ------------- | -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `draw.ts`     | the pet's author                                   | The canvas drawing function. It is the source of the art.                                                  |
| `pet.json`    | the pet's author                                   | Id, species, display name, emoji, `format`, `version`, `added`, `facing`, box, poses and behavior numbers. |
| `blocks.json` | `bun run blocks` drafts it, the author polishes it | The block-character version: a palette and character grids per pose and frame, plus `sheetSha256`.         |
| `sheet.png`   | the build                                          | Every frame, one row per pose, facing right, plus left-facing rows for `facing: "both"` pets.              |
| `thumb.png`   | the build                                          | The first sit frame.                                                                                       |

The build writes nothing into `pet.json`.

- **Ids.** An id is `<species>-<n>`, such as `frog-1`. A species is lowercase letters, with single dashes between words and no digits. `n` starts at 1 and has no leading zeros. The full pattern is `^[a-z]+(-[a-z]+)*-[1-9][0-9]*$`.
- **New pets.** `bun run new <species>` creates `library/pets/<species>-<n>/` with a stub `draw.ts` and `pet.json`. `n` is one above the highest number that species has ever used, counting both the pet folders and `library/retired.json`. Ids are never reused.
- **Retired pets.** To remove a pet, delete its folder and add its id to `retired.json`.
- **Species.** `species` groups pets of one kind.
- **Frames.** Frames are 100×84 pixels and the box is 5 columns by 2 rows, the same as the starters.
- **Poses.** walk, sit, sleep and play. Each has a frame count of 1 to 24 and an fps.
- **Facing.** `facing: "right"` (the default) means the art is drawn facing right only. `facing: "both"` adds left-facing rows, drawn by calling `draw` with `'left'`, for art that isn't symmetric.
- **Behavior.** `walkSpeed` and `play` tune the shared walk, sit, sleep and play logic. There is no per-pet code.
- **`format`.** The shape of the files. It changes only when the files change shape, for example a new pose.
- **`version`.** Bumped whenever a pet's art changes.
- **`added`.** The ISO date the pet joined the library, such as `2026-12-04`.

## index.json

The build writes `index.json` next to `pets/`. It lists every pet newest first: `added` descending, then species, then id number. Each entry has the pet's id, species, display name, emoji, version and `added`, the sheet's pixel size, its `poses` (frame count and fps, copied from `pet.json`), and each file's path, byte size and sha256. A pet's files total at most 2 MB.

## The drawing function

Each `draw.ts` exports one function:

```ts
export default function draw(c: Ctx2D, pose: Pose, frame: number, facing: 'right' | 'left'): void;
```

It draws one 100×84 frame of `pose`. The build calls it once per frame and lays the frames out in `sheet.png`, right-facing rows first. It passes `'left'` only for pets with `facing: "both"`, so a `facing: "right"` pet's function may ignore `facing`. The ball in the play pose belongs to the harness, so `draw.ts` never draws it.

Pets draw with the starters' helpers, imported from `@agent-pets/sprites/draw` and `@agent-pets/sprites/ctx`. A change to those helpers can change a library pet's sheet.

## Block versions

At 5×2 cells, a block pet is about 10×4 colored "pixels", and shrinking a picture down to that looks like mush. So `bun run blocks <id>` drafts `blocks.json` from the frames, the pet's author polishes it by hand, and it is committed. Every pet has one.

- `bun run blocks <id>` drafts only when `blocks.json` is missing. `--force` redrafts it over the hand edits, and `--confirm` keeps it and records the current sheet's hash.
- `blocks.json` records `sheetSha256`, the hash of the sheet it was drafted from or last checked against.
- Each frame is 2 rows of 5 glyphs, with a foreground and a background palette key per cell. A pose may have fewer block frames than picture frames; frame `i` of `count` uses block frame `min(L-1, floor(i*L/count))` of `L`.

## Checks

`bun run check` builds every pet and fails when:

- a file doesn't parse, or `draw.ts` throws
- a pet folder's name doesn't match its id, or an id is retired
- a pet folder that exists on the base ref (`origin/main` by default) is gone without a `retired.json` entry
- a sheet's hash differs from its `blocks.json` `sheetSha256`
- a sheet differs from the live `index.json` but `version` did not change

An unreachable live `index.json` is a warning. The `Library` workflow runs lint, format, typecheck, tests and `check` on every PR that touches `library/` or `packages/sprites/`.
