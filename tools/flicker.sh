#!/bin/zsh
# Launches the mod in Ghostty, takes rapid screenshots of the window, and reports per-shot pet pixel counts.
# usage: tools/flicker.sh <label> [shots]
set -eu
WT="$(cd "$(dirname "$0")/.." && pwd)"
LABEL="${1:-run}"
SHOTS="${2:-40}"
OUT="${TMPDIR:-/tmp}/agent-pets-flicker/$LABEL"
rm -rf "$OUT"; mkdir -p "$OUT"
open -na Ghostty --args ${=GHOSTTY_ARGS:-} --working-directory="$WT" -e /bin/zsh -lc "claude --plugin-dir $WT/harnesses/claude-code"
ID=""
for i in {1..60}; do
  ID="$(osascript -l JavaScript "$WT/tools/ghostty-window-id.js" 2>/dev/null || true)"
  [ -n "$ID" ] && break
  sleep 1
done
[ -n "$ID" ] || { echo "no Ghostty window"; exit 1; }
sleep 12
echo "window $ID"
for i in $(seq -w 1 "$SHOTS"); do screencapture -x -o -l"$ID" "$OUT/$i.png"; done
pkill -f "ghostty --working-directory=$WT" || true; sleep 3
echo "$OUT"
