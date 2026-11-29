#!/usr/bin/env bash
# Usage: clearloop.sh <run-dir> [count]
# For a claude run launched with --raw: sends /clear count times (default 30), 4 s apart. Each one
# runs the SessionStart settings hooks again. Then counts the OSC 7577 resume records Rex's hook
# wrote and how many of them landed inside a kitty graphics string, which prints its base64 as text.
set -euo pipefail
run="${1:?usage: clearloop.sh <run-dir> [count]}"
count="${2:-30}"
block="$(cat "$run/block")"
[ -f "$run/raw.log" ] || { echo "no $run/raw.log: launch with --raw" >&2; exit 2; }
from=$(stat -f %z "$run/raw.log")
for _ in $(seq 1 "$count"); do
  rex send -b "$block" "/clear" >/dev/null
  sleep 0.3
  rex send-key -b "$block" enter >/dev/null
  sleep 4
done
python3 - "$run/raw.log" "$from" <<'PY'
import re, sys
data = open(sys.argv[1], 'rb').read()
records = [m.start() for m in re.finditer(rb'\x1b\]7577;', data[int(sys.argv[2]):])]
inside = sum(data.rfind(b'\x1b_G', 0, at) > data.rfind(b'\x1b\\', 0, at) for at in (a + int(sys.argv[2]) for a in records))
print(f'resume_records={len(records)} inside_kitty_string={inside}')
PY
