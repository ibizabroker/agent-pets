# agent-pets library verification map

This directory is the maintained source for verifying what the owner and the harnesses can observe in the agent-pets library. Read this index, then drive the matching feature file.

## Baseline preconditions

- Dependencies are installed with `bun install --frozen-lockfile`.
- `.claude/skills/verify-library/scripts/verify.ts doctor` prints no `FAIL`.
- A run exists from `verify.ts setup`. `<run>` below is the absolute path it printed.
- `<run>/work/pets` holds `cat-1`, copied from `library/test/fixtures/pets`, and `<run>/work` is a git repo with that library committed as `HEAD`.
- Build outputs go to `<run>/site`, never into `<run>/work`.
- No command writes into the checkout's `library/pets/`, `library/test/fixtures/`, `library/retired.json` or `library/dist/`.

## Driving conventions

- Run commands from the repo root unless a recipe says `cd <run>/work`. Library commands are `bun run --cwd library <cmd>`, which starts in `library/`, so pass absolute `--pets`, `--out` and `--retired` paths from the run.
- `verify.ts` means `.claude/skills/verify-library/scripts/verify.ts`.
- Start each journey from the baseline. After a mutating journey, restore the scratch library with `cd <run>/work && git checkout -- . && git clean -fdq`, or make a new run. Builds and the served stand-in live in `<run>/site`, so a restore leaves them alone.
- Treat every command as literal.

## Proof and skip reporting

- Command proof is the command, its stdout and stderr, and its exit code.
- Image proof is a `frames` or `diff` line with a pixel count, plus a PNG you read with the Read tool and described.
- Data proof is an `adopt` run, which parses `index.json`, `pet.json` and `blocks.json` with `library/src/format`.
- Failure-path proof is the exact one-line message and exit code 1.
- Save evidence under `<run>/evidence/<feature>/` and name the feature ID with each artifact.
- Report a pending or unreachable path with the command you tried and the precondition it lacks. Never report it as verified through another path.

## Feature entry contract

Each feature file starts with an H1 title and one paragraph describing the behavior. It then has exactly four H2 sections in this order.

1. `Sub-features` lists short IDs with one line each.
2. `How to get to it (user POV)` lists every entry point.
3. `Driving it with verify.ts` starts with `Preconditions:` and pairs each action with an exact command and an observable result.
4. `Gotchas` lists traps that waste or invalidate a run.

## Features

- [Build the library](./build.md) covers `bun run --cwd library build`, its sheets, thumbs and `index.json`, and its failure messages.
- [Check pets](./check.md) covers `bun run --cwd library check`, CI's pet validation: blocks hashes, version bumps and retired ids.
- [Start a new pet](./new-pet.md) covers `bun run --cwd library new <species>` and id numbering.
- [Serve and adopt](./published-site.md) covers the library build served locally, the site build and the live Pages library, read the way `/pet adopt` will.
- [Draft block versions](./blocks.md) covers `bun run --cwd library blocks <id>`: draft, refuse, `--force`, `--confirm` and `--preview`.
- [Approval artifact](./artifact.md) covers `bun run --cwd library artifact <id> [<id> ...]`: the self-contained page, one section per pet on one review page, its data, its animation and the missing-pet error.
