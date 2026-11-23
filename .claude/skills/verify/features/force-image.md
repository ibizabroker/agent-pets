# Force image

Claude Code only. OpenCode picks pictures from the terminal's reported kitty support by itself, and Pi has no picture mode yet, so neither has `/pet force-image`; typing it gives `Unknown command "force-image".`

`/pet force-image [on|off]` turns Claude Code's `CLAUDE_CODE_FORCE_TERMINAL_IMAGES` on or off in `~/.claude/settings.json`, so terminals that Claude Code doesn't detect, like Rex, show picture pets. The flag is only read at startup, so the command types `/restart` into the prompt box for the user to confirm with Enter.

## Sub-features

- `force-on`: in a kitty-graphics terminal (rex, ghostty, kitty, WezTerm, iTerm.app), `on` writes `env.CLAUDE_CODE_FORCE_TERMINAL_IMAGES: "1"`, keeping every other settings key.
- `force-off`: removes the key, and removes `env` when it ends up empty.
- `force-prefill`: when the requested mode differs from this session's startup mode, the log says `Press Enter to restart Claude Code and apply it.` and the prompt box holds `/restart`.
- `force-same`: when it matches, the log says `Image mode is already on|off.` and nothing is filled.
- `force-refuse`: outside the kitty-graphics list, `on` is refused with a reason.
- `force-tip`: in Rex without the flag, a one-time line suggests the command.

## How to get to it (user POV)

- Type `/pet force-image`, `/pet force-image on` or `/pet force-image off`, then press Enter on the prefilled `/restart`.

## Driving it with Rex

Preconditions: this feature writes the real settings file. `launch.sh` backed it up and `cleanup.sh` restores it. Launch with `bin/launch.sh block` so the session starts without the flag.

- **On:** `bin/send.sh "$RUN" "/pet force-image"`. The capture shows `Image mode is on. Press Enter to restart` and the prompt line `❯ /restart`. `grep FORCE ~/.claude/settings.json` shows `"1"`.
- **Restart:** `rex send-key -b "$(cat "$RUN/block")" enter`, wait 15 seconds. The session restarts.
- **Off:** `bin/send.sh "$RUN" "/pet force-image off"`. The capture shows `Image mode is off.` and `❯ /restart`. The settings file no longer has the key.
- **Same mode:** in a session started with the flag (`bin/launch.sh picture`), `/pet force-image` logs `Image mode is already on.` and the prompt stays empty.

## Gotchas

- After the prefilled restart, the session keeps its `--settings` override from `launch.sh`, so the draw mode after restart follows the override, not the settings file. To see the mode change itself, prove it through the settings file contents, or start a session without `launch.sh`'s override and clean up by hand.
- Claude Code refuses a `/restart` run by a plugin. The prefill is the designed path, so don't treat the missing auto-restart as a bug.
- The user's settings may already hold the flag. `force-same` then applies in picture sessions.
