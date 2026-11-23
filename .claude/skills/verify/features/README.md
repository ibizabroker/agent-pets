# agent-pets verification map

The maintained source for verifying what a user sees from the agent-pets mod in Claude Code. Read this first, then use the matching feature file.

## Baseline preconditions

- Inside a Rex pane, with `rex`, `bun` and `claude` on `PATH` and Claude Code logged in.
- `bin/launch.sh <block|picture>` started this run, and `bin/doctor.sh "$RUN"` passes.
- The roster is whatever the user has. A recipe that needs a known roster says so, and uses `--fresh-roster` or `/pet remove` (restored by cleanup).
- Never drive a Claude Code session this run did not start.

## Driving conventions

- Type commands exactly as written, with `bin/send.sh "$RUN" "<command>"`.
- The roster holds at most 3 pets. Remove one before a spawn when it's full.
- Read the strip with `bin/strip.sh`, and the mode with `bin/strip.sh --kind`.

## Proof and skip reporting

- Keep the per-command capture files, and name the feature ID with each.
- Roster changes also need the `~/.agent-pets/pets.json` contents read before cleanup.
- Report a path you couldn't reach with the command tried and the unmet precondition. Do not report it as verified through a different path.

## Features

- [pet-strip.md](pet-strip.md): pets draw and move under the hint line, in picture or block mode.
- [roster-commands.md](roster-commands.md): spawn, rename, remove and list, plus the first-run pet.
- [ball.md](ball.md): `/pet ball` and pets chasing and playing.
- [help-and-errors.md](help-and-errors.md): `/pet help`, the slash-menu hint and bad input.
- [force-image.md](force-image.md): `/pet force-image [on|off]` and the `/restart` prefill.
