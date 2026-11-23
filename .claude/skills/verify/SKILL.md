---
name: verify
description: Drive the agent-pets Claude Code mod in a real Claude Code session inside a Rex pane, exercise /pet commands and the pet strip, and capture terminal evidence. Use to prove any change to harnesses/claude-code or packages/core works on the real surface, in picture mode or block mode, before calling it done.
---

# Verify agent-pets in Claude Code

The product is a Claude Code mod (`harnesses/claude-code`). Users see pets walk in a 2-row strip under the prompt's `⏵⏵ auto mode on (shift+tab to cycle)` line, and manage them with `/pet` commands. Verification means launching real Claude Code with this checkout's mod, typing commands as a user would, and reading the screen.

Requirements: run inside a Rex terminal (`$REX_BLOCK` set), with `rex`, `bun` and `claude` on `PATH`, and Claude Code logged in. Every helper below is in `bin/` next to this file. Run them from the repo root.

## Isolation: the user's real files

The mod reads and writes `~/.agent-pets/pets.json` (the roster every session shares), and `/pet force-image` writes `~/.claude/settings.json`. These are the user's real data. There is no way to point the mod at a scratch copy.

- `launch.sh` copies both into the run's `backup/` before starting. `cleanup.sh` restores them and proves it with `cmp`.
- Always run `cleanup.sh`, including after a failed attempt.
- Run one verification at a time. Two runs would back up each other's changes.
- Claude Code sessions the user has open also read the roster, so roster changes show up in their sessions until cleanup.

## Launch

```sh
.claude/skills/verify/bin/launch.sh block            # block-character pets (what non-image terminals show)
.claude/skills/verify/bin/launch.sh picture          # PNG pets (kitty graphics, as with /pet force-image)
.claude/skills/verify/bin/launch.sh block --fresh-roster   # also delete pets.json first, to test the first run
```

It rebuilds `hooks/register.js`, backs up the two files, opens a pane below yours running `claude --plugin-dir <repo>/harnesses/claude-code`, and waits for the prompt. It prints `RUN=<dir> BLOCK=<id>`. Keep the `RUN` dir; every other helper takes it.

- Mode is forced per session with `--settings '{"env":{"CLAUDE_CODE_FORCE_TERMINAL_IMAGES":"0|1"}}'`, so the user's settings file is not touched.
- Ready means the `shift+tab` hint line is on screen. Give the strip about 2 seconds more to draw.

## Doctor

```sh
.claude/skills/verify/bin/doctor.sh "$RUN"
```

It is read-only. It checks that the pane is alive, the Claude Code banner and prompt are up, and the transcript has no `agent-pets` error, failed or skipped line. It then prints the draw mode: `picture`, `block` or `empty`. Run it first, and again whenever the screen looks wrong.

## Drive

```sh
.claude/skills/verify/bin/send.sh "$RUN" "/pet list"        # type, Enter, wait 2 s, save screen to $RUN/NN-<slug>.txt
.claude/skills/verify/bin/send.sh "$RUN" "/pet ball" 4      # optional wait seconds
.claude/skills/verify/bin/strip.sh "$RUN"                   # print the 2 strip rows
.claude/skills/verify/bin/strip.sh "$RUN" --kind            # picture | block | empty
rex capture -b "$(cat "$RUN/block")"                        # full screen, any time
```

How things read in a capture:
- **Block pets** are quadrant and eighth-block glyphs. The cat is `▖▗` ears and `••` eyes, the duck is `▟•▄` head and beak, and the crab is `ʘ ʘ` eyes between `▙ ▟` claws.
- **Picture pets** are kitty placeholder cells: U+10EEEE followed by combining marks.
- **Command output** (`list`, `help`, errors) appears under the command as `⎿  agent-pets: ...` and is never sent to the model.
- **Confirmations** (spawn, rename, remove, ball) are toasts in the top-right box, for example `│ Biscuit joined the strip. │`. `rex capture` shows them while they're up, for about 4 seconds.

Feature recipes are in `features/README.md`.

## Evidence

Everything goes in `$RUN`, which is `.audit/verify/<timestamp>/` (gitignored):
- `NN-<command>.txt` is one screen capture per command sent.
- `block` and `mode` record the pane and the draw mode.
- `backup/` holds the user's files from before the run.

A proof needs:
- **The action and the result.** Keep the capture after each command, not only the last.
- **The side effect.** For roster commands, read `~/.agent-pets/pets.json` before cleanup and quote the relevant part. For force-image, quote the settings file.
- **The draw mode.** Run `strip.sh --kind` for any rendering claim.
- **A pixel check for visual claims.** `rex capture` is text: it proves which glyphs and colours were sent, not how Rex painted them. For a claim about the look, say it was checked by glyphs only, or render cells with `bun tools/fallback-gallery.ts OUT.png` and Read the PNG.

## Cleanup

```sh
.claude/skills/verify/bin/cleanup.sh "$RUN"
```

It closes only the pane this run opened (double Ctrl-C, then `rex block close`), restores `pets.json` and `settings.json` from `$RUN/backup`, and prints `ok ... restored` or `FAIL`. If `pets.json` didn't exist before the run, it removes it again. The evidence stays in `$RUN`. A `FAIL` line means the user's file differs from the backup: stop and report it.
