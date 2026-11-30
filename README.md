<img src="site/brand/favicon.svg" width="64" height="64" alt="">

# Arakun Demo

A framework for talks where the audience takes part. People open a page on their phone,
vote, react and ask; the slides and the stream show it as it happens, and you demo what won.

We built it for Arakun's talk at PostHog's Community Demo Day (Nov 30, 2026), then took
the talk out of the code. One file, `demo.config.json`, now holds the brand, the
questions and the slides. Change that file and it is your talk, in your colors. The file
in this repo is that first talk, as it was presented.

## What you get

- **A vote.** One question, 2 to 9 options. The presenter opens and closes it. Results
  show only after you vote, so they don't sway anyone. One vote per phone; you can change it.
- **A page that follows the talk.** Intro, the vote, the winner, the polls, thanks: the
  audience page moves with the slides, or the presenter sets it by hand.
- **Polls.** More questions, with live bars on a slide.
- **Reactions.** Buttons on the phone, open the whole talk. Each tap rises up the side
  of the slide and of the stream.
- **Questions.** People write to the presenter. One click puts a question on the stream.
- **A deck.** Slides written as data: titles, big numbers, grids, cards, flows, the live
  vote, the winner, a poll, a closing link with a QR code.
- **A presenter window.** Your script as a teleprompter, a clock per slide and for the
  talk, your pace, the live votes, and the controls for everything above.
- **An overlay for the stream.** A browser source for OBS: your slides over the screen
  capture, a QR card, a question card and the reactions.
- **Your brand.** Four colors, two fonts and a logo. Every gray is mixed from those.
- **Analytics, if you want them.** Each vote goes to PostHog as `demo_vote`.

It runs on one Cloudflare Worker with one Durable Object. There is no build step,
nothing to install and no database to create.

## Try it

You need [Node](https://nodejs.org/) 22.13 or newer.

```sh
./scripts/dev.sh
```

| Open | What it is |
| --- | --- |
| http://localhost:8787 | The audience page. |
| http://localhost:8787/deck | The slides. Any user name, password `dev`. Press **P** for the presenter window. |

In the presenter window, go to the vote slide: the audience page opens the vote. To see
another brand, copy `examples/acme.config.json` over `demo.config.json` and restart.

## Make it yours

1. Edit `demo.config.json`. [docs/config.md](docs/config.md) describes every field.
2. Run `./scripts/check.sh`. It reads the file the way the Worker does and lists what is wrong.
3. In `wrangler.jsonc`, change `name`, and add your domain if you have one.
4. Log in with `npx wrangler login`, then run `./scripts/setup.sh` once. It publishes
   and makes the presenter token.
5. After that, `./scripts/deploy.sh` publishes a change.

With a coding agent, ask for it in words. The skills in `.claude/skills/` know the steps:

| Skill | Ask for it like this |
| --- | --- |
| `demo-new` | "Set up the demo for my talk at JSConf." |
| `demo-rebrand` | "Put it in our colors. Here is our logo." |
| `demo-deck` | "Write the slides from this outline." |
| `demo-publish` | "Publish it on demo.example.com." |
| `demo-run` | "Write the run of show and get it ready for tonight." |

## Where things are

| Path | What it is |
| --- | --- |
| `demo.config.json` | The talk: brand, vote, polls, reactions, questions, slides. |
| `site/index.html` | The page the audience opens. One file, no build step. |
| `site/deck.html` | The deck and its presenter window. |
| `site/overlay.html` | The overlay for the stream. |
| `site/closed.html` | What every page shows between talks. |
| `site/brand/` | The logo and the icon. |
| `src/worker.js` | The Worker and its Durable Object. |
| `src/api.js` | Every address the demo answers, and who may call it. |
| `src/room.js` | The room: votes, answers, reactions, questions, the stage, the overlay. |
| `src/config.js` | Reads and checks `demo.config.json`. |
| `src/qr.js` | Draws the QR codes. |
| `scripts/` | `dev`, `check`, `setup`, `deploy`, `reset-votes`, `results`, `artifact`. |
| `examples/` | Another brand's config, to copy from. |
| `tests/` | The routes and the room on SQLite, the config reader, the QR codes. |
| `.claude/skills/` | The skills above. |
| `artifacts/deck.html`, `DEMO.md` | The deck and the run of show from the morning of the first talk, kept as they were. |

## Presenting

Open `/deck`. The browser asks for a password: any user name, and the presenter token.
Press **P** for the presenter window and keep it on your other screen; share only the
slides window, or put the overlay in OBS.

| Key | Does |
| --- | --- |
| → / Space / ← | Next, previous |
| P | Presenter window. It stays on the same slide as the main window. |
| H | Hide or show the control bar |
| F | Full screen |
| O (presenter) | Slides on the stream, on or off |
| Q (presenter) | The QR card on the stream, on or off |
| + / − (presenter) | Script text size |
| 1 to 9 | Pick the winner by hand. 0 goes back to the live result. In the slides window this works on a `winner` slide. |

**The audience page follows the slides.** The vote slide opens the vote, **Close vote**
closes it before you demo, the winner slide shows what won, a poll slide shows the
polls, the last slide says thanks. Untick "The page follows the slides" to set it by hand.

**The overlay.** In the presenter window, press **Copy the overlay address** and add it
in OBS as a browser source of 3840 × 2160 (or any 16:9 size) above your screen capture.
The address holds a key made from the token, not the token. Then, from the presenter
window: slides on stream, the QR card, and **Show on stream** next to a question.

**The presenter token** is the deck's password and opens every presenter control.
`./scripts/setup.sh` makes it and keeps it in `~/.config/<worker name>/presenter-token`,
never in the repo.

**Reset** before you go on: **Reset votes** in the presenter window, or
`./scripts/reset-votes.sh`. It deletes every vote, answer, reaction and question, and
the page goes back to its intro.

**Between talks**, set `DEMO_OPEN` to `"false"` in `wrangler.jsonc` and publish. Every
page then says there is no demo and the API refuses. The room keeps its state.

**The deck as an artifact.** `./scripts/artifact.sh my-talk` saves the live deck as one
file, `artifacts/my-talk.html`, with the config inside and no token. It opens in
Arakun's Artifacts tab or from disk, can be shared by link, and keeps reading the live votes.

## The API

The top of [src/api.js](src/api.js) lists every address. The live counts need no key:

```sh
curl https://<your demo>/api/results
```

## What it keeps about people

A random id the page makes on each phone, the option that id chose, and a hash of the
network address (to stop one network from voting many times). No names, no accounts, no
cookies. Questions are stored as written until the next reset. Every response says
`noindex`, so search engines leave the demo out.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Security reports: [SECURITY.md](SECURITY.md).

## License

[AGPL-3.0](LICENSE). See [NOTICE](NOTICE).
