#!/usr/bin/env bash
# Prints today's vote counts from Arakun's PostHog project.
# Needs a PostHog personal API key with query read access in POSTHOG_PERSONAL_API_KEY.
# Agents: never ask for the key in chat. Ask for it with Arakun's secret card
# (request_secret) and run this script through run_with_secrets.
set -euo pipefail

: "${POSTHOG_PERSONAL_API_KEY:?Set POSTHOG_PERSONAL_API_KEY (a PostHog personal API key)}"
PROJECT_ID="${POSTHOG_PROJECT_ID:-736741}"
HOST="${POSTHOG_HOST:-https://us.posthog.com}"

query="SELECT toString(properties.option) AS option, count() AS votes
FROM events
WHERE event = 'demo_vote' AND timestamp > now() - INTERVAL 1 DAY
GROUP BY option ORDER BY votes DESC"

curl -fsS "$HOST/api/projects/$PROJECT_ID/query/" \
  -H "Authorization: Bearer $POSTHOG_PERSONAL_API_KEY" \
  -H 'Content-Type: application/json' \
  -d "$(jq -n --arg q "$query" '{query: {kind: "HogQLQuery", query: $q}}')" |
  jq -r '.results[] | "#\(.[0])  \(.[1]) votes"'
