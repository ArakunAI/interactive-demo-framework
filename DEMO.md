# Run of show

> This is the run of show from the morning of the first talk, kept as it was. It goes with
> `artifacts/deck.html` and the first vote page. The talk itself ran a later version, with
> stages and the stream overlay; that version is what the framework is built from.
> For a new talk, write a new one: the `demo-run` skill says what goes in it.

PostHog Community Demo Day, Mon Nov 30, 12:00 Chicago time, on PostHog's Discord.
Arakun goes first. The script is planned at 7:08; Brittany's limit is 10 minutes.

## Before you share your screen

- [ ] Open this repo as a project in Arakun.
- [ ] Turn on Redacted mode. Turn off system notifications.
- [ ] Open `artifacts/deck.html` in Chrome. Press **P** for the presenter window, then **H**
      to hide the control bar. Share only the slides window. Keep the presenter window on
      your other screen: it is your script.
- [ ] In the presenter window, click **Show questions** and paste the token from
      `~/.config/arakun-demo-day/reset-token`. It remembers it.
- [ ] The vote page is live at https://arakun-demo.rikvisser.dev, and the link is in the chat.
- [ ] The phone is paired and the screen is readable on camera.
- [ ] Save `POSTHOG_PERSONAL_API_KEY` in Arakun's secret card once, before the call, so the
      results check works in demo 4. Or let the card come up live in demo 4.
- [ ] `git checkout -- site` so every demo starts from the clean page.
- [ ] Reset the votes right before you go on: **Reset votes** in the presenter window, or
      `./scripts/reset-votes.sh`.
- [ ] Open slide 14 and check the dot is amber. Grey means the slides can't reach the vote API.
- [ ] Press **Restart clock** in the presenter window when Brittany hands over.

## Order

| Slide | Plan | What happens |
| --- | --- | --- |
| 01–13 | 2:28 | The story. Karlo's month, in numbers. |
| 14 | 2:40 | Vote (about 20 s), then switch to Arakun and show the demo that leads. |
| 15 | 0:15 | The winner and the percentages fill in by themselves. Press 1–4 to override, 0 for live. |
| 16 | 0:45 | 11 installs. The agent poll fills in live. Read one question from the page. |
| 17 | 0:20 | This deck is an artifact: the Artifacts tab, and Share by link. |
| 18 | 0:20 | How the vote worked: phone, Worker, this deck, and PostHog. |
| 19 | 0:20 | arakun.dev, the stars. Thank Brittany. |

## What the audience can do

After they vote, the page opens three more things:

- **React:** "I need this", "Wow", "Show me more". Each one rises up the right side of
  whatever slide is on screen. One per phone every 1.5 seconds.
- **Which agent first:** Claude Code, Codex, Cursor, OpenCode, Droid, Other. Live bars on slide 16.
- **Ask Rik:** questions go only to the presenter window, never to the shared slides.

## The presenter window

Your script, big. *Amber words* are the ones to stress; boxes like `PAUSE` and
`SWITCH TO ARAKUN` are cues, not words to say. "Number N" and "#N" fill in with the
live leader. At the top: time on this slide against its plan, the total, and whether
you are ahead or behind. **+** and **−** change the text size.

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
2. `Add a light mode that follows the phone's system setting.`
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

## After the call

- Share the deck: open it in Arakun's Artifacts tab, press **Share**, and post the
  artifacts.arakun.dev link in the chat. The shared copy is the deck as it was then;
  its live parts keep reading the vote page while that stays up.
- Post the GitHub star count, as slide 19 promises.
