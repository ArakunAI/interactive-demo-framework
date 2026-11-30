# Run of show

PostHog Community Demo Day, Mon Nov 30, 12:00 Chicago time, on PostHog's Discord.
Arakun goes first. About 5 minutes.

## Before you share your screen

- [ ] Open this repo as a project in Arakun.
- [ ] Turn on Redacted mode. Turn off system notifications.
- [ ] Open `slides/index.html` in Chrome. Press **P** for the presenter window, then **H**
      to hide the control bar. Share only the slides window.
- [ ] The vote page is live at https://arakun-demo.rikvisser.dev, and the link is in the chat.
- [ ] The phone is paired and the screen is readable on camera.
- [ ] Save `POSTHOG_PERSONAL_API_KEY` in Arakun's secret card once, before the call, so the
      results check works in demo 4. Or let the card come up live in demo 4.
- [ ] `git checkout -- site` so every demo starts from the clean page.
- [ ] Reset the votes right before you go on: **Reset votes** in the presenter window, or
      `./scripts/reset-votes.sh`.
- [ ] Open slide 14 and check the dot is amber. Grey means the slides can't reach the vote API.

## Order

| Slide | What happens |
| --- | --- |
| 01–13 | The story. Karlo's month, in numbers. |
| 14 | Vote. Give it 30 seconds. |
| — | Switch to Arakun. Show the demo that won (below). About 90 seconds. |
| 15 | The winner and the percentages fill in by themselves. Press 1–4 to override, 0 for live. |
| 16 | 11 installs. Ask the feedback question. |
| 17 | arakun.dev, the stars. Thank Brittany. |

Slide 14 shows the votes coming in live. Switch to the demo that leads when you're ready.
The same votes also go to PostHog as `demo_vote`: show them in Arakun's PostHog tab
(Events, filter `demo_vote`), or ask an agent "Show me the vote counts" (demo 4).

## The four demos

Paste the prompts as they are. Each one is small and finishes in about a minute.

### 1 · I can't tell which agent needs me

Start three sessions. One of them stops to ask you something.

1. `Add a footer link to https://github.com/ArakunHQ/arakun with a small GitHub icon.`
2. `Make the vote buttons work well on a 320 px wide phone.`
3. `Add a share button after someone votes. Ask me which sites to share to before you write any code.`

Say: "I'm not watching any of them." Point at the island and the sidebar: session 3 is
waiting for you. Answer it.

### 2 · My agents step on each other

Open three panes side by side (Ctrl+D twice). Give each pane a session in its own
environment, and paste one prompt in each. All three edit `site/index.html`.

1. `After someone votes, show a short thank-you animation in amber.`
2. `Add a copy button next to the install command in the footer.`
3. `Add a line under the title: "Results at the end of the demo."`

Say: "Same file, three agents. Each one has its own copy of the repo, so none of them
breaks the others." Show the three diffs.

### 3 · I have to sit and watch

`Publish the vote page.`

The agent runs `./scripts/deploy.sh`, which needs your permission. Stand up, step away
from the desk and approve it on the phone, on camera. Then open the page.

### 4 · I paste secrets into chat

`Show me the vote counts so far.`

The agent needs a PostHog personal API key. It asks with Arakun's secret card, not a
message. Type the key in the card. Say: "The agent never sees the key. The chat only
shows that I saved it." The counts come back.

## If something breaks

- An agent is slow: keep talking over the others. The winner is enough.
- Votes don't show up: count the replies in the Discord chat instead.
- Deploy fails: the change is already on screen. Publishing is a bonus.
