---
name: demo-deck
description: Write or edit the slides and the speaker script of the demo deck, under deck.slides in demo.config.json. Use when the user asks for slides, a deck, speaker notes, a script or timing, or wants to turn an outline into a talk.
---

# The deck

Slides are data: the list `deck.slides` in `demo.config.json`. The deck (`site/deck.html`)
draws them, sizes the text to fit and wires the live parts. Don't edit `site/deck.html`
to make a slide, and never touch `artifacts/deck.html`.

Slide types, their fields, the marks in text and the script marks: "deck" in
[docs/config.md](../../../docs/config.md). Read it first. `demo.config.json` as shipped
is a full 12-slide talk to learn from.

## The arc

A deck here builds to the vote and pays it off:

1. **Why** (a few `title` and `number` slides): the audience's problem, in figures they can check.
2. **`vote`**: the turn. Plan the most time here; the presenter closes the vote, leaves
   the slides to demo what leads, then comes back.
3. **`winner`**: what they picked, in one line.
4. **`poll`**, `cards` or `flow` if there is more to say.
5. **`link`**: the one next step, with its QR code.

The audience page follows this arc by itself: each slide type sets a stage ("Stages" in
the reference). Set `stage` on a slide only where the page should show something else,
such as `"stage": "thanks"` on the slides after the last poll.

## Rules

- One idea per slide. A slide with a figure has one figure. Many short slides beat a few
  full ones: 5 to 15 seconds each is normal.
- Use the type that fits before reaching for `html`. `html` is for the one slide no type fits.
- Titles under about 60 characters. The deck shrinks long text to fit; small text means
  the slide says too much.
- One `**underline**` per slide, and `*accent*` on the words the sentence turns on.
- Every figure is real and the user gave it to you. Never invent a number for a slide.
- Every slide gets `notes` and a `time`. Write notes as speech: short lines, `[pause]`
  where the slide needs a beat, `[next]` at the end. On the `vote` slide, add one
  `- N · ...` line per option with what to say while demoing it, use `Number N` for
  the live leader, and put `[press Close vote]` where the vote should end.

## Check

```sh
./scripts/check.sh      # prints the planned length: "12 slides planned at 5:58"
```

Compare the planned length with the slot the user has, and say so if it is over. Then
run `./scripts/dev.sh`, open http://localhost:8787/deck (any user name, password `dev`),
and step through every slide (→). Open the presenter window (P): read one slide's script,
and watch "Audience page" change stage as you step. Done when every slide fits its
frame, the live slides show a colored dot, the stages are right, and the plan fits the slot.
