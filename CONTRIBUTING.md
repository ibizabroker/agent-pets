# Contributing

Thanks for helping. Bug reports, fixes and new ideas are all welcome. For anything bigger than a small fix, open an issue first so we can agree on the approach.

## Setup

You need [Bun](https://bun.sh) 1.4.3 or later.

```sh
git clone https://github.com/ibizabroker/agent-pets.git
cd agent-pets
bun install
```

To work on the demo site, run `bun run dev:site`.

## Layout

| Path                    | What it holds                                                                               |
| ----------------------- | ------------------------------------------------------------------------------------------- |
| `packages/core`         | The pets themselves: roster, commands, world simulation and drawing. Every harness uses it. |
| `packages/opentui`      | Shared code for the OpenTUI harnesses (OpenCode and Kilo).                                  |
| `packages/sprites`      | The pixel art source and the script that exports it.                                        |
| `harnesses/claude-code` | The Claude Code plugin.                                                                     |
| `harnesses/opencode`    | The OpenCode plugin, published as `@agent-pets/opencode`.                                   |
| `harnesses/kilo`        | The Kilo plugin, published as `@agent-pets/kilo`.                                           |
| `harnesses/pi`          | The Pi and omp extension, published as `@agent-pets/pi`.                                    |
| `library`               | The pets people adopt, and the scripts that build and check them. See `library/AGENTS.md`.  |
| `site`                  | The demo site at https://ibizabroker.github.io/agent-pets/.                                 |

## Checks

CI runs these on every pull request. Run them before you push:

```sh
bun run lint
bun run format:check
bun run typecheck
bun test
```

`bun run format` fixes most lint and format problems.

## Bundles

Each harness loads a built bundle, and the bundles are committed:

- `harnesses/claude-code/hooks/register.js`
- `harnesses/opencode/tui.js`
- `harnesses/kilo/tui.js`
- `harnesses/pi/agent-pets/index.js`

After you change `packages/` or a harness's `src/`, rebuild with `bun run build:claude`, `build:opencode`, `build:kilo` or `build:pi`, and commit the result. CI fails if a bundle is out of date.

The art in each harness's `art/` folder is generated. Don't edit it by hand. Change `packages/sprites` and run `bun run build:art`.

## Code style

- No comments in code. The lint rule `local/no-comments` enforces this, so say it with names and small functions instead.
- Always use braces on `if`, `for` and `while` bodies.
- Write tests for behaviour a user can see, next to the code, as `*.test.ts`.

## Trying a change in a real agent

Tests don't show you the strip. Before you open a pull request, run your change in the agent it affects:

- Claude Code: `claude --plugin-dir harnesses/claude-code`
- OpenCode: `OPENCODE_CLI_CONFIG_CONTENT='{"plugins":["'"$PWD"'/harnesses/opencode"]}' opencode`
- Kilo: add the full path of `harnesses/kilo` to the `plugin` list in Kilo's `tui.json`.
- Pi and omp: run `bun pm pack` in `harnesses/pi`, unpack the tarball outside the repo, then run `pi -e <folder>` or `omp -e <folder>`. Loaded from inside the repo, the extension picks up the repo's own copy of Pi.

If you use Claude Code in the Rex terminal, the project's `verify` skill (`.claude/skills/verify`) launches each agent in a scratch setup, sends `/pet` commands and reads the strip for you.

## Issues and pull requests

- For a bug, say which agent and terminal you use, what you typed and what you saw. A screenshot of the strip helps.
- Keep each pull request to one change, and each commit to one step that passes the checks.
- In the description, say what you changed and how you checked it.

### Commits

Commits follow [Conventional Commits](https://www.conventionalcommits.org): `type(scope): what changed`, written as a sentence in lower case.

```text
feat(core): let a pet chase the ball across the whole strip
fix(opencode): keep the strip in place when the prompt grows
```

Types: `feat`, `fix`, `style`, `refactor`, `docs`, `test`, `chore`.

Scopes: `core`, `sprites`, `claude-code`, `opencode`, `kilo`, `pi`, `library`, `site`, `release`.

Releases are covered in [RELEASING.md](RELEASING.md).
