#!/usr/bin/env bash
# Deletes every vote, poll answer, reaction and question, and starts a new round.
# Phones that voted before can vote again, and the audience page goes back to its intro.
# Needs the presenter token in PRESENTER_TOKEN, or in the file ./scripts/setup.sh made.
set -euo pipefail
cd "$(dirname "$0")/.."
. scripts/_lib.sh

need_url
token="${PRESENTER_TOKEN:-$(cat "$(token_file)" 2>/dev/null || true)}"
[ -n "$token" ] || { echo "No presenter token. Set PRESENTER_TOKEN or write it to $(token_file)." >&2; exit 1; }
curl -fsS -X POST "$(demo_url)/api/reset" -H "Authorization: Bearer $token"
echo
