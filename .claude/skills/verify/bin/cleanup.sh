#!/usr/bin/env bash
# Usage: cleanup.sh <run-dir>
# Closes the pane this run started, restores the user's pets and settings files from the run's
# backup, and proves the restore with cmp. Evidence in <run-dir> is kept.
set -uo pipefail
run="${1:?usage: cleanup.sh <run-dir>}"
block="$(cat "$run/block" 2>/dev/null || true)"
if [ -n "$block" ]; then
  rex send-key -b "$block" ctrl+c ctrl+c >/dev/null 2>&1 || true
  sleep 1
  rex block close "$block" >/dev/null 2>&1 || true
fi
status=0
for f in pets settings; do
  src="$run/backup/$f.json"
  dst="$HOME/.agent-pets/pets.json"; [ "$f" = settings ] && dst="$HOME/.claude/settings.json"
  if [ -f "$src" ]; then
    cp -p "$src" "$dst"
    cmp -s "$src" "$dst" && echo "ok   $f restored" || { echo "FAIL $f differs from backup"; status=1; }
  elif [ "$f" = pets ]; then
    rm -f "$dst"; echo "ok   pets had no file before the run; removed"
  fi
done
echo "evidence kept in $run"
exit $status
