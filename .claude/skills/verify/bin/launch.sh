#!/usr/bin/env bash
# Usage: launch.sh [claude] <block|picture> [--fresh-roster]
#        launch.sh opencode [block|picture] [--plugin <dir>] [--fresh-roster]
#        launch.sh pi [block|picture] [--plugin <dir>] [--fresh-roster]
# Starts the harness in a new Rex pane below $REX_BLOCK, after backing up the user's real pets and
# settings files into the run's evidence dir. Prints: RUN=<dir> BLOCK=<id>.
# claude is the default harness, so `launch.sh block` keeps working. For opencode the plugin dir
# defaults to harnesses/opencode, built with `bun run build:opencode` when the repo has that script.
set -euo pipefail
usage="usage: launch.sh [claude] <block|picture> [--fresh-roster] | launch.sh opencode|pi [block|picture] [--plugin <dir>] [--fresh-roster]"
harness=claude
case "${1:-}" in claude | opencode | pi) harness="$1"; shift ;; esac
repo="$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
fresh=""
plugin="$repo/harnesses/$harness"
build=1
mode=block
if [ "$harness" = claude ]; then mode="${1:?$usage}"; shift; fi
if [ "$harness" = pi ]; then mode=picture; case "${1:-}" in block | picture) mode="$1"; shift ;; esac; fi
if [ "$harness" = opencode ]; then mode=picture; case "${1:-}" in block | picture) mode="$1"; shift ;; esac; fi
while [ $# -gt 0 ]; do
  case "$1" in
    --fresh-roster) fresh=1 ;;
    --plugin) plugin="$(cd "${2:?--plugin needs a dir}" && pwd)"; build=0; shift ;;
    *) echo "$usage" >&2; exit 2 ;;
  esac
  shift
done
case "$harness:$mode" in
  claude:block | claude:picture | opencode:block | opencode:picture | pi:block | pi:picture) ;;
  *) echo "$usage" >&2; exit 2 ;;
esac
if [ "$harness" = opencode ]; then
  if [ "$build" = 1 ]; then
    grep -q '"build:opencode"' "$repo/package.json" || { echo "no build:opencode script yet: pass --plugin <dir>" >&2; exit 2; }
    (cd "$repo" && bun run build:opencode >/dev/null)
  fi
  [ -d "$plugin" ] || { echo "plugin dir $plugin not found" >&2; exit 2; }
elif [ "$harness" = pi ]; then
  [ -f "$plugin/package.json" ] || { echo "pi extension dir $plugin not found" >&2; exit 2; }
  [ -d "$repo/node_modules" ] || (cd "$repo" && bun install >/dev/null)
else
  (cd "$repo" && bun run build:claude >/dev/null)
fi
run="$repo/.audit/verify/$(date +%Y%m%d-%H%M%S)"
mkdir -p "$run/backup"
[ -f "$HOME/.agent-pets/pets.json" ] && cp -p "$HOME/.agent-pets/pets.json" "$run/backup/pets.json"
[ -f "$HOME/.claude/settings.json" ] && cp -p "$HOME/.claude/settings.json" "$run/backup/settings.json"
[ -n "$fresh" ] && rm -f "$HOME/.agent-pets/pets.json"
echo "$harness" > "$run/harness"
if [ "$harness" = opencode ]; then
  mkdir -p "$run/cwd"
  echo "$plugin" > "$run/plugin"
  draw=""; [ "$mode" = block ] && draw=block
  cmd=(sh -c 'cd "$1" && exec env AGENT_PETS_DRAW="$3" OPENCODE_CLI_CONFIG_CONTENT="{\"plugins\":[\"$2\"]}" opencode --standalone' sh "$run/cwd" "$plugin" "$draw")
  ready="ctrl+p commands"
elif [ "$harness" = pi ]; then
  mkdir -p "$run/cwd" "$run/pi-agent"
  echo "$plugin" > "$run/plugin"
  draw=""; [ "$mode" = block ] && draw=block
  cmd=(sh -c 'cd "$1" && exec env PI_CODING_AGENT_DIR="$2" PI_TUI_WRITE_LOG="$3" AGENT_PETS_DRAW="$4" pi --offline --no-session -ne -e "$5"' sh "$run/cwd" "$run/pi-agent" "$run/write.log" "$draw" "$plugin")
  ready="%/"
else
  flag=0; [ "$mode" = picture ] && flag=1
  cmd=(env "CLAUDE_CODE_FORCE_TERMINAL_IMAGES=$flag" claude --plugin-dir "$repo/harnesses/claude-code"
    --settings "{\"env\":{\"CLAUDE_CODE_FORCE_TERMINAL_IMAGES\":\"$flag\"}}")
  ready="auto mode\|shift+tab"
fi
block="$(rex run --split=below --ratio 35 --focus=false -b "${REX_BLOCK:?run inside Rex}" -- "${cmd[@]}" | tail -1)"
echo "$block" > "$run/block"
echo "$mode" > "$run/mode"
for _ in $(seq 1 40); do
  if rex capture -b "$block" 2>/dev/null | grep -q "$ready"; then break; fi
  sleep 0.5
done
sleep 2
echo "RUN=$run BLOCK=$block"
