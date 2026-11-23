#!/usr/bin/env bash
# Usage: strip.sh <run-dir> [--kind]
# Prints the pet strip. Claude Code: the 2 rows under the "shift+tab" hint line. OpenCode: the last 2
# non-empty rows of the screen. Pi: the 2 rows above Pi's 2-row footer (path line, then the
# `%/` stats line), found from the last `%/` line, so an open completion list does not move the anchor. With --kind prints one word: picture (kitty placeholder cells
# U+10EEEE), block (quadrant/eighth block glyphs), or empty.
set -uo pipefail
run="${1:?usage: strip.sh <run-dir> [--kind]}"
block="$(cat "$run/block")"
harness="$(cat "$run/harness" 2>/dev/null || echo claude)"
screen="$(rex capture -b "$block")"
if [ "$harness" = pi ]; then
  stats="$(grep -n '%/' <<<"$screen" | tail -1 | cut -d: -f1)"
  strip="$(sed -n "$((${stats:-3} - 3)),$((${stats:-3} - 2))p" <<<"$screen")"
elif [ "$harness" = opencode ]; then
  strip="$(grep -v '^[[:space:]]*$' <<<"$screen" | tail -2)"
else
  strip="$(grep -A2 "shift+tab" <<<"$screen" | tail -2)"
fi
if [ "${2:-}" = "--kind" ]; then
  if printf '%s' "$strip" | grep -q $'\xf4\x8e\xbb\xae'; then echo picture
  elif printf '%s' "$strip" | grep -q '[▀▄▌▐▖▗▘▝▚▞▙▛▜▟▂▃▅▆▇█]'; then echo block
  else echo empty; fi
else
  printf '%s\n' "$strip"
fi
