---
name: demo-run
description: Get a published demo ready for the stage and run it - write the run of show, set up the stream overlay, rehearse, reset the votes, read the live results, and wrap up after the talk. Use when the user is about to present, asks for a run of show or a checklist, wants the votes reset or counted, asks about OBS or the overlay, or the demo misbehaves during a talk.
---

# Run the show

During a talk, people are watching the screen. Keep messages to one or two lines and
make one small change at a time.

## How a talk runs

The presenter opens `/deck` (the browser asks for a password: any user name, and the
presenter token), presses **P** for the presenter window, and keeps that window on the
second screen. From there they drive three things:

- **The audience page** follows the slides through five stages: intro, vote, demo,
  polls, thanks. **Close vote** ends the vote while the vote slide is still up.
- **The overlay**, a browser source in OBS above the screen capture: slides on stream
  (O), the QR card (Q), and one question at a time (**Show on stream**).
- **The winner**: live by default, or picked by hand with the keys 1 to 9.

## Before: write the run of show

Write `DEMO.md` for this talk (the one in the repo is from the first talk, a good model
for the shape):

1. **A checklist before sharing the screen**, in the order it is done: set `DEMO_OPEN`
   to `"true"` and publish if the demo was closed; open `/deck` and give the password;
   press P, then H to hide the bar; copy the overlay address into OBS; post the demo's
   link in the chat; reset the votes; check the live dot on the `vote` slide is in the
   accent color; press Restart clock at the handover.
2. **The order**: one row per slide or group, with the planned time from each slide's
   `time` and the stage the audience page is on.
3. **One section per vote option**: what the presenter does and says when it wins, with
   any prompt or command to paste, ready to copy.
4. **If something breaks**: the fallback for each live part (see below).

Done when a person who has not seen the talk could run it from the file.

## Rehearse

Run it once against the published demo, not localhost: open the page on a real phone,
step the deck to the vote slide, vote, react, send a question, and watch all three
arrive in the deck, the presenter window and the overlay. Time it with the presenter
clock. Then reset.

## Reset the votes

```sh
./scripts/reset-votes.sh
```

It deletes every vote, poll answer, reaction and question, starts a new round and puts
the page back on its intro. It reads the token from the file `setup.sh` made; you never
see it. Ask before you run it on a demo that may be in use: it cannot be undone.

## Read the results

```sh
curl -fsS "$DEMO_URL/api/results"     # live counts and the stage, no key needed
./scripts/results.sh                  # the last day's demo_vote events from PostHog
```

`results.sh` needs `POSTHOG_PERSONAL_API_KEY`. Never ask for a key in chat: ask with
Arakun's secret card (`request_secret`, or `list_saved_secrets` first), then run the
script through `run_with_secrets`.

## When something breaks on stage

| What you see | Do |
| --- | --- |
| "Voting is closed" on a phone | The stage is not `vote`. In the presenter window press **Vote**, or go to the vote slide with "The page follows the slides" ticked. |
| The page does not follow the slides | The presenter window is closed, or the box is unticked. The stage buttons work by hand. |
| The live dot is gray | The deck cannot reach the API. Check the address in the browser. The presenter picks the winner by hand: keys 1 to 9, 0 for live. |
| "Too many votes from this network" | Everyone is on one Wi-Fi. Raise `limits.votersPerNetwork` and publish, or have people use mobile data. |
| The overlay shows a line about `?key=` | The address in OBS has no key. Copy it again from the presenter window. |
| Votes from an earlier run | Reset. |
| Every page says there is no demo | `DEMO_OPEN` is `"false"`. Set it to `"true"` and publish (`demo-publish` skill). |
| Publishing fails mid-talk | The change is already on screen locally. Carry on; publish after. |

## After

- Save the deck: `./scripts/artifact.sh <talk-name>`, then share it from Arakun's Artifacts tab.
- Read the questions in the presenter window before the next reset deletes them, and
  give the user the list.
- Give the final counts from `/api/results`.
- Ask whether to close the demo until the next talk (`demo-publish` skill, "Between talks").
