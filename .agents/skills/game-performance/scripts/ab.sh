#!/bin/bash
# A/B of injected CSS in WebKit on a phone stand-in: the worst frame of each tap, per variant.
#   GAME_UI=<slug>-ui PORT=<port> ab.sh RUNS TAPS_FILE 'label=css' ...
# TAPS_FILE: the scenario's name on its first line, then one tap selector per line (a leading !
# dispatches a click instead of tapping, for targets another layer covers). Each variant runs
# RUNS times; an empty css ('baseline=') still injects a no-op rule, so every run carries one
# style tag. Run on the host; perf.mjs runs in the container named by CONTAINER. ROOT is the
# title's checkout as the container sees it (a worktree: /workspace/tmp/<slug>-wt); PERF overrides
# which perf.mjs runs.
set -e
runs=$1; taps=$2; shift 2
container=${CONTAINER:-tabletop-tabletop-1}
root=${ROOT:-/workspace}
perf=${PERF:-$root/.agents/skills/new-game/scripts/perf.mjs}
mapfile -t lines < <(grep -v '^\s*$' "$taps")
scenario=${lines[0]}
for variant in "$@"; do
  label=${variant%%=*}; css=${variant#*=}
  for i in $(seq "$runs"); do
    worst=$(docker exec -u node -w "$root" -e ROOT="$root" -e GAME_UI="$GAME_UI" -e PORT="${PORT:-5173}" \
      -e BROWSER=webkit -e MOVE_MS="${MOVE_MS:-1500}" -e CSS="$css" "$container" \
      node "$perf" "$scenario" "${lines[@]:1}" 2>/dev/null |
      python3 -c "import json,sys; print(*[m['worst'] for m in json.load(sys.stdin)['moves']])")
    echo "$label: $worst"
  done
done
