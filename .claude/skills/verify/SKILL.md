---
name: verify
description: Drive the agent-pets mod in a real Claude Code, OpenCode, Pi, Kilo or oh-my-pi (omp) session inside a Rex pane, exercise /pet commands and the pet strip, and capture terminal evidence. Use to prove any change to harnesses/claude-code, harnesses/opencode, harnesses/pi (in Pi or omp), harnesses/kilo or packages/core works on the real surface before calling it done.
---

# Verify agent-pets in Claude Code, OpenCode, Pi, Kilo and omp

The product is a Claude Code mod (`harnesses/claude-code`). Users see pets walk in a 2-row strip under the prompt's `⏵⏵ auto mode on (shift+tab to cycle)` line, and manage them with `/pet` commands. Verification means launching real Claude Code with this checkout's mod, typing commands as a user would, and reading the screen.

The OpenCode harness (`harnesses/opencode`) is a TUI plugin. Its strip is the last 2 rows of the screen, below the prompt footer, and `/pet` is a slash command typed at the OpenCode prompt.

The Pi harness (`harnesses/pi`) is a Pi extension. Its strip is the last 2 rows of the screen, under Pi's own 2-row footer (cwd line, then a `0.0%/0 (auto)` stats line). The extension wraps the built-in footer with `setFooter`. If it cannot find that footer, the strip falls back to a `belowEditor` widget between the prompt box and the footer. `/pet` is a registered command typed at Pi's prompt, and its replies are grey notify blocks in the chat.

The Kilo harness (`harnesses/kilo`) is a TUI plugin for the Kilo CLI, a fork of OpenCode. Its strip is the last 2 rows of the screen, below Kilo's footer (`tab agents  ctrl+p commands`). A typed `/pet ...` is run by the plugin's Enter binding and never reaches the model. Picking `/pet` from the slash list or the palette opens a menu instead.

