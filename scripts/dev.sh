#!/usr/bin/env bash
# Runs the demo on this machine: the page at http://localhost:8787, the deck at /deck
# (any user name, password "dev"). Its state lives under .wrangler/.
set -euo pipefail
cd "$(dirname "$0")/.."

node scripts/check.mjs
[ -f .dev.vars ] || echo 'PRESENTER_TOKEN=dev' > .dev.vars
port="${PORT:-8787}"
exec npx --yes wrangler@4 dev --local --port "$port"
