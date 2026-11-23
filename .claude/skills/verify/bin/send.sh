#!/usr/bin/env bash
# Usage: send.sh <run-dir> "<text>" [wait-seconds]
# Types text at the harness prompt, presses Enter, waits, and saves the screen to <run-dir>/NN-<slug>.txt.
# OpenCode and Kilo: close any open dialog first (dismiss.sh), so one command does not swallow the next.
# Kilo: a typed /pet runs on Enter, but the slash autocomplete opens as soon as /pet is typed and can
# swallow a one-burst send, so /pet, the space and the arguments go in as three sends.
set -euo pipefail
run="${1:?usage: send.sh <run-dir> <text> [wait]}"
text="${2:?text}"
wait="${3:-2}"
block="$(cat "$run/block")"
harness="$(cat "$run/harness" 2>/dev/null || echo claude)"
{ [ "$harness" = opencode ] || [ "$harness" = kilo ]; } && "$(dirname "$0")/dismiss.sh" "$run"
if [ "$harness" = kilo ] && [ "${text#/pet }" != "$text" ]; then
  rex send -b "$block" "/pet"
  sleep 0.4
  rex send -b "$block" " "
  sleep 0.3
  rex send -b "$block" "${text#/pet }"
  sleep 0.3
else
  rex send -b "$block" "$text"
fi
rex send-key -b "$block" enter
sleep "$wait"
n=$(( $(ls "$run" | grep -c '^[0-9][0-9]-' || true) + 1 ))
out="$run/$(printf '%02d' "$n")-$(printf '%s' "$text" | tr -c 'a-zA-Z0-9' '-' | cut -c1-40).txt"
rex capture -b "$block" > "$out"
echo "$out"
