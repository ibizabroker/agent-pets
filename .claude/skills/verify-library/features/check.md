# Check pets

`bun run --cwd library check` is the gate CI runs on every PR. It builds every pet in a temp folder, then fails a pet whose `blocks.json` was not checked against its current sheet, a changed sheet whose `version` was not bumped against the live `index.json`, a retired id that is back, and a pet folder removed since the base without retiring it.

## Sub-features

- `check-pass` prints `checked <dir>` and exits 0 for a valid library.
- `check-build` reports every build error as its own line.
- `check-blocks` fails when the sheet's sha256 differs from `blocks.json` `sheetSha256`.
- `check-version` fails when the sheet differs from the live one at the same `version`.
- `check-live-down` warns and skips the version check when the live index is unreachable.
- `check-retired` fails a folder whose id is in `retired.json`.
- `check-removed` fails a folder removed since `--base` that is not in `retired.json`.

## How to get to it (user POV)

- `bun run --cwd library check` in CI, with `GITHUB_BASE_REF` as the base on a PR.
- `bun run --cwd library check [--pets <dir>] [--retired <file>] [--live <url>] [--base <ref>]` locally.

## Driving it with verify.ts

Preconditions:

- Baseline from the README.
- A stand-in live site for `cat-1` as it is now. Build it with `bun run --cwd library build --pets test/fixtures/pets --out <run>/site/dist-live`, then run `verify.ts serve <run>/site/dist-live --run <run>` in the background. `<url>` is the URL it prints.
- After a restore, rebuild and re-serve the stand-in if you need it.
- Run each command from `cd <run>/work` with `bun <repo>/library/scripts/check.ts --pets pets --retired retired.json --base HEAD`. Below, `check` means that command.

- **Fixtures pass.** Run `bun run --cwd library check --pets test/fixtures/pets --live <url>index.json`. Stdout is `checked test/fixtures/pets`, exit 0.
- **Live matches.** Run `check --live <url>index.json`. Stdout is `checked pets`, exit 0.
- **Art changed.** Change `fur: '#F6A44C'` to `fur: '#4CA4F6'` in `pets/cat-1/draw.ts`, then run `check --live <url>index.json`. Stderr has two lines, `pets/cat-1: the sheet changed since blocks.json was checked; ...` and `pets/cat-1: the sheet differs from the live one but version is still 1; bump version in pet.json`. Exit 1.
- **Version bumped.** Set `"version": 2` in `pets/cat-1/pet.json` and run it again. Only the blocks line remains, exit 1.
- **Live down.** Run `check --live http://127.0.0.1:9/index.json`. Stderr starts `warning: skipped the version check: http://127.0.0.1:9/index.json failed: ...`. Exit 1 in the library as the steps above left it, because the blocks line still fires. Restore the library and it exits 0 with `checked pets`.
- **Retired reuse.** Restore the library, write `{ "format": 1, "retired": ["cat-1"] }` to `retired.json`, run `check`. The first stderr line is `pets/cat-1: cat-1 is in retired.json, and a retired id is never reused`, exit 1.
- **Silent removal.** Restore, move `pets/cat-1` out of `pets/`, run `check`. The first stderr line is `pets/cat-1: removed since HEAD without retiring it; add cat-1 to retired.json`, exit 1. Add `cat-1` to `retired.json` and the line goes away.

## Gotchas

- Outside CI the base defaults to `origin/main`. In the scratch repo that ref does not exist and every run fails with `cannot list pets on origin/main`. Pass `--base HEAD`.
- The default `--live` is the real Pages library, which holds the real pets. The fixture `cat-1` is not the live `cat-1`, so against the default it fails with `the sheet differs from the live one but version is still 1`. Use the stand-in site.
- `check` skips the live fetch when no pet builds, so a broken library never reports `check-version`.
- The blocks message names `bun run blocks <id>`, which refuses while `blocks.json` exists. The command that records the new sheet is `bun run --cwd library blocks <id> --confirm`, driven in [blocks.md](./blocks.md).
