# Arakun at PostHog Community Demo Day

The repo we run Arakun on, live, at PostHog's Community Demo Day on Nov 30, 2026.

| Path | What it is |
| --- | --- |
| `artifacts/deck.html` | The presentation, as an Arakun artifact: it shows in the Artifacts tab, and Share makes a link on artifacts.arakun.dev. Open it in Chrome to present. |
| `site/index.html` | The vote page the audience opens. It shows live results after you vote and sends `demo_vote` to PostHog. The agents edit it live. |
| `src/worker.js` | The audience API: votes, the agent poll, reactions and questions, in D1. Questions and reset need the token. |
| `migrations/` | The D1 table. |
| `scripts/results.sh` | Prints the vote counts. Needs `POSTHOG_PERSONAL_API_KEY`. |
| `scripts/reset-votes.sh` | Deletes every vote and starts a new round. Needs the reset token. |
| `scripts/deploy.sh` | Publishes `site/` to Cloudflare with wrangler. Claude Code asks before it runs. |
| `DEMO.md` | Run of show, checklist and the prompts for each demo. |
| `CLAUDE.md` | Rules for the agents: English, small changes, secrets through the card. |

## Slides

| Key | Does |
| --- | --- |
| → / Space / ← | Next, previous |
| H | Hide or show the control bar |
| P | Presenter window: the script as a teleprompter, slide and total timers, live votes, agents, reactions and questions. It stays on the same slide as the main window. |
| + / − (presenter) | Script text size |
| F | Full screen |
| 1–4 on slide 15 | Pick the winner by hand. 0 goes back to the live result. |

Slides 14 and 15 read the live votes from `https://arakun-demo.rikvisser.dev/api/results` every 2 seconds:
the bars and the count on 14, the winner and the percentages on 15.

## Vote page

Live at **https://arakun-demo.rikvisser.dev** (Worker `arakun-demo-day` in Rik's RIVI
Cloudflare account, which owns the zone). Open `site/index.html` in a browser to try it
locally. To publish, log in with `npx wrangler login` once, then run `./scripts/deploy.sh`.
The slides and the QR code (`site/qr.svg`) point at this address.

The page shows the results only after you vote, so they don't sway anyone. You can change
your vote; it never counts twice. More than 6 voters from one network get refused.

### Reset the votes

A reset deletes every vote and starts a new round. Phones that voted before see
"New round. Vote again." and can vote again. It needs the reset token: the Worker
secret `RESET_TOKEN`, with a copy in `~/.config/arakun-demo-day/reset-token` on Rik's
machine (never in this repo).

- **Presenter window:** press **P** on the slides, then **Reset votes**. It asks for the
  token once and remembers it in that browser.
- **Terminal:** `./scripts/reset-votes.sh` (reads `RESET_TOKEN` or the file above).

To change the token: write a new one to the file, then
`tr -d '\n' < ~/.config/arakun-demo-day/reset-token | npx wrangler secret put RESET_TOKEN`.
