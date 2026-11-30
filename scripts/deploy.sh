#!/usr/bin/env bash
# Publishes the demo to Cloudflare: checks the config, then uploads the Worker and site/.
# Claude Code asks before it runs this (see .claude/settings.json), so the permission
# shows up on the phone. The first time, run ./scripts/setup.sh instead: it also makes
# the presenter token.
set -euo pipefail
cd "$(dirname "$0")/.."
. scripts/_lib.sh

./scripts/check.sh
wrangler deploy
url=$(demo_url)
[ -z "$url" ] || echo "Live at $url  ·  deck at $url/deck"
