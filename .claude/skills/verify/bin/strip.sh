#!/usr/bin/env bash
# Usage: strip.sh <run-dir> [--kind]
# Prints the pet strip (the 2 rows under the "auto mode" hint line). With --kind prints one word:
# picture (kitty placeholder cells U+10EEEE), block (quadrant/eighth block glyphs), or empty.
set -uo pipefail
run="${1:?usage: strip.sh <run-dir> [--kind]}"
block="$(cat "$run/block")"
strip="$(rex capture -b "$block" | grep -A2 "shift+tab" | tail -2)"
if [ "${2:-}" = "--kind" ]; then
  if printf '%s' "$strip" | grep -q $'\xf4\x8e\xbb\xae'; then echo picture
  elif printf '%s' "$strip" | grep -q '[▀▄▌▐▖▗▘▝▚▞▙▛▜▟▂▃▅▆▇█]'; then echo block
  else echo empty; fi
else
  printf '%s\n' "$strip"
fi
