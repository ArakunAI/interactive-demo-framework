#!/usr/bin/env bash
# Saves the live deck as one file in artifacts/, with its config and the demo's address
# written in. The copy opens in Arakun's Artifacts tab, from disk, or from a share link,
# and keeps reading the live votes while the demo stays up. The presenter token is not in it;
# the script of the talk is.
#
#   ./scripts/artifact.sh              writes artifacts/demo-deck.html
#   ./scripts/artifact.sh my-talk      writes artifacts/my-talk.html
set -euo pipefail
cd "$(dirname "$0")/.."
. scripts/_lib.sh

name="${1:-demo-deck}"
# artifacts/deck.html is the deck of the first talk, kept as it was presented.
[ "$name" != "deck" ] || { echo "artifacts/deck.html is kept as it is. Pick another name." >&2; exit 1; }
need_url
token="${PRESENTER_TOKEN:-$(cat "$(token_file)" 2>/dev/null || true)}"
[ -n "$token" ] || { echo "No presenter token. Set PRESENTER_TOKEN or write it to $(token_file)." >&2; exit 1; }
mkdir -p artifacts
# ?export: the Worker leaves the token out of this copy. The password goes to curl on
# stdin, so it is not in the process list.
printf 'user = "presenter:%s"\n' "$token" | curl -fsS -K - "$(demo_url)/deck?export" -o "artifacts/$name.html"
grep -q '<meta name="demo-origin" content="http' "artifacts/$name.html" ||
  { echo "$(demo_url)/deck did not come from the demo's Worker." >&2; rm "artifacts/$name.html"; exit 1; }
echo "Wrote artifacts/$name.html"
