#!/usr/bin/env bash
# Usage: launch.sh [claude] <block|picture> [--fresh-roster] [--raw]
#        launch.sh opencode [block|picture] [--plugin <dir>] [--fresh-roster]
#        launch.sh pi [block|picture] [--plugin <dir>] [--fresh-roster]
#        launch.sh kilo [block|picture] [--plugin <dir>] [--raw]
#        launch.sh omp [block|picture] [--plugin <dir>]
# Starts the harness in a new Rex pane below $REX_BLOCK, after backing up the user's real pets and
# settings files into the run's evidence dir. Prints: RUN=<dir> BLOCK=<id>.
# claude is the default harness, so `launch.sh block` keeps working. For opencode the plugin dir
# defaults to harnesses/opencode, built with `bun run build:opencode` when the repo has that script.
# kilo runs entirely in the run dir: HOME and the XDG dirs are $RUN/home and $RUN/xdg/*, so the user's
# Kilo config and the real roster are never touched, and a mock model (mock-model.mjs) answers every
# prompt. KILO_BIN overrides the `kilo` on PATH. --raw also records Kilo's bytes to $RUN/raw.log.
# For claude, --raw records every byte Claude Code writes to $RUN/raw.log through ptyrec.py, which
# also passes pane resizes on, and logs each read's time and offset to $RUN/raw.log.idx.
# omp (oh-my-pi) loads the Pi extension (harnesses/pi by default) and runs the same way: scratch HOME
# and PI_CODING_AGENT_DIR under $RUN, a clean env (env -i, so no API key or user profile leaks in),
# the mock model as its only provider, and every byte written kept in $RUN/write.log. OMP_BIN
# overrides the `omp` on PATH.
set -euo pipefail
usage="usage: launch.sh [claude] <block|picture> [--fresh-roster] [--raw] | launch.sh opencode|pi [block|picture] [--plugin <dir>] [--fresh-roster] | launch.sh kilo [block|picture] [--plugin <dir>] [--raw] | launch.sh omp [block|picture] [--plugin <dir>]"
harness=claude
case "${1:-}" in claude | opencode | pi | kilo | omp) harness="$1"; shift ;; esac
repo="$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
fresh=""
raw=""
plugin="$repo/harnesses/$harness"
build=1
mode=block
if [ "$harness" = claude ]; then mode="${1:?$usage}"; shift; fi
[ "$harness" = omp ] && plugin="$repo/harnesses/pi"
if [ "$harness" = pi ] || [ "$harness" = omp ]; then mode=picture; case "${1:-}" in block | picture) mode="$1"; shift ;; esac; fi
if [ "$harness" = opencode ] || [ "$harness" = kilo ]; then mode=picture; case "${1:-}" in block | picture) mode="$1"; shift ;; esac; fi
while [ $# -gt 0 ]; do
  case "$1" in
    --fresh-roster) { [ "$harness" = kilo ] || [ "$harness" = omp ]; } && { echo "$harness always starts with an empty scratch roster" >&2; exit 2; }; fresh=1 ;;
    --raw) { [ "$harness" = kilo ] || [ "$harness" = claude ]; } || { echo "$usage" >&2; exit 2; }; raw=1 ;;
    --plugin) plugin="$(cd "${2:?--plugin needs a dir}" && pwd)"; build=0; shift ;;
    *) echo "$usage" >&2; exit 2 ;;
  esac
  shift
done
case "$harness:$mode" in
  claude:block | claude:picture | omp:block | omp:picture | opencode:block | opencode:picture | kilo:block | kilo:picture | pi:block | pi:picture) ;;
  *) echo "$usage" >&2; exit 2 ;;
