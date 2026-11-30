---
name: demo-new
description: Set up the interactive demo for a new talk by writing demo.config.json - the vote question and its options, polls, reactions, the question box, the call to action, and what the audience page says before and after. Use when the user has a new talk, event or audience, or wants to change what the audience is asked.
---

# A new talk

A talk is one file, `demo.config.json`. [docs/config.md](../../../docs/config.md) is the
reference for every field and limit; read it before you write. `examples/acme.config.json`
is a second complete file to copy from.

## 1. Find the turn of the talk

The vote is not a survey. It decides what the presenter does next, live. Before writing
anything, get these from the user, and ask only for what they have not said:

- The event, its date, and who presents.
- What they will show, and which parts they can show in any order. Each of those is a
  vote option.
- What they want from the audience afterwards (install, sign up, star, book a call).

Done when you can say the vote in one sentence: "The audience picks X, and the presenter
then shows Y."

## 2. Write the config

Replace the talk in `demo.config.json`; keep `brand` unless the user asks for a rebrand
(that is the `demo-rebrand` skill). Rules that make a vote work on a phone, in a room:

- The question names a pain or a wish in the audience's words, and ends in a question mark.
- 3 or 4 options. Each is a full sentence someone would say out loud, about the same
  length, with no overlap. Give each an `answer`: the one line the winner slide shows.
- Every option must be something the presenter can really show. No decoys.
- One poll at most to start with, on something the team wants to learn. A poll nobody
  reads on stage is noise.
- 2 or 3 reactions, two or three words each.
- `intro`: what the page says while people arrive. `thanks`: the last words, pointing at the `cta`.
- `cta`: the single next step, as a command or a link.
- Leave `deck.slides` as they are, or empty. Slides are the `demo-deck` skill.

Changing the options of a demo that already has votes moves those votes (they are stored
by number). Tell the user to reset the votes after publishing.

## 3. Check and look

```sh
./scripts/check.sh
./scripts/dev.sh        # in a dock terminal: arakun run --port 8787 --ready "Ready on" ./scripts/dev.sh
```

The page follows the stage, and it starts on `intro`. Open http://localhost:8787/deck
(any user name, password `dev`), press P, and use the stage buttons in the presenter
window: Vote, Close vote, Polls, Thanks. On http://localhost:8787, vote, tap a reaction,
answer the poll, send a question. Done when the check passes and you have seen the page
in all five stages.

Then say what is left: slides (`demo-deck`), publishing (`demo-publish`), rehearsal (`demo-run`).
