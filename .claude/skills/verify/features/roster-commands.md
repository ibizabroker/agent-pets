# Roster commands

Users own up to 3 pets, kept in `~/.agent-pets/claude-code/pets.json` and shared by every Claude Code session. Each other harness keeps its own roster in `~/.agent-pets/<harness>/pets.json`. Kinds are cat, duck, crab and dog. Names are free-form, or drawn at random from a 50-name list.

## Sub-features

- `roster-first-run`: with no pets file, the first session creates one pet of a random kind with a random name.
- `roster-add`: `/pet add [cat|duck|crab|dog] [name]`. The kind is random when left out, and the name is random when left out.
- `roster-rename`: `/pet rename <name> <new name>`.
- `roster-remove`: `/pet remove <name>`.
- `roster-list`: `/pet list` prints `Your pets (N of 3):` and one `<emoji> <name> · <kind>` line per pet.
- `roster-limits`: a 4th add is refused, and duplicate names are refused.
- `roster-legacy`: an old file with kinds `mochi`/`squeaky`/`cherry` loads as cat, duck and crab with the names kept.

## How to get to it (user POV)

- Type `/pet` commands at the Claude Code prompt, or at the OpenCode prompt (they are slash commands there too).
- First run: start Claude Code with no `~/.agent-pets/claude-code/pets.json`.

## Driving it with Rex

Preconditions: block mode is easiest to read: `bin/launch.sh block`.

- **First run:** `bin/launch.sh block --fresh-roster`. Then `cat ~/.agent-pets/claude-code/pets.json` shows exactly one pet with a kind from `cat|duck|crab|dog`, and the strip shows one pet.
- **Add with nothing:** `bin/send.sh "$RUN" "/pet add"`. A toast `<Name> joined the strip.` appears, and the file gains a pet of some kind.
- **Add named:** `bin/send.sh "$RUN" "/pet add duck Quackers"`. The toast says `Quackers joined the strip.`.
- **List:** `bin/send.sh "$RUN" "/pet list"`. The capture shows `⎿  agent-pets: Your pets (N of 3):` with one line per pet.
- **Rename:** `bin/send.sh "$RUN" "/pet rename Quackers Sir Quacks"`, then `/pet list` shows the new name.
- **Remove:** `bin/send.sh "$RUN" "/pet remove Sir Quacks"`. The pet leaves the strip and the file.
- **Limit:** with 3 pets, `/pet add` reports that you already have 3 pets.

### OpenCode

Launch with `bin/launch.sh opencode` (add `--fresh-roster` for the first run). The commands are the same and `bin/send.sh` sends them the same way.

- **Add:** `bin/send.sh "$RUN" "/pet add duck Quackers"`. A toast `Quackers joined the strip.` shows in the capture, and `~/.agent-pets/claude-code/pets.json` gains the pet.
- **List:** `bin/send.sh "$RUN" "/pet list"`. A dialog opens with `Your pets (N of 3):` and one line per pet, in the capture. Close it with `bin/dismiss.sh "$RUN"`.
- **Rename, remove, limit:** as above. Results are toasts, and the pets file changes.

### Pi

Launch with `bin/launch.sh pi block` (add `--fresh-roster` for the first run). Replies are grey notify blocks in the chat, so add, list, remove and the limit message all read from the capture `send.sh` saves.

- **Add:** `bin/send.sh "$RUN" "/pet add duck Quackers"` gives ` Quackers joined the strip.` and the file gains the pet.
- **List:** ` Your pets (3 of 3):` then ` 🦆 Sesame · duck` lines.
- **Remove:** ` Pretzel wandered off.`
- **Limit:** ` You already have 3 pets. Remove one first.` The roster is often full, so a first add is refused. Remove one first.

### Kilo

Launch with `bin/launch.sh kilo block`. The roster is `$RUN/home/.agent-pets/kilo/pets.json`, empty at launch, so the first-run pet exists and the 3-pet limit takes two adds to reach. `bin/send.sh` sends `/pet`, a space and the arguments separately, then Enter.

- **Add:** `bin/send.sh "$RUN" "/pet add duck Quackers"`. The toast `Quackers joined the strip.` shows in the capture, and the scratch roster gains the pet.
- **List:** `bin/send.sh "$RUN" "/pet list"` opens a dialog titled `/pet` with `Your pets (N of 3):` and `🦆 Quackers · duck` lines. `bin/dismiss.sh "$RUN"` closes it.
- **Rename, remove, limit:** toasts, for example `Quackers is now Sir Quacks.`. The pets file changes. A 4th add gives `You already have 3 pets. Remove one first.` and an unknown name gives `No pet named Pinchy.`, both in the dialog.
- **Menu path:** a bare `/pet` opens a pick list of subcommands instead of running one. Typed `/pet <verb> ...` is the path every other harness has.

### omp

Launch with `bin/launch.sh omp block`. The roster is `$RUN/home/.agent-pets/omp/pets.json`, empty at launch, so the first-run pet exists and the 3-pet limit takes two adds to reach. Replies are grey notify blocks in the chat, as on Pi, so read them from the capture `send.sh` saves.

- **Add:** `bin/send.sh "$RUN" "/pet add duck Quackers"` gives ` Quackers joined the strip.` and the scratch roster gains the pet.
- **List:** ` Your pets (2 of 3):` then ` 🦆 Cookie · duck` lines.
- **Rename:** ` Quackers is now Sir Quacks.`
- **Remove:** ` Sir Quacks wandered off.` A name with a space, such as `Sir Quacks`, is typed in full.
- **Limit:** ` You already have 3 pets. Remove one first.`

## Gotchas

- Pi blocks stay in the chat. A reply from several commands ago is still on screen, so check the newest block at the bottom.
- The user's roster is often already full (3 pets). Remove one first, or use `--fresh-roster`. Cleanup restores it either way.
- OpenCode's `list` is a dialog, not a transcript line. It is gone after Escape, so read it from the capture `send.sh` saved.
- Names never show beside the pet, only in toasts and `/pet list`.
- Toasts disappear after about 4 seconds. Capture right away (the default `send.sh` wait is 2 seconds).
- Other open Claude Code sessions see roster changes within about 2 seconds, until cleanup restores the file.
