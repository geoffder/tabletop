#!/bin/bash
# Bundle a TypeScript bench with plain esbuild and run it under node, inside the devcontainer:
#   docker exec -u node -w /workspace/tmp/<game>/culling tabletop-tabletop-1 bash -lc \
#     '/workspace/.agents/skills/sdf-culling/scripts/bench.sh compare.ts'
# Plain esbuild compiles as Vite serves the /looks page. tsx compiles with keepNames, which wraps
# every closure made inside a field in a naming call: it cost 8% of the archer's render and
# hides what the field itself costs.
set -euo pipefail
entry=$1
shift
esbuild=$(ls -d /workspace/node_modules/.pnpm/esbuild@*/node_modules/esbuild/bin/esbuild | tail -1)
"$esbuild" "$entry" --bundle --platform=node --format=esm --log-level=warning \
    --outfile="build/${entry%.ts}.mjs"
node "build/${entry%.ts}.mjs" "$@"
