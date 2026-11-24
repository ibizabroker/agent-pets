#!/usr/bin/env bash
# Usage: strip.sh <run-dir> [--kind]
# Prints the pet strip. Claude Code: the 2 rows under the "shift+tab" hint line. OpenCode: the last 2
# non-empty rows of the screen. Pi: the 2 rows under Pi's footer (path line, then the `%/` stats
# line), found from the last `%/` line. Kilo: the last 2 non-empty rows below the `ctrl+p commands`
# footer, so a hidden strip on a session screen reads empty instead of the prompt border above it.
# omp: the 2 rows under the last `╰─` line, the bottom of omp's prompt box, since the strip is a
# belowEditor widget and omp's status line sits above the prompt. With --kind prints one word: picture (kitty placeholder cells
# U+10EEEE), block (quadrant/eighth block glyphs), or empty.
set -uo pipefail
run="${1:?usage: strip.sh <run-dir> [--kind]}"
block="$(cat "$run/block")"
harness="$(cat "$run/harness" 2>/dev/null || echo claude)"
screen="$(rex capture -b "$block")"
if [ "$harness" = pi ]; then
  stats="$(grep -n '%/' <<<"$screen" | tail -1 | cut -d: -f1)"
  strip="$(sed -n "$((${stats:-0} + 1)),$((${stats:-0} + 2))p" <<<"$screen")"
elif [ "$harness" = omp ]; then
  editor="$(grep -n '^╰─' <<<"$screen" | tail -1 | cut -d: -f1)"
  strip="$(sed -n "$((${editor:-0} + 1)),$((${editor:-0} + 2))p" <<<"$screen")"
elif [ "$harness" = kilo ]; then
  footer="$(grep -n 'ctrl+p commands' <<<"$screen" | tail -1 | cut -d: -f1)"
  strip="$(tail -n +"$((${footer:-0} + 1))" <<<"$screen" | grep -v '^[[:space:]]*$' | tail -2)"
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
