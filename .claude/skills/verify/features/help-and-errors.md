# Help and errors

`/pet help` lists every command with a one-line description, aligned in columns. Bad input prints the error and the short usage list. Both appear under the command in the transcript and are never sent to the model.

## Sub-features

- `help-list`: `/pet help`, and a bare `/pet`, show `Pet commands:` and 7 usage rows with descriptions, without listing `/pet help` itself.
- `help-hint`: typing `/pet ` shows the argument hint `spawn | rename | remove | list | ball | hide | show | force-image | help`.
- `help-errors`: unknown verbs and kinds print the error plus usage. Examples: `/pet dance` gives `Unknown command "dance".`, and `/pet spawn fox` gives `Pick a kind: cat, duck, crab, dog.`.

## How to get to it (user POV)

- Type `/pet help`, or start typing `/pet ` to see the hint.
- OpenCode: type `/pet help`. The usage list opens in a dialog, and Escape closes it. Typing `/pet` shows OpenCode's slash menu entry for the command.

## Driving it with Rex

Preconditions: any mode.

- **Help:** `bin/send.sh "$RUN" "/pet help"`. The capture shows `❯ /pet help`, then `⎿  agent-pets: Pet commands:` and 7 aligned rows.
- **Hint:** `rex send -b "$(cat "$RUN/block")" "/pet "`, wait 1 second, then `rex capture`. The prompt line shows the hint. Clear it with `rex send-key -b "$(cat "$RUN/block")" ctrl+u`.
- **Errors:** `bin/send.sh "$RUN" "/pet spawn fox"`. The capture shows `Pick a kind: cat, duck, crab, dog.` followed by the usage rows.

### OpenCode

- **Help:** `bin/send.sh "$RUN" "/pet help"`. The capture shows a dialog with the usage rows and `esc` at its top right. `bin/dismiss.sh "$RUN"` closes it.
- **Errors:** `bin/send.sh "$RUN" "/pet spawn fox"`. The capture shows `Pick a kind: cat, duck, crab, dog.`, in a dialog or a toast. Say which one you saw.
- **Slash menu:** `rex send -b "$(cat "$RUN/block")" "/pet"`, wait 1 second, `rex capture`. The menu lists `/pet  Your pets [spawn|rename|remove|list|ball|hide|show|help]`, the same bracket style as `/goal` and `/review`. The prompt footer under it still ends in `shift+tab agents  ctrl+p commands`. Check both at about 80 columns: the description column shows at most 57 characters at any width. Clear it with `rex send-key -b "$(cat "$RUN/block")" ctrl+u`.

### Pi

- **Help:** `bin/send.sh "$RUN" "/pet help"` shows ` Pet commands:` and 6 aligned rows in the chat.
- **Errors:** `bin/send.sh "$RUN" "/pet spawn fox"` shows ` Pick a kind: cat, duck, crab, dog.` and the usage rows.
- **Completion menu:** `rex send -b "$(cat "$RUN/block")" "/pet "`, wait 1.5 seconds, `rex capture`. A list under the prompt box shows `spawn [cat|duck|crab|dog] [name]`, `rename <name> <new name>`, `remove <name>`, `list`, `ball` with descriptions and `(1/8)`. Enter submits only once a full subcommand is typed. Clear with `ctrl+u`.
- **Argument menu:** typed one character at a time with `rex send`, `/pet spawn c` lists `cat` and `crab`, `/pet spawn d` lists `duck` and `dog`; `/pet remove M` lists the pets whose names start with `M`. Enter or Tab fills in the highlighted value and does not submit; a second Enter runs the command. A value typed in full shows no menu, so Enter submits at once.
- **Usage row:** after `/pet spawn ` (subcommand plus a space), a dim row under the prompt box shows `/pet spawn [cat|duck|crab|dog] [name]` until the command is sent or the text changes away from `/pet spawn`. Subcommands without arguments (`list`, `ball`, `hide`, `show`, `help`) show no row. `rex capture --format=html` shows the row with `opacity: 0.5`.
- **Unknown verb:** `/pet force-image` gives `Unknown command "force-image".`

### Kilo

- **Help:** `bin/send.sh "$RUN" "/pet help"` opens a dialog titled `/pet` with `Pet commands:` and the usage rows, with `esc` at its top right. `bin/dismiss.sh "$RUN"` closes it.
- **Errors:** `bin/send.sh "$RUN" "/pet spawn fox"` shows `Pick a kind: cat, duck, crab, dog.` and the usage rows in a dialog.
- **Slash menu:** `rex send -b "$(cat "$RUN/block")" "/pet"`, wait 1 second. Kilo's autocomplete lists `/pet`. Enter then opens the plugin's menu of subcommands (Escape closes it), which is the menu path, not the typed path.
- **Usage row:** send `/pet`, then a space, then `spawn ` as three `rex send` calls, wait 1 second, `rex capture`. The prompt's model row shows `/pet spawn [cat|duck|crab|dog] [name]` at its right edge. Subcommands without arguments show no row. Clear with `ctrl+u`.
- **Proof it is not a prompt:** `grep -c /pet "$RUN/mock/requests.jsonl"` prints `0` after any of these. `bin/doctor.sh` checks it.

### omp

- **Help:** `bin/send.sh "$RUN" "/pet help"` shows ` Pet commands:` and 6 aligned rows in the chat, same as Pi. A bare `/pet` then Enter prints the same rows.
- **Errors:** `bin/send.sh "$RUN" "/pet spawn fox"` shows ` Pick a kind: cat, duck, crab, dog.` and the usage rows.
- **Completion menu:** `rex send -b "$(cat "$RUN/block")" "/pet "`, wait 1.5 seconds, `rex capture`. A list under the prompt box shows the subcommands with their argument text and descriptions. It is the same menu as Pi's, drawn by omp. A complete command submits with one Enter, while a partial one (`/pet li`) only fills in `/pet list` and needs a second Enter. Clear with `ctrl+u`.
- **Unknown verb:** `/pet force-image` gives `Unknown command "force-image".`
- **Proof it is not a prompt:** `bin/doctor.sh "$RUN"` says `mock model saw 0 typed /pet requests`. A plain `grep -c /pet "$RUN/mock/requests.jsonl"` is not a valid check on omp, because its startup requests quote the repo's skill descriptions, which mention `/pet`.

## Gotchas

- Claude Code adds `agent-pets:` before the first output line. That's why help starts with a header row, which keeps the columns aligned.
- Check `isTextDisplayOnly` behaviour by reading the transcript. The model-request side can't be seen from the terminal.
