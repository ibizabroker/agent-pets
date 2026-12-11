# agent-pets

agent-pets draws small pets in a 2-row strip inside coding-agent terminals: Claude Code, OpenCode, Kilo, Pi and omp. All five share `packages/core`. `library/` holds the extra pets people adopt.

Read [CONTRIBUTING.md](CONTRIBUTING.md) before you change code. It covers setup, the layout, the checks, the committed bundles, code style and the commit format. [RELEASING.md](RELEASING.md) covers releases.

## Checks

- Run `bun run lint`, `bun run format:check`, `bun run typecheck` and `bun test` before you call a change done. `bun run format` fixes most lint and format failures.
- Rebuild the bundle of every harness you changed with its `build:*` script, as CONTRIBUTING.md lists. A change in `packages/core` reaches all four bundles and the site, so rebuild all four and run `bun run build:site`.

## Testing in a real agent

- Prove each change to `harnesses/` or `packages/core` in the real agent with the `verify` skill (`.claude/skills/verify`). The tests can't show the strip.
- Back up `~/.agent-pets/` and `~/.claude/settings.json` before you test, and restore them byte for byte afterwards. They hold the user's real pets and settings. The `verify` skill does both.
- Run Pi, omp, Kilo and OpenCode with a scratch home or config, as the `verify` skill does, so the user's `~/.pi`, `~/.omp`, `~/.config/kilo` and global OpenCode config stay untouched.
- Keep the pet art and sizes as they are.

## Docs

- Put notes meant only for the user in `docs/`, which is gitignored.
- Check every number or behavior a doc states against the code before you write it.

## Gotchas

- Tell Pi and omp apart with `CONFIG_DIR_NAME === '.omp'`, as `harnesses/pi/src/index.ts` does. They share one package, `@agent-pets/pi`, and each keeps its own pets file.
- Look for each agent's pets in `~/.agent-pets/<agent>/pets.json`, where `<agent>` is `claude-code`, `opencode`, `kilo`, `pi` or `omp`. `rosterPathFor` in `packages/core/src/runtime.ts` builds the path.
- Look for adopted pets in `~/.agent-pets/library/<id>/`, shared by every agent. `sharedLibrary` in `packages/core/src/sharedLibrary.ts` reads and writes it, and a folder without its `.stamp` file is ignored.
- Start site work from `site/PRODUCT.md` and `site/DESIGN.md`.
- Read [library/AGENTS.md](library/AGENTS.md) before you change anything in `library/`, the pets people adopt. It has its own checks, CI and `verify-library` skill.
