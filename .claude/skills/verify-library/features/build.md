# Build the library

`bun run --cwd library build [--pets <dir>] [--out <dir>]` renders each pet's `draw.ts` into `sheet.png` and `thumb.png`, copies `pet.json` and `blocks.json`, writes `index.json` newest first. `bun run build:site` runs it with `--out ../site/dist/library`, so the main site publishes the files at `/agent-pets/library/`.

## Sub-features

- `build-render` writes a sheet with one row per pose, frame counts from `pet.json`, and left rows for `facing: "both"`.
- `build-thumb` writes the first right-facing sit frame as `thumb.png`.
- `build-index` writes `index.json` that parses, with each file's bytes and sha256.
- `build-empty` writes `{ "format": 1, "pets": [] }` when the pets folder is missing.
- `build-errors` reports every broken pet on one line each and exits 1.

## How to get to it (user POV)

- `bun run --cwd library build`, which reads `library/pets` and writes `library/dist`.
- `bun run build:site`, which writes the same files into `site/dist/library/`.
- `bun run --cwd library build --pets <dir> --out <dir>`, as the owner previews a library.

## Driving it with verify.ts

Preconditions:

- Baseline from the README.

- **Render.** Run `bun run --cwd library build --pets test/fixtures/pets --out <run>/site/dist/library`, as SKILL.md's Launch does. Stdout ends `built 1 pet(s) into <run>/site/dist/library`, exit 0.
- **Frames.** Run `verify.ts frames <run>/site/dist/library/pets/cat-1/sheet.png --pet library/test/fixtures/pets/cat-1/pet.json --out <run>/evidence/build/frames --ref library/test/fixtures/reference`. Expect `sheet.png is 1200x336, pet.json implies 1200x336`, five reference lines with `0 pixels differ`, `32 frames written`, and no `is empty` line.
- **Look.** Read `<run>/evidence/build/frames/sheet@3x.png`. Rows are walk (6 frames), sit (12), sleep (6, with z's) and play (8), all facing right, on transparency.
- **Thumb.** Run `verify.ts diff <run>/site/dist/library/pets/cat-1/thumb.png <run>/evidence/build/frames/sit-right-0.png`. Expect `0 of 8400 pixels differ`.
- **Index.** Serve and adopt it as in [published-site.md](./published-site.md). Every file line says `sha256 matches index.json`.
- **Deterministic.** Build again into `<run>/site/dist2` and run `verify.ts diff` on the two `sheet.png` files. Expect 0 pixels, and `cmp` reports the bytes identical.
- **Left rows.** In `<run>/work/pets/cat-1/pet.json`, set `"facing": "both"`, run `bun run --cwd library blocks cat-1 --pets <run>/work/pets --force` (the fixture `blocks.json` has no `left` grids), and build `--pets <run>/work/pets --out <run>/site/dist-both`. Read its `sheet@3x.png`: rows 5 to 8 are the same poses facing left. `frames` reports `1200x672` and writes `*-left-*` frames. The sleep-left-1 frame matches `library/test/fixtures/reference/cat-sleep-left-1.png`.
- **Empty library.** Run `bun run --cwd library build --pets <run>/work/none --out <run>/site/dist-empty`. Stdout says `built 0 pet(s)`, and `index.json` is `{ "format": 1, "pets": [] }`.
- **Errors.** In the scratch library, delete `pets/cat-1/blocks.json`, then build `--pets <run>/work/pets`. The first stderr line is `<run>/work/pets/cat-1: missing blocks.json, run \`bun run blocks cat-1\``, exit 1. Restore, then replace `draw.ts` with `export default 1;`. Stderr is `<path>/draw.ts: expected a default export function`, exit 1.

## Gotchas

- `bun run --cwd library build` with no flags reads the real `library/pets` and writes `library/dist`. Always pass `--pets` and `--out` into the run, as absolute paths, because `--cwd library` makes relative ones start in `library/`.
- A copied `draw.ts` imports `../../../../src/format` and `@agent-pets/sprites/draw`. `verify.ts setup` rewrites both to absolute paths in this checkout, and a hand copy breaks with `failed to load`.
- The build does not compare `blocks.json` `sheetSha256` with the new sheet. `bun run --cwd library check` does. A green build after an art change proves nothing about blocks.
- The build writes no left rows for `facing: "right"` pets.
