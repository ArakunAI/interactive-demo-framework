# Demo Day repo

This repo is used live, on screen, at the PostHog Community Demo Day. People watch
every message you write.

- Answer in English. Keep messages short and plain.
- Keep each change small. The page is `site/index.html`: one file, no build step.
- Use the brand: black `#0b0b0b`, white `#f2f2f2`, one amber accent `#ffb547`,
  Geist and Geist Mono. No other colors.
- Don't touch `artifacts/deck.html`. That is the presentation.
- Don't rename the `demo_vote` event or its `option` property. The vote count reads them.
- To publish, run `./scripts/deploy.sh`. Don't call wrangler any other way.
- Secrets: never ask for an API key, token or password in a chat message. Ask with
  Arakun's secret card (the `request_secret` tool), then run the command with
  `run_with_secrets`. `scripts/results.sh` needs `POSTHOG_PERSONAL_API_KEY` this way.
- When you need a decision from the person, ask one short question and stop.
