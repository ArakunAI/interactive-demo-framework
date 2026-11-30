#!/usr/bin/env bash
# Run once per Cloudflare account, for the first publish. It:
#   1. publishes the demo (./scripts/deploy.sh),
#   2. makes a presenter token, keeps it in a file outside the repo, and gives it to the Worker.
# Safe to run again: an existing token file is kept.
# Needs `npx wrangler login` first. The token is never printed.
set -euo pipefail
cd "$(dirname "$0")/.."
. scripts/_lib.sh

./scripts/deploy.sh

file=$(token_file)
if [ ! -s "$file" ]; then
  mkdir -p "$(dirname "$file")"
  (umask 077; openssl rand -hex 24 > "$file")
  echo "Made a presenter token: $file"
fi
tr -d '\n' < "$file" | wrangler secret put PRESENTER_TOKEN >/dev/null
echo "The Worker $(conf name) has the presenter token."
echo "It is the password of /deck (any user name). Copy it from $file when the browser asks."
