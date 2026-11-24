#!/usr/bin/env bash
# Usage: doctor.sh <run-dir>
# Read-only: is the pane alive, is the harness at its prompt, did the mod load, which draw mode is on.
set -uo pipefail
run="${1:?usage: doctor.sh <run-dir>}"
block="$(cat "$run/block")"
harness="$(cat "$run/harness" 2>/dev/null || echo claude)"
screen="$(rex capture -b "$block" 2>&1)" || { echo "FAIL pane $block is gone"; exit 1; }
ok=0
if [ "$harness" = pi ]; then
  grep -q "%/" <<<"$screen" && echo "ok   pi footer is up" || { echo "FAIL pi footer not up"; ok=1; }
  grep -q "^────────────────────" <<<"$screen" && echo "ok   editor is up" || { echo "FAIL editor not up"; ok=1; }
  grep -qi "failed to load\|extension.*error\|error.*extension\|agent-pets.*\(error\|fail\)" <<<"$screen" && { echo "FAIL extension reported an error:"; grep -i "extension\|agent-pets" <<<"$screen" | tail -3; ok=1; } || echo "ok   no extension errors on screen"
elif [ "$harness" = omp ]; then
  grep -q "Echo Mock" <<<"$screen" && echo "ok   omp status line is up" || { echo "FAIL omp status line not up"; ok=1; }
  grep -q "^╰─" <<<"$screen" && echo "ok   editor is up" || { echo "FAIL editor not up"; ok=1; }
  grep -qi "failed to load\|extension.*\(error\|fail\)\|\(error\|fail\).*extension\|agent-pets.*\(error\|fail\)" <<<"$screen" && { echo "FAIL extension reported an error:"; grep -i "extension\|agent-pets" <<<"$screen" | tail -3; ok=1; } || echo "ok   no extension errors on screen"
  [ "$(cat "$run/mode")" = block ] && [ "$("$(dirname "$0")/strip.sh" "$run" --kind)" = empty ] && { echo "FAIL block run but the strip is empty: extension not loaded, or pets hidden"; ok=1; }
  # omp also sends startup requests that quote skill descriptions, and the repo's own skills mention /pet. Only a request whose last user message starts with /pet counts.
  asked="$(grep -cF '"lastUser":"\"/pet' "$run/mock/requests.jsonl")"
  [ "$asked" = 0 ] && echo "ok   mock model saw 0 typed /pet requests ($(wc -l < "$run/mock/requests.jsonl" | tr -d ' ') requests in all)" || { echo "FAIL $asked /pet request(s) reached the model"; ok=1; }
elif [ "$harness" = kilo ]; then
  grep -q "ctrl+p commands" <<<"$screen" && echo "ok   kilo prompt is up" || { echo "FAIL kilo prompt not up"; ok=1; }
  grep -qi "plugin.*\(error\|fail\)\|\(error\|fail\).*plugin\|agent-pets.*\(error\|fail\)" <<<"$screen" && { echo "FAIL plugin reported an error:"; grep -i "plugin\|agent-pets" <<<"$screen" | tail -3; ok=1; } || echo "ok   no plugin errors on screen"
  # Kilo hides plugin load errors in its own console, so a block run with no strip means the plugin did not load.
  [ "$(cat "$run/mode")" = block ] && [ "$("$(dirname "$0")/strip.sh" "$run" --kind)" = empty ] && { echo "FAIL block run but the strip is empty: plugin not loaded, or pets hidden"; ok=1; }
  asked="$(grep -c '/pet' "$run/mock/requests.jsonl")"
  [ "$asked" = 0 ] && echo "ok   mock model saw 0 /pet requests ($(wc -l < "$run/mock/requests.jsonl" | tr -d ' ') requests in all)" || { echo "FAIL $asked /pet request(s) reached the model"; ok=1; }
elif [ "$harness" = opencode ]; then
  grep -q "ctrl+p commands" <<<"$screen" && echo "ok   opencode prompt is up" || { echo "FAIL opencode prompt not up"; ok=1; }
  grep -qi "plugin.*\(error\|fail\)\|\(error\|fail\).*plugin\|agent-pets.*\(error\|fail\)" <<<"$screen" && { echo "FAIL plugin reported an error:"; grep -i "plugin\|agent-pets" <<<"$screen" | tail -3; ok=1; } || echo "ok   no plugin errors on screen"
else
  grep -q "Claude Code v" <<<"$screen" && echo "ok   claude code started" || { echo "FAIL no Claude Code banner"; ok=1; }
  grep -q "shift+tab" <<<"$screen" && echo "ok   prompt is up" || { echo "FAIL prompt not up"; ok=1; }
  grep -qi "agent-pets.*\(error\|failed\|skipped\)" <<<"$screen" && { echo "FAIL mod reported an error:"; grep -i "agent-pets" <<<"$screen" | tail -3; ok=1; } || echo "ok   no mod errors in transcript"
fi
echo "mode $("$(dirname "$0")/strip.sh" "$run" --kind)"
exit $ok
