# Draft block versions

`bun run --cwd library blocks <id>` renders a pet's sheet and drafts `blocks.json` from it, for terminals without kitty graphics. It refuses to overwrite an existing file, redrafts with `--force`, records the current sheet's hash with `--confirm`, and prints every pose as ANSI block cells with `--preview`.

## Sub-features

- `blocks-draft` writes `blocks.json` when it is missing, and the build then passes.
- `blocks-refuse` refuses when `blocks.json` exists and no flag is given.
- `blocks-force` redrafts over the owner's edits, with `left` grids for `facing: "both"`.
- `blocks-confirm` rewrites only `sheetSha256`, so `bun run --cwd library check` passes again after an art change.
- `blocks-preview` prints each pose's frame count and its cells.
- `blocks-errors` rejects `--force --confirm` together and a missing pet.

## How to get to it (user POV)

- `bun run --cwd library blocks <id> [--force | --confirm] [--preview] [--pets <dir>]`.
- The `bun run --cwd library check` and `bun run --cwd library build` messages name it as the fix.

## Driving it with verify.ts

Preconditions:

- Baseline from the README, in a fresh run.
- `bun run --cwd library blocks cat-1 --pets <run>/work/pets` below is `blocks`.

- **Refuse.** Run `blocks`. The first stderr line is `<run>/work/pets/cat-1/blocks.json already exists; --confirm keeps it and records the current sheet, --force redrafts it`, exit 1.
- **Confirm after an art change.** Copy `blocks.json` aside, change `fur: '#F6A44C'` to `fur: '#4CA4F6'` in `draw.ts`, and see `bun run --cwd library check` fail with the blocks line (see [check.md](./check.md)). Run `blocks --confirm`. Stdout is `confirmed <path>`, exit 0. `diff` against the copy shows only the `sheetSha256` line, and `check` prints `checked`.
- **Draft.** Delete `blocks.json` and run `blocks --preview > <run>/evidence/blocks/preview.ansi`. Stdout starts `drafted <path>`, then `walk (6)` and two lines of cells per pose. Strip colors with `sed -E 's/\x1b\[[0-9;]*m//g'` to read the glyphs.
- **Format.** Run `./node_modules/.bin/oxfmt -c .oxfmtrc.json --check <run>/work/pets/cat-1/blocks.json`. Exit 0 is the expected result, because the drafter formats its output.
- **Both facings.** Set `"facing": "both"` in `pet.json` and build. It fails with `blocks.json: left: expected an object, got undefined`. Run `blocks --force`, build again, and it passes.
- **Errors.** `blocks --force --confirm` prints the usage line, exit 1. `bun run --cwd library blocks dog-9 --pets <run>/work/pets` prints `<run>/work/pets/dog-9/pet.json does not exist`, exit 1.

## Gotchas

- `--confirm` trusts that the owner looked at the new frames. Read `sheet@3x.png` and the preview before you call a confirm correct.
- `blocks` writes into `--pets`. Never run it without `--pets` outside a real pet change, or it writes into the checkout's `library/pets/`.
