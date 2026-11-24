# Pet strip

Pets live in a 2-row strip directly under the `⏵⏵ auto mode on (shift+tab to cycle)` line. They walk, turn, sit, play and fall asleep, and never cover Claude Code's own UI. Terminals that draw kitty graphics show PNG pets. Every other terminal shows block-character pets in the same 5×2-cell box.

## Sub-features

- `strip-picture`: PNG pets in picture mode (Ghostty, kitty, or Rex with the force flag).
- `strip-block`: block-character pets everywhere else.
- `strip-motion`: pets walk both ways and reach both edges, and the frames change without flicker.
- `strip-overlap`: overlapping pets are composited, so both stay visible.
- `strip-sleep`: after 3 minutes with no prompt, tool call or turn, pets sleep (`z`/`zZ` glyphs).
- `strip-hide`: `/pet hide` empties the strip, `/pet show` brings it back.
- `strip-narrow`: below 40 columns the strip is hidden.

## How to get to it (user POV)

- Start Claude Code with the mod installed. The strip appears under the hint line at once.
- Start OpenCode with the plugin installed. The strip appears in the last 2 rows of the screen, below the prompt footer, on the home screen and inside a session.
- `/pet hide` and `/pet show`.

## Driving it with Rex

Preconditions: at least one pet in the roster.

- **Picture mode:** `bin/launch.sh picture`, then `bin/strip.sh "$RUN" --kind` prints `picture`.
- **Block mode:** `bin/launch.sh block`, then `--kind` prints `block`. `bin/strip.sh "$RUN"` shows recognizable pets, such as the cat's `▖▗` and `••` or the crab's `ʘ ʘ`.
- **Motion:** run `bin/strip.sh "$RUN"` 5 times, 1 second apart. Column positions change, and a left-walking pet is mirrored: the cat's eyes `••` sit on the left of its head.
- **Overlap:** wait until two pets share columns, which is easiest after `/pet ball` (see ball.md). Both pets' glyphs appear in the shared columns, and neither is erased.
- **Hide and show:** `bin/send.sh "$RUN" "/pet hide"`, then `strip.sh --kind` prints `empty`. `bin/send.sh "$RUN" "/pet show"` brings the pets back.
- **Sleep:** send nothing for more than 3 minutes, then `strip.sh` shows `z` glyphs and closed-eye frames. This is slow, so do it only when sleep is in scope.

### OpenCode

- **Launch, block:** `bin/launch.sh opencode block`, then `bin/doctor.sh "$RUN"`. `bin/strip.sh "$RUN"` prints the last 2 non-empty rows, and `--kind` prints `block`.
- **Launch, picture:** `bin/launch.sh opencode`. In Rex the plugin draws PNG pets, which `rex capture` cannot see (`--kind` prints `empty`). A person must look: the pets have no box of the terminal's own background colour behind them.
- **Placement:** `rex capture -b "$(cat "$RUN/block")"` shows the strip under the `ctrl+p commands` footer, with the prompt box above it untouched.
- **Motion, overlap, hide and show:** the same as above, with `bin/send.sh "$RUN" "/pet hide"` and `"/pet show"`.
- **Colours:** `rex capture --format=html -b "$(cat "$RUN/block")"` keeps the exact cell colours.

### Pi

- **Launch, block:** `bin/launch.sh pi block`, then `bin/doctor.sh "$RUN"`. `bin/strip.sh "$RUN"` prints the 2 rows under the footer, and `--kind` prints `block`.
- **Placement:** `rex capture` shows the prompt box (two rule lines), the footer (cwd line, `0.0%/0 (auto)` line), then the 2 strip rows as the last rows of the screen. If the strip sits between the prompt box and the footer instead, the extension did not find Pi's built-in footer and fell back to a widget.
- **Hide and show:** `/pet hide` gives `Pets hidden. /pet show brings them back.`, `--kind` prints `empty`. `/pet show` gives `Pets are back.`
- **Picture:** `bin/launch.sh pi` in a kitty-graphics terminal (Rex needs no flag). `rex capture` cannot see the pictures, so `--kind` prints `empty`. Prove them from `$RUN/write.log`. Each upload follows a `\x1b[<rows-1>;1H` cursor move, which is the second-to-last row of the pane. `grep -ao 'a=T' "$RUN/write.log" | wc -l` grows while pets move and stops after `/pet hide` (the log has no newlines, so `grep -c` always says 1), and every id that stops drawing gets an `a=d,d=I,i=<id>` delete. While another extension's overlay is open the strip falls back to block rows. A person must look for the final word on size and transparency.

