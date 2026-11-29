#!/usr/bin/env bash
# Usage: cleanup.sh <run-dir>
# Closes the pane this run started, restores the user's pets file for this harness and the settings file from the run's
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
roster="$(cat "$run/roster")"
plugin="$(cat "$run/plugin" 2>/dev/null || true)"
case "$plugin" in */agent-pets-pi.*/package) rm -rf "${plugin%/package}" ;; esac
if [ -f "$run/mock/pid" ]; then
  kill "$(cat "$run/mock/pid")" 2>/dev/null || true
  echo "ok   mock model stopped"
fi
if [ "$(cat "$run/harness" 2>/dev/null)" = omp ]; then
  # omp ran with HOME and PI_CODING_AGENT_DIR inside the run, so the real roster, ~/.omp and ~/.pi
  # were never opened for writing. Prove the roster, and list anything newer in the user's dirs.
  # omp puts its daemon lock in /tmp/omp-<uid> whatever TMPDIR says. The user's own omp shares it,
  # so it is left alone.
  real="$roster"
  if [ -f "$run/backup/pets.json" ]; then
    cmp -s "$run/backup/pets.json" "$real" && echo "ok   pets.json unchanged" || { echo "FAIL pets.json differs from backup"; status=1; }
  else
    [ ! -e "$real" ] && echo "ok   pets.json still absent" || { echo "FAIL pets.json appeared"; status=1; }
  fi
  # omp starts a background worker daemon per HOME. Stop only the ones whose HOME is this run.
  for pid in $(pgrep -f "__omp_worker_daemon"); do
    ps eww -p "$pid" | grep -q "HOME=$run/home " && kill "$pid" 2>/dev/null && echo "ok   omp worker daemon $pid stopped"
  done
  newer="$(find "$HOME/.omp" "$HOME/.pi" -newer "$run/marker" 2>/dev/null | head -3)"
  [ -z "$newer" ] && echo "ok   user's ~/.omp and ~/.pi untouched" || echo "note  user's omp dirs changed since launch (your own omp, running elsewhere, writes there):" $newer
  echo "evidence kept in $run"
  exit $status
fi
if [ "$(cat "$run/harness" 2>/dev/null)" = kilo ]; then
  # Kilo ran with HOME and XDG dirs inside the run, so the real roster was never opened for writing.
  # Prove that instead of restoring.
  real="$roster"
  if [ -f "$run/backup/pets.json" ]; then
    cmp -s "$run/backup/pets.json" "$real" && echo "ok   pets.json unchanged" || { echo "FAIL pets.json differs from backup"; status=1; }
  else
    [ ! -e "$real" ] && echo "ok   pets.json still absent" || { echo "FAIL pets.json appeared"; status=1; }
  fi
  newer="$(find "$HOME/.config/kilo" "$HOME/.local/share/kilo" "$HOME/.local/state/kilo" -newer "$run/marker" 2>/dev/null | head -3)"
  [ -z "$newer" ] && echo "ok   user's Kilo dirs untouched" || echo "note  user's Kilo dirs changed since launch (another Kilo session of yours may be running):" $newer
  echo "evidence kept in $run"
  exit $status
fi
for f in pets settings; do
  src="$run/backup/$f.json"
  dst="$roster"; [ "$f" = settings ] && dst="$HOME/.claude/settings.json"
  if [ -f "$src" ]; then
    mkdir -p "$(dirname "$dst")"
    cp -p "$src" "$dst"
    cmp -s "$src" "$dst" && echo "ok   $f restored" || { echo "FAIL $f differs from backup"; status=1; }
  elif [ "$f" = pets ]; then
    rm -f "$dst"; echo "ok   pets had no file before the run; removed"
  fi
done
echo "evidence kept in $run"
exit $status
