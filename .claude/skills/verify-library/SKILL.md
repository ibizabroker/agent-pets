---
name: verify-library
description: Use after any change under `library/` (pets, scripts, src, the library workflow) and the library files the site publishes at /agent-pets/library/. Not for harness or site-page changes, those use `verify`. Drives build, check, new, blocks and artifact, and proves a change from real output.
---

# Verify the pets library

The library has no long-lived app. Its surfaces are five Bun commands the owner runs (build, check, new, blocks and artifact), the files the main site publishes under `site/dist/library/`, and the harnesses that download from there with `/pet adopt <id>`. A proof runs the real command, then reads what it wrote: the PNGs, `index.json` through `library/src/format`'s parsers, and the files served over HTTP.

Read [features/README.md](features/README.md), then the feature file for what you changed. Drive every entry point its file lists.

## Helper

`.claude/skills/verify-library/scripts/verify.ts` is executable. Run it from the repo root. Each line it prints starts with `ok`, `FAIL`, `warn` or `pend`, and it exits 1 when any line is `FAIL`. An unknown command or missing arguments print the usage and exit 2.

```sh
.claude/skills/verify-library/scripts/verify.ts doctor
.claude/skills/verify-library/scripts/verify.ts setup [--run <id>]
.claude/skills/verify-library/scripts/verify.ts serve <dir> --run <run>
.claude/skills/verify-library/scripts/verify.ts stop --run <run>
.claude/skills/verify-library/scripts/verify.ts adopt <base-url> --out <dir> [<id>...]
.claude/skills/verify-library/scripts/verify.ts frames <sheet.png> --pet <pet.json> --out <dir> [--ref <dir>] [--scale <n>]
.claude/skills/verify-library/scripts/verify.ts diff <a.png> <b.png> [--out <diff.png>]
.claude/skills/verify-library/scripts/verify.ts shots <url> --out <dir> [--count <n>] [--every <ms>] [--eval <js>]
.claude/skills/verify-library/scripts/verify.ts cleanup <run>
```

- `adopt` fetches `index.json` and every pet file like the harness will, and runs the adopt checks: id pattern, sha256 and byte count per file, 2 MB limit, sheet pixel size, `pet.json` and `blocks.json` parse and agree with the index, and the thumb equals the first sit frame. `<base-url>` ends in `library/`. A non-`.html` file that answers `text/html` is a `FAIL`, because Vite's preview answers 200 `text/html` for a missing file.
- `shots` loads a page in headless Chrome, waits one second, then writes `shot-<n>.png` `--count` times (default 2), `--every` ms apart (default 1700), and prints the value of `--eval <js>` after each. Use it for anything that moves. Chrome's own `--screenshot` flag with `--virtual-time-budget` does not advance a page's animation clock.
- `frames` crops every frame of a sheet to its own PNG, fails on an empty frame, compares each frame with `<ref>/<species>-<pose>-<side>-<n>.png` when that file exists, and writes a nearest-neighbor enlargement.
- The scripts typecheck with `bun run typecheck:library`, which includes this folder.

## Launch

1. `bun install --frozen-lockfile` once per checkout.
2. `.claude/skills/verify-library/scripts/verify.ts setup` makes a run folder under `$TMPDIR/agent-pets-verify/` and prints `run <path>`. Shell variables do not survive between tool calls, so paste that absolute path into every later command.
   - `<run>/work/pets` is a copy of `library/test/fixtures/pets` with its `draw.ts` imports rewritten to this checkout's `library/src` and `packages/sprites/src`. `<run>/work/retired.json` is a copy of `library/retired.json`. `<run>/work` is a git repo with one commit, so `check --base HEAD` works there.
   - `<run>/site` holds every build you serve, and `<run>/evidence` holds the proof.
3. Build into the run and serve it in the background (`run_in_background`): `bun run --cwd library build --pets <run>/work/pets --out <run>/site/dist/library`, then `verify.ts serve <run>/site/dist --run <run>`. Ready is the line `serving <dir> at http://127.0.0.1:<port>/`. The library is at that URL plus `library/`, and the URL is also in `<run>/serve.json`.

Ready means `doctor` has no `FAIL`, and the build you serve printed `built N pet(s)`.

## Doctor

Run `verify.ts doctor` first, and again whenever output looks wrong. It is read-only and checks the checkout HEAD against `origin/main`, the Bun version against CI's pin, installed dependencies, that every library script exists in `library/package.json` (build, check, new, blocks, artifact), and whether the live library at `https://ibizabroker.github.io/agent-pets/library/index.json` parses. It also warns about runs whose server is still up. It never runs `git fetch`, so run `git fetch origin main` first when refs may be stale.

## Drive

- Library: drive `library/test/fixtures/pets` (one pet, `cat-1`) or the scratch copy at `<run>/work/pets`. Reference frames for `cat-1` are in `library/test/fixtures/reference/`. Drive the real `library/pets` only for a change to a real pet, with `--out` in the run.
- Never let a command write into `library/pets/`, `library/test/fixtures/`, `library/retired.json` or `library/dist/` of the checkout. Pass `--pets`, `--out` and `--retired` into the run as absolute paths, because `bun run --cwd library` starts in `library/`. Run `new` from `<run>/work` as `bun <repo>/library/scripts/new.ts <species>`, because it writes to `./pets` of its working directory.
- Pass `--base HEAD` to `check` on the scratch library. Outside CI it defaults to `origin/main`, which the scratch repo does not have.
- Pass `--live <url>index.json`, a stand-in site serving your own build, to `check`. The default is the real library, whose pets differ from the fixture.
- The main site build, `bun run build:site`, writes `site/dist/library/`. Serve it with `bun run preview:site` or `verify.ts serve site/dist --run <run>`, then `adopt` against `<url>library/`.
- Never drive the real `~/.agent-pets`, push, or trigger a Pages deploy.

## Evidence

Put every artifact under `<run>/evidence/<feature>/`: command lines with stdout, stderr and exit codes, the PNGs you read, `frames` output, and `adopt` downloads.

- Read the rendered PNGs with the Read tool and say what you saw. Read `sheet@3x.png` for the whole sheet. A 100x84 frame is too small to judge by eye.
- Prove pixels with `frames --ref` or `diff`, not by eye. A `diff` that reports 0 pixels is the proof that two images match.
- Prove `index.json` and served files with `adopt`, which parses them with `library/src/format`.
- Prove each failure path by its exact one-line message and exit code 1, and restore the scratch library before the next journey.
- A green `bun run test:library` does not prove a feature. The tests import the scripts' functions, and the journeys run the commands.

## Cleanup

`verify.ts cleanup <run>` stops the server that `serve` recorded for that run (only if its command line is still the one `serve` recorded), deletes `<run>/work` and `<run>/site`, and keeps `<run>/evidence`. `serve` refuses a `--run` outside that folder too, and refuses a run that already has a live server (`FAIL <run> already serves <url> (pid N), stop it first`). `verify.ts stop --run <run>` stops that server the same way and removes `serve.json`, so the next `serve` can start. It refuses any path outside `$TMPDIR/agent-pets-verify/`. Run it after every attempt, failed ones included. Then run `git status --short` in the checkout and expect no change you did not make on purpose.

## Maintenance

Run `/maintain-verification-skill` when a recipe no longer matches the code, to replace it with a proven one.