### Kilo

- **Launch, block:** `bin/launch.sh kilo block`, then `bin/doctor.sh "$RUN"`. `bin/strip.sh "$RUN"` prints the last 2 non-empty rows below the `ctrl+p commands` footer, and `--kind` prints `block`.
- **Placement:** on the home screen the strip sits below the cwd and version line. In a session (send any prompt, for example `hello there`, so the mock model answers) it sits under the footer, with one blank row between. The prompt box above is untouched.
- **Hide and show:** `/pet hide` gives `empty` on both screens and returns the rows to Kilo's layout. `/pet show` brings the pets back.
- **Picture:** `bin/launch.sh kilo --raw`. Text captures show the strip rows blank (`--kind` prints `empty`). Prove the pictures from `$RUN/raw.log` with `.audit/tools/placements.py`: placements at the strip rows with `peak=255`, `peak=105` while a dialog or the `/pet` menu is open (dimmed, not hidden), and `255` again after Escape. A person must look for the final word on size and transparency.

### omp

- **Launch, block:** `bin/launch.sh omp block`, then `bin/doctor.sh "$RUN"`. `bin/strip.sh "$RUN"` prints the 2 rows under the `╰─` row, and `--kind` prints `block`.
- **Placement:** `rex capture` shows omp's status line (`π > ⬢ Echo Mock > ...`), the prompt box's `╰─` row (with `⇧⇥ to change thinking effort` at its right), then the 2 strip rows as the last rows of the screen. The strip is a `belowEditor` widget. omp's `setFooter` does nothing, so unlike Pi it never replaces a footer. A grey predicted message after `╰─` (see SKILL.md) is not the strip.
- **Hide and show:** `/pet hide` gives ` Pets hidden. /pet show brings them back.` and `--kind` prints `empty`. `/pet show` gives ` Pets are back.`
- **Picture:** `bin/launch.sh omp`. `rex capture` cannot see the pictures, so `--kind` prints `empty`. Prove them from `$RUN/write.log`: `grep -ao 'a=T' "$RUN/write.log" | wc -l` grows while pets move and stays flat after `/pet hide`, and `grep -ao 'a=d,d=I,i=[0-9]*' "$RUN/write.log" | tail` shows the deletes. A person must look for the final word on size and transparency.
- **Sleep:** omp never emits Pi's `agent_settled`, so until the Pi extension also ends activity on `agent_end` the pets stay awake after the first prompt. Send one prompt (`hello there`) and wait more than 3 minutes to check that they fall asleep. This is slow, so do it only when sleep is in scope.

## Gotchas

- On Kilo `strip.sh` reads below the footer, so it needs the footer visible. Under a modal dialog the footer is covered and the reading is meaningless, so close it first.
- Kilo's session route keeps one blank row at the bottom of the screen when the strip is hidden, and the strip itself is the last 2 rows.

- On omp the `/pet ` completion menu opens between the prompt box and the strip while you type, and `strip.sh` then reads the menu rows. Clear it with `rex send-key -b "$(cat "$RUN/block")" ctrl+u` first.
- On Pi the `/pet ` completion menu opens between the prompt box and the footer while you type, and the strip stays at the bottom. Clear the menu with `rex send-key -b "$(cat "$RUN/block")" ctrl+u`.
- `rex capture` shows glyphs, not pixels. Use `bun tools/fallback-gallery.ts OUT.png` and Read it for a claim about how block art looks.
- Picture mode in Rex needs the force flag. `launch.sh picture` sets it for that session only.
- Flicker can't be seen in text captures. For Ghostty, `tools/flicker.sh` takes rapid screenshots. Rex has no equivalent here, so say flicker was not checked.
- On OpenCode the strip is the last 2 non-empty rows of the screen. A dialog or a second plugin that appends below the strip would move it, so read it with `strip.sh` after `dismiss.sh`.
- The strip redraws on resize. A narrow pane (`rex run --ratio` too small) can push it under 40 columns.
