#!/usr/bin/env bash
# Deletes every vote and starts a new round. Phones that voted before can vote again.
# Needs the reset token in RESET_TOKEN, or in the file ~/.config/arakun-demo-day/reset-token.
set -euo pipefail
token="${RESET_TOKEN:-$(cat "$HOME/.config/arakun-demo-day/reset-token" 2>/dev/null || true)}"
[ -n "$token" ] || { echo "No reset token. Set RESET_TOKEN or write it to ~/.config/arakun-demo-day/reset-token." >&2; exit 1; }
curl -fsS -X POST "${VOTE_URL:-https://arakun-demo.rikvisser.dev}/api/reset" -H "Authorization: Bearer $token"
echo
