#!/usr/bin/env bash
# Usage: send.sh <run-dir> "<text>" [wait-seconds]
# Types text at the harness prompt, presses Enter, waits, and saves the screen to <run-dir>/NN-<slug>.txt.
# OpenCode: closes any open dialog first (dismiss.sh), so one command does not swallow the next.
set -euo pipefail
run="${1:?usage: send.sh <run-dir> <text> [wait]}"
text="${2:?text}"
wait="${3:-2}"
block="$(cat "$run/block")"
[ "$(cat "$run/harness" 2>/dev/null || echo claude)" = opencode ] && "$(dirname "$0")/dismiss.sh" "$run"
rex send -b "$block" "$text"
rex send-key -b "$block" enter
sleep "$wait"
n=$(( $(ls "$run" | grep -c '^[0-9][0-9]-' || true) + 1 ))
out="$run/$(printf '%02d' "$n")-$(printf '%s' "$text" | tr -c 'a-zA-Z0-9' '-' | cut -c1-40).txt"
rex capture -b "$block" > "$out"
echo "$out"
