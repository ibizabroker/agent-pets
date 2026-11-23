#!/usr/bin/env bash
# Usage: launch.sh <block|picture> [--fresh-roster]
# Starts Claude Code with this repo's mod in a new Rex pane below $REX_BLOCK, after backing up the
# user's real pets and settings files into the run's evidence dir. Prints: RUN=<dir> BLOCK=<id>.
set -euo pipefail
mode="${1:?usage: launch.sh <block|picture> [--fresh-roster]}"
fresh="${2:-}"
repo="$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
run="$repo/.audit/verify/$(date +%Y%m%d-%H%M%S)"
mkdir -p "$run/backup"
[ -f "$HOME/.agent-pets/pets.json" ] && cp -p "$HOME/.agent-pets/pets.json" "$run/backup/pets.json"
[ -f "$HOME/.claude/settings.json" ] && cp -p "$HOME/.claude/settings.json" "$run/backup/settings.json"
if [ "$fresh" = "--fresh-roster" ]; then rm -f "$HOME/.agent-pets/pets.json"; fi
cd "$repo" && bun run build:claude >/dev/null 2>&1
case "$mode" in
  block)
    cmd=(env CLAUDE_CODE_FORCE_TERMINAL_IMAGES=0 claude --plugin-dir "$repo/harnesses/claude-code"
      --settings '{"env":{"CLAUDE_CODE_FORCE_TERMINAL_IMAGES":"0"}}') ;;
  picture)
    cmd=(env CLAUDE_CODE_FORCE_TERMINAL_IMAGES=1 claude --plugin-dir "$repo/harnesses/claude-code"
      --settings '{"env":{"CLAUDE_CODE_FORCE_TERMINAL_IMAGES":"1"}}') ;;
  *) echo "mode must be block or picture" >&2; exit 2 ;;
esac
block="$(rex run --split=below --ratio 35 --focus=false -b "${REX_BLOCK:?run inside Rex}" -- "${cmd[@]}" | tail -1)"
echo "$block" > "$run/block"
echo "$mode" > "$run/mode"
for _ in $(seq 1 40); do
  if rex capture -b "$block" 2>/dev/null | grep -q "auto mode\|shift+tab"; then break; fi
  sleep 0.5
done
sleep 2
echo "RUN=$run BLOCK=$block"
