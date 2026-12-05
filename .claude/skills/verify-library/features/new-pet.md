# Start a new pet

`bun run --cwd library new <species>` creates `pets/<species>-<n>/` with a `pet.json` template dated today and a `draw.ts` stub. `n` is one above the highest number the species has used in pet folders and `retired.json`, so ids are never reused.

## Sub-features

- `new-first` gives a new species `-1`.
- `new-next` skips every number used by a folder or by `retired.json`.
- `new-template` writes `pet.json` that parses, and a `draw.ts` stub that draws nothing.
- `new-errors` rejects a bad species, a missing argument and a broken `retired.json`.

## How to get to it (user POV)

- `bun run --cwd library new <species>`, which writes into `library/pets`.

## Driving it with verify.ts

Preconditions:

- Baseline from the README.
- Run each command from `cd <run>/work` as `bun <repo>/library/scripts/new.ts <args>`. The script writes to its working directory, so this keeps the checkout clean.

- **First of a species.** Run `bun <repo>/library/scripts/new.ts frog`. Stdout is `frog-1`, exit 0. `pets/frog-1/` holds `pet.json` and `draw.ts`. `pet.json` has `"id": "frog-1"`, `"species": "frog"`, `"name": "Frog"`, `"version": 1` and today's `added`.
- **Skips retired ids.** Write `{ "format": 1, "retired": ["frog-2", "cat-3"] }` to `retired.json`. Run `new frog`, then `new cat`. Stdout is `frog-3`, then `cat-4`.
- **Bad species.** Run `new Frog2`. The first stderr line is `error: species: "Frog2" does not match /^[a-z]+(-[a-z]+)*$/`, exit 1.
- **No argument.** Run with no species. The first stderr line is `usage: bun run new <species>`, exit 2.
- **Next step fails clearly.** Run `bun <repo>/library/scripts/build.ts --pets pets --out <run>/site/dist-new`. Stderr lists `pets/frog-1: missing blocks.json, run \`bun run blocks frog-1\`` for each new pet, exit 1.
- **Checkout untouched.** In the repo root, `git status --short` shows no change under `library/pets/`.

## Gotchas

- The stub's imports are type-only, so Bun erases them and the scratch library builds the stub as it is. A real drawing that imports values from `library/src` or `@agent-pets/sprites` needs those paths rewritten to absolute ones first, as `verify.ts setup` does for `cat-1`.
- The stub draws nothing. Once it has a `blocks.json`, `verify.ts frames` fails each frame with `is empty`, which is the expected result for an unfinished pet.
- `emoji` starts as `❓` and `name` as the capitalized species. The owner edits both.
