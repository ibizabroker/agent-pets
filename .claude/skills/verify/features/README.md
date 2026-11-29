# agent-pets verification map

The maintained source for verifying what a user sees from the agent-pets mod in Claude Code, OpenCode, Pi, Kilo and omp. Read this first, then use the matching feature file. Each file has a Claude Code recipe and, where they differ, an OpenCode, a Pi, a Kilo and an omp recipe.

## Baseline preconditions

- Inside a Rex pane, with `rex` and `bun` on `PATH`, plus `claude` (logged in), `opencode` (v2.3.2), `pi` (1.6.0), `kilo` (7.8.32) or `omp` (19.1.1).
- `bin/launch.sh [claude] <block|picture>`, `bin/launch.sh opencode`, `bin/launch.sh pi block`, `bin/launch.sh kilo block` or `bin/launch.sh omp block` started this run, and `bin/doctor.sh "$RUN"` passes.
- The roster is whatever the user has. A recipe that needs a known roster says so, and uses `--fresh-roster` or `/pet remove` (restored by cleanup).
- Never drive a Claude Code, OpenCode, Pi, Kilo or omp session this run did not start.

## Driving conventions

- Type commands exactly as written, with `bin/send.sh "$RUN" "<command>"`.
- The roster holds at most 3 pets. Remove one before adding another when it's full.
- Read the strip with `bin/strip.sh`, and the mode with `bin/strip.sh --kind`.
- On Kilo and omp the roster is scratch (`$RUN/home/.agent-pets/<harness>/pets.json`) and starts empty, so read side effects there, not in `~/.agent-pets`.
- On OpenCode and Kilo, `/pet help` and `/pet list` open a dialog. `bin/send.sh` closes it before the next command, and `bin/dismiss.sh "$RUN"` closes it by hand.

## Proof and skip reporting

- Keep the per-command capture files, and name the feature ID with each.
- On Kilo and omp, `bin/doctor.sh "$RUN"` at the end must still say `mock model saw 0 ... /pet requests`.
- Roster changes also need the harness's `~/.agent-pets/<harness>/pets.json` contents read before cleanup.
- Report a path you couldn't reach with the command tried and the unmet precondition. Do not report it as verified through a different path.

## Features

- [pet-strip.md](pet-strip.md): pets draw and move under the hint line, in picture or block mode.
- [roster-commands.md](roster-commands.md): add, rename, remove and list, plus the first-run pet.
- [ball.md](ball.md): `/pet ball` and pets chasing and playing.
- [help-and-errors.md](help-and-errors.md): `/pet help`, the slash-menu hint and bad input.
- [force-image.md](force-image.md): `/pet force-image [on|off]` and the `/restart` prefill. Claude Code only.

Pi, Kilo and omp have the same `/pet` commands except `force-image`.
