#!/usr/bin/env bash
# Builds the app against a local backend and runs the end-to-end tests:
#   npm run e2e [-- <playwright arguments>]     run them
#   npm run e2e -- --serve                      only serve it, to try things by hand
# Needs go, initdb and postgres (15+) in PATH and a checkout of sxsw-mcp
# (SXSW_MCP, default ../sxsw-mcp).
set -euo pipefail
cd "$(dirname "$0")/.."
mcp="${SXSW_MCP:-../sxsw-mcp}"
port="${PORT:-4175}"
tmp="$(mktemp -d)"
pids=()
stop() {
	for p in "${pids[@]}"; do kill -INT "$p" 2>/dev/null || true; done
	wait 2>/dev/null || true
	rm -rf "$tmp"
}
trap stop EXIT

(cd "$mcp" && go test -c -o "$tmp/sxsw.test" ./cmd/sxsw)
SXSW_DEVSERVER="$tmp/dev.json" "$tmp/sxsw.test" -test.run '^TestDevServer$' -test.timeout 0 >"$tmp/api.log" 2>&1 &
pids+=($!)
for _ in $(seq 100); do [ -s "$tmp/dev.json" ] && break; sleep 0.2; done
[ -s "$tmp/dev.json" ] || { cat "$tmp/api.log"; exit 1; }
get() { node -p "JSON.parse(require('fs').readFileSync('$tmp/dev.json')).$1"; }

export SXSW_DEV=1 DEV_API="$(get api)" DEV_ISSUER="$(get issuer)" DEV_PUBLIC_URL="http://localhost:$port"
export OIDC_CLIENT_SECRET=dev SESSION_KEY="$(head -c 32 /dev/urandom | base64)"
export CONTROL="$(get control)" BASE_URL="$DEV_PUBLIC_URL"
npx vite build >"$tmp/build.log" 2>&1 || { cat "$tmp/build.log"; exit 1; }
node node_modules/vite/bin/vite.js preview --port "$port" --strictPort >"$tmp/web.log" 2>&1 &
pids+=($!)
for _ in $(seq 100); do curl -s -o /dev/null "$BASE_URL/robots.txt" && break; sleep 0.2; done

if [ "${1:-}" = --serve ]; then
	echo "$BASE_URL (API $DEV_API)"
	wait
fi
npx playwright test "$@" || { rc=$?; echo "--- web"; tail -20 "$tmp/web.log"; echo "--- api"; grep -v listening "$tmp/api.log" | tail -20; exit $rc; }