esac
# Pi and omp load the packed package from a temp dir outside the repo, as users get it. Loaded from
# the checkout, the bundle's imports resolve to the repo's own Pi copy instead of the running host.
pack_pi() {
  (cd "$repo" && bun run build:pi >/dev/null)
  local pack
  pack="$(mktemp -d "${TMPDIR:-/tmp}/agent-pets-pi.XXXXXX")"
  (cd "$repo/harnesses/pi" && bun pm pack --destination "$pack" --quiet >/dev/null)
  tar -xzf "$pack"/*.tgz -C "$pack"
  plugin="$pack/package"
}
if [ "$harness" = opencode ]; then
  if [ "$build" = 1 ]; then
    grep -q '"build:opencode"' "$repo/package.json" || { echo "no build:opencode script yet: pass --plugin <dir>" >&2; exit 2; }
    (cd "$repo" && bun run build:opencode >/dev/null)
  fi
  [ -d "$plugin" ] || { echo "plugin dir $plugin not found" >&2; exit 2; }
elif [ "$harness" = kilo ]; then
  kilo_bin="$(command -v "${KILO_BIN:-kilo}")" || { echo "no kilo on PATH: install Kilo or set KILO_BIN" >&2; exit 2; }
  [ "$build" = 1 ] && (cd "$repo" && bun run build:kilo >/dev/null)
  [ -f "$plugin/tui.js" ] || { echo "kilo plugin dir $plugin has no tui.js" >&2; exit 2; }
elif [ "$harness" = omp ]; then
  omp_bin="$(command -v "${OMP_BIN:-omp}")" || { echo "no omp on PATH: install oh-my-pi or set OMP_BIN" >&2; exit 2; }
  [ -f "$plugin/package.json" ] || { echo "omp extension dir $plugin not found" >&2; exit 2; }
  [ -d "$repo/node_modules" ] || (cd "$repo" && bun install >/dev/null)
  [ "$build" = 1 ] && pack_pi
elif [ "$harness" = pi ]; then
  [ -f "$plugin/package.json" ] || { echo "pi extension dir $plugin not found" >&2; exit 2; }
  [ -d "$repo/node_modules" ] || (cd "$repo" && bun install >/dev/null)
  [ "$build" = 1 ] && pack_pi
else
  (cd "$repo" && bun run build:claude >/dev/null)
fi
run="$repo/.audit/verify/$(date +%Y%m%d-%H%M%S)"
mkdir -p "$run/backup"
roster="$HOME/.agent-pets/${harness/#claude/claude-code}/pets.json"
echo "$roster" > "$run/roster"
[ -f "$roster" ] && cp -p "$roster" "$run/backup/pets.json"
[ -f "$HOME/.claude/settings.json" ] && cp -p "$HOME/.claude/settings.json" "$run/backup/settings.json"
[ -n "$fresh" ] && rm -f "$roster"
echo "$harness" > "$run/harness"
{ [ "$harness" = kilo ] || [ "$harness" = omp ]; } && touch "$run/marker"
if [ "$harness" = opencode ]; then
  mkdir -p "$run/cwd"
  echo "$plugin" > "$run/plugin"
  draw=""; [ "$mode" = block ] && draw=block
  cmd=(sh -c 'cd "$1" && exec env AGENT_PETS_DRAW="$3" OPENCODE_CLI_CONFIG_CONTENT="{\"plugins\":[\"$2\"]}" opencode --standalone' sh "$run/cwd" "$plugin" "$draw")
  ready="ctrl+p commands"
elif [ "$harness" = kilo ]; then
  mkdir -p "$run/cwd" "$run/home" "$run/tmp" "$run/xdg/config/kilo" "$run/xdg/data" "$run/xdg/state" "$run/xdg/cache" "$run/mock"
  echo "$plugin" > "$run/plugin"
  bun "$(dirname "$0")/mock-model.mjs" "$run/mock/requests.jsonl" "$run/mock/port" >"$run/mock/out.log" 2>&1 &
  echo $! > "$run/mock/pid"
  for _ in $(seq 1 20); do [ -s "$run/mock/port" ] && break; sleep 0.25; done
  [ -s "$run/mock/port" ] || { echo "mock model did not start" >&2; kill "$(cat "$run/mock/pid")" 2>/dev/null; exit 1; }
  touch "$run/mock/requests.jsonl"
  cat > "$run/xdg/config/kilo/kilo.json" <<JSON
{"autoupdate":false,"share":"disabled","enabled_providers":["mock"],"model":"mock/echo",
 "provider":{"mock":{"npm":"@ai-sdk/openai-compatible","name":"Mock","options":{"baseURL":"http://127.0.0.1:$(cat "$run/mock/port")/v1","apiKey":"dummy"},"models":{"echo":{"name":"Echo"}}}}}
JSON
  echo "{\"plugin\":[\"$plugin\"]}" > "$run/xdg/config/kilo/tui.json"
  draw=""; [ "$mode" = block ] && draw=block
  cmd=(sh -c 'RUN="$1"; cd "$RUN/cwd" || exit 1
export HOME="$RUN/home" XDG_CONFIG_HOME="$RUN/xdg/config" XDG_DATA_HOME="$RUN/xdg/data" XDG_STATE_HOME="$RUN/xdg/state" XDG_CACHE_HOME="$RUN/xdg/cache" TMPDIR="$RUN/tmp" AGENT_PETS_DRAW="$3"
export KILO_DISABLE_AUTOUPDATE=1 KILO_DISABLE_CLAUDE_CODE=1 KILO_DISABLE_SHARE=1 KILO_DISABLE_MODELS_FETCH=1 KILO_DISABLE_SESSION_INGEST=1 KILO_TELEMETRY_DISABLED=1 DO_NOT_TRACK=1
[ -z "$4" ] && exec "$2"
sleep 1; set -- "$@" $(stty size)
exec script -qF "$RUN/raw.log" sh -c "stty rows $5 cols $6; exec \"$2\""' sh "$run" "$kilo_bin" "$draw" "$raw")
  ready="ctrl+p commands"
elif [ "$harness" = omp ]; then
  mkdir -p "$run/cwd" "$run/home/.omp/agent" "$run/tmp" "$run/mock"
  echo "$plugin" > "$run/plugin"
  bun "$(dirname "$0")/mock-model.mjs" "$run/mock/requests.jsonl" "$run/mock/port" >"$run/mock/out.log" 2>&1 &
  echo $! > "$run/mock/pid"
  for _ in $(seq 1 20); do [ -s "$run/mock/port" ] && break; sleep 0.25; done
  [ -s "$run/mock/port" ] || { echo "mock model did not start" >&2; kill "$(cat "$run/mock/pid")" 2>/dev/null; exit 1; }
  touch "$run/mock/requests.jsonl"
  # setupVersion marks omp's first-run wizard as done, so the pane opens straight at the prompt.
  echo "setupVersion: 3" > "$run/home/.omp/agent/config.yml"
  cat > "$run/home/.omp/agent/models.yml" <<YML
providers:
  mock:
    baseUrl: http://127.0.0.1:$(cat "$run/mock/port")/v1
    api: openai-completions
    auth: none
    models:
      - id: echo
        name: Echo Mock
        reasoning: false
        input: [text]
        contextWindow: 32000
        maxTokens: 1000
YML
  draw=""; [ "$mode" = block ] && draw=block
  cmd=(sh -c 'RUN="$1"; cd "$RUN/cwd" || exit 1
exec env -i PATH="$PATH" HOME="$RUN/home" PI_CODING_AGENT_DIR="$RUN/home/.omp/agent" TMPDIR="$RUN/tmp" PI_TUI_WRITE_LOG="$RUN/write.log" AGENT_PETS_DRAW="$3" TERM="$TERM" TERM_PROGRAM="$TERM_PROGRAM" TERM_PROGRAM_VERSION="$TERM_PROGRAM_VERSION" COLORTERM="$COLORTERM" LANG="${LANG:-en_US.UTF-8}" "$2" --offline --no-session --no-title --model mock/echo -e "$4"' sh "$run" "$omp_bin" "$draw" "$plugin")
  ready="Echo Mock"
elif [ "$harness" = pi ]; then
  mkdir -p "$run/cwd" "$run/pi-agent"
  echo "$plugin" > "$run/plugin"
  draw=""; [ "$mode" = block ] && draw=block
  cmd=(sh -c 'cd "$1" && exec env PI_CODING_AGENT_DIR="$2" PI_TUI_WRITE_LOG="$3" AGENT_PETS_DRAW="$4" pi --offline --no-session -ne -e "$5"' sh "$run/cwd" "$run/pi-agent" "$run/write.log" "$draw" "$plugin")
  ready="%/"
else
  flag=0; [ "$mode" = picture ] && flag=1
  rec=(); [ -n "$raw" ] && rec=(python3 "$repo/.claude/skills/verify/bin/ptyrec.py" "$run/raw.log")
  cmd=(env "CLAUDE_CODE_FORCE_TERMINAL_IMAGES=$flag" ${rec[@]+"${rec[@]}"} claude --plugin-dir "$repo/harnesses/claude-code"
    --settings "{\"env\":{\"CLAUDE_CODE_FORCE_TERMINAL_IMAGES\":\"$flag\"}}")
  ready="auto mode\|shift+tab"
fi
block="$(rex run --split=below --ratio 35 --focus=false -b "${REX_BLOCK:?run inside Rex}" -- "${cmd[@]}" | tail -1)"
echo "$block" > "$run/block"
echo "$mode" > "$run/mode"
for _ in $(seq 1 40); do
  if rex capture -b "$block" 2>/dev/null | grep -q "$ready"; then break; fi
  sleep 0.5
done
sleep 2
echo "RUN=$run BLOCK=$block"