The oh-my-pi harness is the Pi extension again (`harnesses/pi`), run by `omp`, a Pi fork. Its strip is a `belowEditor` widget: the last 2 rows of the screen, directly under the prompt box (omp's status line is above the prompt in the default layout, so nothing sits under the strip). `/pet` is a registered command typed at omp's prompt, and its replies are grey notify blocks in the chat, as on Pi.

Requirements: run inside a Rex terminal (`$REX_BLOCK` set), with `rex` and `bun` on `PATH`, plus `claude` (logged in) for Claude Code, `opencode` (v2.3.2, no login needed) for OpenCode, `pi` (1.6.0, no login or model needed) for Pi, `kilo` (7.8.32, no login: a mock model stands in) for Kilo, from `PATH` or `KILO_BIN`, or `omp` (19.1.1, no login: the same mock model stands in) for oh-my-pi, from `PATH` or `OMP_BIN`. Every helper below is in `bin/` next to this file. Run them from the repo root.

## Isolation: the user's real files

Each harness reads and writes its own roster, `~/.agent-pets/<harness>/pets.json` (`claude-code`, `opencode`, `kilo`, `pi` or `omp`), which every session of that harness shares, and Claude Code's `/pet force-image` writes `~/.claude/settings.json`. OpenCode never touches the settings file, but `launch.sh` backs it up anyway. These are the user's real data. There is no way to point the mod at a scratch copy.

- `launch.sh` copies both into the run's `backup/` before starting. `cleanup.sh` restores them and proves it with `cmp`.
- Always run `cleanup.sh`, including after a failed attempt.
- Run one verification at a time. Two runs would back up each other's changes.
- Claude Code sessions the user has open also read the roster, so roster changes show up in their sessions until cleanup.
- Pi runs with `PI_CODING_AGENT_DIR=$RUN/pi-agent`, so `~/.pi` is never written, and with `-ne -e <repo>/harnesses/pi` (no other extensions, this one loaded by path). `launch.sh` runs `bun install` first when the checkout has no `node_modules`, which a fresh worktree lacks.
- Kilo runs with `HOME` and every `XDG_*_HOME` set to dirs inside `$RUN`, so the user's Kilo config, data and state (`~/.config/kilo`, `~/.local/share/kilo`, `~/.local/state/kilo`) are never written, and the user may have Kilo open elsewhere. Because `HOME` is scratch, the mod's roster is `$RUN/home/.agent-pets/kilo/pets.json`, always empty at launch (the first-run pet appears), and the real `~/.agent-pets/kilo/pets.json` is never opened for writing. `launch.sh` still copies it to `backup/`, and `cleanup.sh` proves it unchanged with `cmp`. `--fresh-roster` is refused on Kilo because it is the only mode. A mock model (`bin/mock-model.mjs`, a local OpenAI-compatible server) answers every prompt and logs each request to `$RUN/mock/requests.jsonl`, so no real model is called.
- omp runs under `env -i` (no API keys or user profile in its environment) with `HOME=$RUN/home` and `PI_CODING_AGENT_DIR=$RUN/home/.omp/agent`, so `~/.omp` and `~/.pi` are never written and the roster is `$RUN/home/.agent-pets/omp/pets.json`, empty at launch (the first-run pet appears). `--fresh-roster` is refused because it is the only mode. `launch.sh` writes `config.yml` with `setupVersion: 3`, which marks the 6-step first-run wizard (login, model, glyphs, composer, theme, updates) as done, and a `models.yml` whose only provider is `mock-model.mjs`, so no real model is called. omp ignores `TMPDIR` for its daemon socket and writes `/tmp/omp-<uid>/<hash>.sock` and `.sock.bind.lock`, shared with the user's own omp. A run leaves its pair behind, and cleanup leaves it alone. omp refuses a Bun older than 1.4.4 when run from npm, but the Homebrew `omp` binary carries its own runtime.
- OpenCode runs with `--standalone` (a private server) and its plugin comes from the `OPENCODE_CLI_CONFIG_CONTENT` env var of that one process. The user's global OpenCode config is never written.

## Launch

Pick the harness as the first word. It defaults to `claude`, so `launch.sh block` still works.

```sh
.claude/skills/verify/bin/launch.sh [claude] block            # block-character pets (what non-image terminals show)
.claude/skills/verify/bin/launch.sh picture          # PNG pets (kitty graphics, as with /pet force-image)
.claude/skills/verify/bin/launch.sh block --fresh-roster   # also delete pets.json first, to test the first run
```

OpenCode:

```sh
.claude/skills/verify/bin/launch.sh opencode                  # builds and loads harnesses/opencode, pictures where the terminal has kitty graphics
.claude/skills/verify/bin/launch.sh opencode block            # same, but AGENT_PETS_DRAW=block forces block pets
.claude/skills/verify/bin/launch.sh opencode --plugin <dir>   # load an already built plugin dir, no build
.claude/skills/verify/bin/launch.sh opencode --fresh-roster
```

It runs `bun run build:opencode` (when the repo has that script), creates a scratch cwd at `$RUN/cwd`, and opens a pane running `OPENCODE_CLI_CONFIG_CONTENT='{"plugins":["<plugin dir>"]}' opencode --standalone` from it. Ready means the `ctrl+p commands` footer is on screen. OpenCode picks pictures by itself when the terminal reports kitty graphics (Rex does). `block` sets `AGENT_PETS_DRAW=block` for that process, which forces block pets. In OpenCode picture mode the strip captures as blank rows, because OpenTUI draws kitty images without placeholder cells, so `strip.sh --kind` says `empty`. Prove picture mode by a person looking at the pane, and say so in the report.

Pi:

```sh
.claude/skills/verify/bin/launch.sh pi block               # AGENT_PETS_DRAW=block forces block pets
.claude/skills/verify/bin/launch.sh pi                     # picture mode: pictures where the terminal has kitty graphics
.claude/skills/verify/bin/launch.sh pi --plugin <dir>      # load another extension dir
.claude/skills/verify/bin/launch.sh pi block --fresh-roster
```

It opens a pane running `pi --offline --no-session -ne -e <dir>` from `$RUN/cwd`, with `PI_TUI_WRITE_LOG=$RUN/write.log` so every byte Pi writes is kept (see Tracing). It rebuilds `harnesses/pi/agent-pets/index.js` with `bun run build:pi`, packs the package and loads the unpacked copy from a temp dir outside the repo, unless `--plugin` names another dir. Loaded from the checkout, the bundle would import the repo's own Pi copy, and the strip would fall back to above the footer. `cleanup.sh` removes the temp dir. Ready means the footer's `%/` stats line is on screen. Pi shows `Warning: No models available` in the chat, which is expected without a login.

Kilo:

```sh
.claude/skills/verify/bin/launch.sh kilo block               # AGENT_PETS_DRAW=block forces block pets
.claude/skills/verify/bin/launch.sh kilo                     # picture mode: pictures where the terminal has kitty graphics
.claude/skills/verify/bin/launch.sh kilo block --plugin <dir>  # load an already built plugin dir, no build
.claude/skills/verify/bin/launch.sh kilo --raw               # also record every byte Kilo writes to $RUN/raw.log
KILO_BIN=/path/to/kilo .claude/skills/verify/bin/launch.sh kilo block
```

It runs `bun run build:kilo`, starts the mock model (pid in `$RUN/mock/pid`), writes `kilo.json` (a `mock` provider) and `tui.json` (the plugin dir) under `$RUN/xdg/config/kilo`, and opens a pane running Kilo from `$RUN/cwd`. Ready means the `ctrl+p commands` footer is on screen. The first launch can take a few seconds longer while Kilo sets up its scratch dirs. In picture mode the strip captures as blank rows, so `strip.sh --kind` says `empty`. Prove pictures from `--raw` bytes (see Tracing).

omp:

```sh
.claude/skills/verify/bin/launch.sh omp block                # AGENT_PETS_DRAW=block forces block pets
.claude/skills/verify/bin/launch.sh omp                      # picture mode: pictures where the terminal has kitty graphics
.claude/skills/verify/bin/launch.sh omp block --plugin <dir> # load another extension dir (default harnesses/pi)
OMP_BIN=/path/to/omp .claude/skills/verify/bin/launch.sh omp block
```

It starts the mock model (pid in `$RUN/mock/pid`), writes the scratch `config.yml` and `models.yml`, and opens a pane running `omp --offline --no-session --no-title --model mock/echo -e <dir>` from `$RUN/cwd`, with `PI_TUI_WRITE_LOG=$RUN/write.log` (see Tracing). It packs and loads the Pi package from a temp dir first, as for Pi. Ready means the status line with `Echo Mock` is on screen. A bare cwd inside this repo makes omp load the repo's `.claude/skills`, which is why its first mock request quotes the verify skill's description. In picture mode the strip captures as blank rows, so `strip.sh --kind` says `empty`.

For Claude Code, it rebuilds `hooks/register.js`, backs up the two files, opens a pane below yours running `claude --plugin-dir <repo>/harnesses/claude-code`, and waits for the prompt. It prints `RUN=<dir> BLOCK=<id>`. Keep the `RUN` dir; every other helper takes it.

- Mode is forced per session with `--settings '{"env":{"CLAUDE_CODE_FORCE_TERMINAL_IMAGES":"0|1"}}'`, so the user's settings file is not touched.
- Ready means the `shift+tab` hint line is on screen. Give the strip about 2 seconds more to draw.

## Doctor

```sh
.claude/skills/verify/bin/doctor.sh "$RUN"
```

It is read-only. For Claude Code it checks that the pane is alive, the banner and prompt are up, and the transcript has no `agent-pets` error, failed or skipped line. For Kilo it checks the `ctrl+p commands` footer, that no plugin or `agent-pets` error is on screen, that a block run has a drawn strip (Kilo hides plugin load errors, so an empty strip in a block run means the plugin did not load), and that the mock model log has no `/pet` request. For OpenCode it checks that the pane is alive, the `ctrl+p commands` prompt footer is visible, and no plugin or `agent-pets` error is on screen. For Pi it checks the footer stats line, the editor's rule lines, and that no extension or `agent-pets` error is on screen. For omp it checks the `Echo Mock` status line, the prompt box's `╰─` row, that no extension or `agent-pets` error is on screen, that a block run has a drawn strip, and that no mock request has a last user message starting with `/pet` (omp's startup requests quote skill descriptions that mention `/pet`, so a plain count of `/pet` in the log would be wrong). It then prints the draw mode: `picture`, `block` or `empty`. Run it first, and again whenever the screen looks wrong.

## Drive

```sh
.claude/skills/verify/bin/send.sh "$RUN" "/pet list"        # type, Enter, wait 2 s, save screen to $RUN/NN-<slug>.txt
.claude/skills/verify/bin/send.sh "$RUN" "/pet ball" 4      # optional wait seconds
.claude/skills/verify/bin/strip.sh "$RUN"                   # print the 2 strip rows
.claude/skills/verify/bin/strip.sh "$RUN" --kind            # picture | block | empty
.claude/skills/verify/bin/dismiss.sh "$RUN"                 # press Escape in the pane (OpenCode dialogs)
rex capture -b "$(cat "$RUN/block")"                        # full screen, any time
rex capture --format=html -b "$(cat "$RUN/block")"          # keeps colours
```

`strip.sh` reads the 2 rows under the `shift+tab` line for Claude Code, the last 2 non-empty rows of the screen for OpenCode, and for Pi the 2 rows under its footer's `%/` stats line, found from the last `%/` line, for omp the 2 rows under the last `╰─` row (the bottom edge of the prompt box), and for Kilo the last 2 non-empty rows below the `ctrl+p commands` footer (home screen: under the cwd line, session screen: under a blank row below the footer). A hidden strip reads `empty` on both screens. `send.sh` presses Escape first on OpenCode and Kilo, so a dialog from the last command never swallows the next one. `$RUN/harness` records which harness the run uses.

How things read in a capture:
- **Block pets** are quadrant and eighth-block glyphs. The cat is `▖▗` ears and `••` eyes, the duck is `▟•▄` head and beak, the crab is `ʘ ʘ` eyes between `▙ ▟` claws, and the dog is a `▐•▄` head over a long `▜▀▛` body with a blue `▀` collar.
- **Picture pets** are kitty placeholder cells: U+10EEEE followed by combining marks.
- **Command output** (`list`, `help`, errors) appears under the command as `⎿  agent-pets: ...` and is never sent to the model.
- **Confirmations** (add, rename, remove, ball) are toasts in the top-right box, for example `│ Biscuit joined the strip. │`. `rex capture` shows them while they're up, for about 4 seconds. OpenCode shows them as toasts too.
- **OpenCode help and list** open a modal dialog (`dialog.alert`) titled with the command, with `esc` at its top right. The text is in the capture. `dismiss.sh` closes it.
- **Pi replies** (`list`, `help`, errors, add, remove, hide, show, ball) are all grey notify blocks in the chat, with no `agent-pets:` prefix and no dialog. Add, remove and ball say `Quackers joined the strip.`, `Pretzel wandered off.` and `Threw a ball.`. Each new reply is appended below the last, so read the bottom of the capture. `send.sh` needs no `dismiss.sh` step on Pi.

- **omp replies** are the same grey notify blocks as Pi: no `agent-pets:` prefix, no dialog, newest at the bottom, nothing to dismiss. A typed complete command (`/pet list`, `/pet ball`, `/pet add duck Quackers`) submits with one Enter. A partial one with the completion menu open (`/pet li` then Enter) only fills in `/pet list` and a second Enter runs it. A bare `/pet` then Enter prints the usage rows. After any model turn omp fills the prompt box with a grey predicted next message (here `MOCK REPLY (no real model)`) after the `╰─`. It is not typed text and does not stop commands from running.
- **Kilo typed `/pet`** runs on Enter and shows a toast (`Quackers joined the strip.`), or opens a dialog for `list` and `help`, closed by Escape. `send.sh` types `/pet`, then a space, then the rest as three sends, because the slash autocomplete is open right after `/pet` and a one-burst ` add cat` has cleared the prompt. A bare `/pet` or `/pet` picked from the list opens the menu, a different path. The usage row for `/pet add ` shows on the prompt's model row (right side of `Code  · Echo Mock`).

Feature recipes are in `features/README.md`.

## Evidence

Everything goes in `$RUN`, which is `.audit/verify/<timestamp>/` (gitignored):
- `NN-<command>.txt` is one screen capture per command sent.
- `block` and `mode` record the pane and the draw mode.
- `backup/` holds the user's files from before the run.

A proof needs:
- **The action and the result.** Keep the capture after each command, not only the last.
- **The side effect.** For roster commands, read the harness's roster (`~/.agent-pets/<harness>/pets.json`) before cleanup and quote the relevant part. For force-image, quote the settings file.
- **The draw mode.** Run `strip.sh --kind` for any rendering claim.
- **A pixel check for visual claims.** `rex capture` is text: it proves which glyphs and colours were sent, not how Rex painted them. For a claim about the look, say it was checked by glyphs only, or render cells with `bun tools/fallback-gallery.ts OUT.png` and Read the PNG.

## Tracing kitty images

Pi: `launch.sh pi` already sets `PI_TUI_WRITE_LOG`, so `$RUN/write.log` holds the bytes Pi wrote. Read it after `cleanup.sh`, with the same `kitty.py` and `placements.py` helpers if they exist. The Pi extension writes its own kitty sequences: `a=T,f=32,o=z` uploads with ids `0x50455400 + slot`, and `a=d,d=I,i=<id>` deletes when a slot empties. Count them with `grep -ao`, since the log has no newlines.

omp: `launch.sh omp` sets `PI_TUI_WRITE_LOG` too, and the extension is Pi's, so the same counts apply: `grep -ao 'a=T' "$RUN/write.log" | wc -l` grows while pets move and stays flat after `/pet hide`, and a hidden slot gets `a=d,d=I,i=<id>` (ids `0x50455400 + slot`, 1346720768 and up). omp itself sends `a=d,d=A` at startup and on a full repaint, and it redraws with relative cursor moves, so mapping each upload to an absolute row from the log is unreliable. Text captures cannot see pictures. A person must look for the final word on size and transparency.

OpenCode picture pets capture as blank rows, so prove what was drawn from the bytes OpenCode wrote. Two helpers live in `.audit/tools/` (gitignored, so they exist only in the checkout where someone put them):

- `rawlaunch.sh` takes the same arguments as `launch.sh opencode ...` and records OpenCode's output to `$RUN/raw.log` with `script`. Run it from the repo root. It rewrites `launch.sh` on the fly, so backup and `cleanup.sh` work as usual.
- `kitty.py RAW [OFFSET ...]` counts kitty commands between byte offsets and lists every placement (`a=p`, with its `c=` and `r=` cell size) and delete (`a=d`).
- `placements.py RAW [OFFSET ...]` prints one line per placement: the phase (how many offsets precede it), the screen row and column it went to, and the image sent for it, with its pixel size, brightest channel (`peak`) and top-left pixel (`corner`). A dimmed pet shows as `peak` near 105 instead of 255.

```sh
.audit/tools/rawlaunch.sh opencode --plugin harnesses/opencode
.claude/skills/verify/bin/send.sh "$RUN" "/pet list" 4
sleep 3; .claude/skills/verify/bin/cleanup.sh "$RUN"
python3 -I .audit/tools/kitty.py "$RUN/raw.log" "$(grep -boa 'Your pets' "$RUN/raw.log" | head -1 | cut -d: -f1)"
```

`script` buffers, so `raw.log` is complete only after the pane closes, and byte offsets don't line up with wall-clock time. Find a moment by searching the log for text drawn then, such as `Your pets` for an open `/pet list`. Each frame sits between `\e[?2026h` and `\e[?2026l`. A placement deleted with no `a=p` for the same id later in that frame has vanished from the screen.

Kilo: `launch.sh kilo --raw` wraps Kilo in `script -qF`, with the pty size read after a 1 second wait so the pane size is right. `raw.log` is complete only after `cleanup.sh`. Dimming under a dialog is proven the same way as on OpenCode, using the first `Add a pet` byte of an open `/pet` menu as the offset:

```sh
M=$(grep -boa 'Add a pet' "$RUN/raw.log" | head -1 | cut -d: -f1)
python3 -I .audit/tools/placements.py "$RUN/raw.log" "$M"    # phase0 peak=255, phase1 (menu open) peak=105
```

The mock model log is the proof a typed `/pet` never reached the model: `grep -c /pet "$RUN/mock/requests.jsonl"` prints `0` while a plain prompt such as `hello there` adds one line.

Claude Code: `launch.sh picture --raw` runs Claude Code under `bin/ptyrec.py`, so `$RUN/raw.log` holds every byte it wrote. Pane resizes still reach it (`rex block call -b "$BLOCK" resize '{"columns":100,"rows":30}'`). Claude Code draws the strip's pictures as chunked kitty uploads (`a=T,U=1,...,m=1` then `m=0`), one image id per mounted Image, uploaded again at each frame change.

- `python3 -I .claude/skills/verify/bin/leakscan.py "$RUN/raw.log"` prints `split_strings` (an escape string cut short by an ESC that does not end it) and `base64_text_runs` (base64 the terminal prints as text). Both are 0 on a clean run.
- `.claude/skills/verify/bin/clearloop.sh "$RUN" 30` sends `/clear` 30 times. Each one reruns the SessionStart settings hooks, and Rex's hook (`rex __internal session-start`) writes an OSC 7577 resume record straight to the terminal. It prints `resume_records=30 inside_kitty_string=N`. Each record inside a kitty string leaks that upload's base64 onto the screen, so N must be 0.

## Cleanup

```sh
.claude/skills/verify/bin/cleanup.sh "$RUN"
```

It closes only the pane this run opened (double Ctrl-C, then `rex block close`), the same for every harness. For omp and Kilo it also stops the mock model. For omp it proves `~/.agent-pets/omp/pets.json` byte-identical with `cmp` and lists any file under `~/.omp` or `~/.pi` newer than `$RUN/marker` (a `note`, not a `FAIL`: your own omp or Pi elsewhere writes there). It leaves `/tmp/omp-<uid>` alone. For Kilo it proves `~/.agent-pets/kilo/pets.json` is byte-identical with `cmp` (nothing to restore) and lists any file under the user's Kilo dirs newer than `$RUN/marker`, which a Kilo you have open elsewhere may legitimately append to (a `note`, not a `FAIL`). For the other harnesses it restores that harness's `pets.json` and `settings.json` from `$RUN/backup`, and prints `ok ... restored` or `FAIL`. If `pets.json` didn't exist before the run, it removes it again. The evidence stays in `$RUN`. A `FAIL` line means the user's file differs from the backup: stop and report it.
