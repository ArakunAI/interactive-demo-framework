#!/usr/bin/env bash
# Publishes site/ to Cloudflare, with the deck at /deck/ behind a password.
# Claude Code asks before it runs this (see .claude/settings.json), so the
# permission shows up on the phone.
set -euo pipefail
cd "$(dirname "$0")/.."
# The deck lives in artifacts/; copy it next to the page for this upload only.
mkdir -p site/deck
cp artifacts/deck.html site/deck/index.html
npx --yes wrangler@4 deploy
