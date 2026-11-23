#!/usr/bin/env bash
# Usage: doctor.sh <run-dir>
# Read-only: is the pane alive, is Claude Code at its prompt, did the mod load, which draw mode is on.
set -uo pipefail
run="${1:?usage: doctor.sh <run-dir>}"
block="$(cat "$run/block")"
screen="$(rex capture -b "$block" 2>&1)" || { echo "FAIL pane $block is gone"; exit 1; }
ok=0
grep -q "Claude Code v" <<<"$screen" && echo "ok   claude code started" || { echo "FAIL no Claude Code banner"; ok=1; }
grep -q "shift+tab" <<<"$screen" && echo "ok   prompt is up" || { echo "FAIL prompt not up"; ok=1; }
grep -qi "agent-pets.*\(error\|failed\|skipped\)" <<<"$screen" && { echo "FAIL mod reported an error:"; grep -i "agent-pets" <<<"$screen" | tail -3; ok=1; } || echo "ok   no mod errors in transcript"
echo "mode $("$(dirname "$0")/strip.sh" "$run" --kind)"
exit $ok
