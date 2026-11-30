#!/usr/bin/env bash
# Publishes site/ to Cloudflare. Claude Code asks before it runs this
# (see .claude/settings.json), so the permission shows up on the phone.
set -euo pipefail
cd "$(dirname "$0")/.."
npx --yes wrangler@4 deploy
