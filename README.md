# Arakun at PostHog Community Demo Day

The repo we run Arakun on, live, at PostHog's Community Demo Day on Nov 30, 2026.

| Path | What it is |
| --- | --- |
| `slides/index.html` | The presentation. Open it in Chrome. |
| `site/index.html` | The vote page the audience opens. It sends `demo_vote` to PostHog. The agents edit it live. |
| `scripts/results.sh` | Prints the vote counts. Needs `POSTHOG_PERSONAL_API_KEY`. |
| `scripts/deploy.sh` | Publishes `site/` to Cloudflare with wrangler. Claude Code asks before it runs. |
| `DEMO.md` | Run of show, checklist and the prompts for each demo. |
| `CLAUDE.md` | Rules for the agents: English, small changes, secrets through the card. |

## Slides

| Key | Does |
| --- | --- |
| → / Space / ← | Next, previous |
| H | Hide or show the control bar |
| P | Presenter window with notes and a clock. It stays on the same slide as the main window. |
| F | Full screen |
| 1–4 on slide 15 | Set the vote winner |

## Vote page

Live at **https://arakun-demo.rikvisser.dev** (Worker `arakun-demo-day` in Rik's RIVI
Cloudflare account, which owns the zone). Open `site/index.html` in a browser to try it
locally. To publish, log in with `npx wrangler login` once, then run `./scripts/deploy.sh`.
The slides still point at `arakun.dev/vote`; that needs a route on the arakun.dev site.
