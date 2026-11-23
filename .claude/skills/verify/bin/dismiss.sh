#!/usr/bin/env bash
# Usage: dismiss.sh <run-dir>
# Presses Escape in the run's pane. OpenCode shows /pet help and /pet list in a modal dialog that
# swallows the next keystrokes until it is closed. Kilo does the same with its /pet menu and alerts.
set -euo pipefail
run="${1:?usage: dismiss.sh <run-dir>}"
rex send-key -b "$(cat "$run/block")" escape
sleep 0.5
