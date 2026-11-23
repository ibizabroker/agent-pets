# Roster commands

Users own up to 3 pets, kept in `~/.agent-pets/pets.json` and shared by every Claude Code session. Kinds are cat, duck and crab. Names are free-form, or drawn at random from a 50-name list.

## Sub-features

- `roster-first-run`: with no pets file, the first session creates one pet of a random kind with a random name.
- `roster-spawn`: `/pet spawn [cat|duck|crab] [name]`. The kind is random when left out, and the name is random when left out.
- `roster-rename`: `/pet rename <name> <new name>`.
- `roster-remove`: `/pet remove <name>`.
- `roster-list`: `/pet list` prints `Your pets (N of 3):` and one `<emoji> <name> · <kind>` line per pet.
- `roster-limits`: a 4th spawn is refused, and duplicate names are refused.
- `roster-legacy`: an old file with kinds `mochi`/`squeaky`/`cherry` loads as cat, duck and crab with the names kept.

## How to get to it (user POV)

- Type `/pet` commands at the Claude Code prompt.
- First run: start Claude Code with no `~/.agent-pets/pets.json`.

## Driving it with Rex

Preconditions: block mode is easiest to read: `bin/launch.sh block`.

- **First run:** `bin/launch.sh block --fresh-roster`. Then `cat ~/.agent-pets/pets.json` shows exactly one pet with a kind from `cat|duck|crab`, and the strip shows one pet.
- **Spawn with nothing:** `bin/send.sh "$RUN" "/pet spawn"`. A toast `<Name> joined the strip.` appears, and the file gains a pet of some kind.
- **Spawn named:** `bin/send.sh "$RUN" "/pet spawn duck Quackers"`. The toast says `Quackers joined the strip.`.
- **List:** `bin/send.sh "$RUN" "/pet list"`. The capture shows `⎿  agent-pets: Your pets (N of 3):` with one line per pet.
- **Rename:** `bin/send.sh "$RUN" "/pet rename Quackers Sir Quacks"`, then `/pet list` shows the new name.
- **Remove:** `bin/send.sh "$RUN" "/pet remove Sir Quacks"`. The pet leaves the strip and the file.
- **Limit:** with 3 pets, `/pet spawn` reports that you already have 3 pets.

## Gotchas

- The user's roster is often already full (3 pets). Remove one first, or use `--fresh-roster`. Cleanup restores it either way.
- Names never show beside the pet, only in toasts and `/pet list`.
- Toasts disappear after about 4 seconds. Capture right away (the default `send.sh` wait is 2 seconds).
- Other open Claude Code sessions see roster changes within about 2 seconds, until cleanup restores the file.
