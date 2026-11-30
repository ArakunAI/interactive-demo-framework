# demo.config.json

One file holds a whole talk: the brand, the vote, the polls, the reactions, the question
box, the call to action and the slides. The audience page (`site/index.html`), the deck
(`site/deck.html`), the stream overlay (`site/overlay.html`) and the API (`src/`) read
nothing else.

`src/config.js` is the reader. It fills in the defaults and refuses a file with a
mistake, so the rules below are enforced, not advice. Check a file with:

```sh
./scripts/check.sh                               # demo.config.json, the examples, the tests
node scripts/check.mjs examples/acme.config.json # one file
```

Two complete files to copy from: `demo.config.json` (Arakun's talk as it was presented:
dark, 12 slides) and `examples/acme.config.json` (another brand: light, 6 options, 2
polls, no questions).

The smallest file that works:

```json
{
  "brand": { "name": "Acme" },
  "vote": {
    "question": "Tea or coffee?",
    "options": [{ "label": "Tea" }, { "label": "Coffee" }]
  }
}
```

## brand

| Field | What it is | Default |
| --- | --- | --- |
| `name` | Required. Shown on the page, the deck and in link previews. 40 characters. | |
| `url` | Your site. The deck's footer and `link` slides use it. | none |
| `logo` | A path under `site/` (`/brand/mark.svg`) or an `https://` address. | no logo |
| `icon` | The browser tab icon. Same forms as `logo`. | the logo |
| `colors.background` | Hex. The ground of every page. | `#0b0b0b` |
| `colors.text` | Hex. | `#f2f2f2` |
| `colors.accent` | Hex. The one accent: your vote, the leader, live dots, key words. | `#ffb547` |
| `colors.onAccent` | Hex. Text on an accent fill. | `#151515` |
| `fonts.sans`, `fonts.mono` | One font family name each. | `Geist`, `Geist Mono` |
| `fonts.stylesheet` | An `https://` stylesheet that loads those fonts. | Google Fonts for Geist |

- There are four colors and no more. Every gray (muted text, lines, cards, bars) is
  mixed from `text` and `background` in the page, so a light brand needs no other change.
- The check refuses colors people cannot read: `text` on `background` and `onAccent` on
  `accent` need a contrast of 4.5, `accent` on `background` needs 3.
- Set `fonts.sans` or `fonts.mono` without a `stylesheet` and the pages use fonts the
  device already has (`Georgia`, `Menlo`). To load your own, give the `stylesheet` too.
- Put logo files in `site/brand/`. The check fails when a path names a file that is not there.

## event

`name`, `date` and `presenter`, all optional. `name` and `date` show in the page header,
the deck footer and the link preview. `presenter` names the question box ("Ask Sam something").

## intro, thanks, closed

What the audience page says outside the vote. All optional.

| Field | When | Default |
| --- | --- | --- |
| `intro.title`, `intro.lede` | Before the vote opens. | "Sam is presenting Acme." and "Keep this page open: the vote opens in a minute." |
| `thanks.eyebrow`, `thanks.title`, `thanks.lede` | At the end. | "Thanks for watching", "That's it. Thank you." |
| `closed.title`, `closed.lede` | Between talks, while `DEMO_OPEN` in `wrangler.jsonc` is `"false"`. | "No demo at the moment" |

## vote

The one question the talk turns on. Required. People can vote only while the stage is
`vote` (see "Stages" below).

| Field | What it is |
| --- | --- |
| `question` | Required. 140 characters. |
| `lede` | The line under it on the page. |
| `thanks` | What the page says after a vote, following "You voted #2." |
| `closed` | The line under the winner once the vote is closed. |
| `options` | 2 to 9. Each has a `label` (80 characters) and an optional `answer`. |

- Options are numbered 1 to N in the order you write them. The number is what the
  database, PostHog (`demo_vote` with `option`) and the presenter's keys use, so
  **reordering options after votes are in moves the votes**. Reset first.
- `answer` is the line the `winner` slide shows when that option wins.
- Nine is the most, because the presenter picks a winner by hand with the keys 1 to 9.

## polls

Up to 5 extra questions, shown together in the `polls` stage. Anyone on the page can
answer, also someone who joined after the vote. Each one:

```json
{ "id": "team", "question": "How big is your team?", "hint": "Optional line under it.",
  "options": [{ "id": "solo", "label": "Just me" }, { "id": "small", "label": "2 to 10" }] }
```

Ids are lower-case letters, digits and dashes, 24 characters at most, and unique. 2 to 8
options. The answers are stored under these ids, so renaming one orphans its answers.
A `poll` slide shows a poll live.

## reactions

Up to 4 buttons, open the whole talk. Each tap rises up the right side of whatever
slide is on screen, and of the stream overlay. One per phone every 0.7 seconds.

```json
{ "id": "wow", "label": "Wow", "icon": "spark" }
```

`icon` is one of: `heart`, `thumb`, `spark`, `arrow`, `bolt`, `smile`, or `logo` for the
brand's own logo (Arakun's raccoon, in the first talk). Left out, it flies as a heart.

## questions

The box where people write to the presenter, open the whole talk. The presenter window
lists them. A question reaches the stream when the presenter picks it ("Show on
stream"), or by itself for 10 seconds while "Questions on stream" is on auto, so say
in the `hint` that it can show on the stream. Five per phone. Leave the field out for the defaults, set `"questions": false` to
remove the box, or set any of `title`, `hint`, `placeholder`, `sent`.

## cta

What to do next, at the bottom of the page. Optional.

```json
{ "text": "Try it yourself:", "command": "curl -fsSL https://example.com/install | sh",
  "links": [{ "label": "example.com", "url": "https://example.com" }] }
```

`command` gets a Copy button. Up to 4 links.

## analytics

```json
{ "posthog": { "key": "phc_...", "host": "https://us.i.posthog.com", "projectId": 12345 } }
```

Leave it out and the page sends nothing anywhere. With it, the page sends `demo_vote`
(`option`, `label`), `demo_vote_changed`, `demo_poll_vote`, `demo_reaction`,
`demo_question_sent` and `demo_cta_copied`. PostHog keeps nothing on the phone
(`persistence: memory`), and a preview on localhost sends nothing.

- `key` is the project token (`phc_`). It is public by design. Never a personal key.
- `host` can be your reverse proxy. `projectId` is only for `scripts/results.sh`.

## limits

`votersPerNetwork` (default 6): how many phones on one network address may vote. Raise
it for a room where everyone is on the same Wi-Fi.

## deck

```json
{ "footer": ["example.com", "Launch Week · Day 3"], "slides": [ ... ] }
```

`footer` is optional: left and right text on every slide. It defaults to the brand's
address and the event's name and date.

Every slide has a `type`, and may have:

| Field | What it is |
| --- | --- |
| `name` | The slide's name in the presenter window. Defaults to its title. |
| `time` | Seconds you plan to spend on it. Default 15. The presenter window shows your pace against the sum. |
| `notes` | Your script, shown as a teleprompter. See "The script" below. |
| `eyebrow` | The small line above the title. |
| `stage` | What the audience page shows while this slide is up. See "Stages". |
| `image` | `{ "src": "...", "alt": "..." }`: a picture down the right side. |

### Slide types

| `type` | Fields | Shows |
| --- | --- | --- |
| `title` | `title` (required), `sub`, `logo: true` | A statement. `logo` puts the brand logo top right. |
| `number` | `value` (required), `prefix`, `suffix`, `label`, `sub`, `accent: true` | One huge figure. A number counts up; a text (`"4 min 55 s"`) does not. |
| `grid` | `title`, `cells`: 1 to 9 of `{ "value", "label" }` | Figures in three columns. |
| `cards` | `title`, `sub`, `cards`: 1 to 4 of `{ "kicker", "title", "text" }` | Cards side by side. |
| `flow` | `title`, `sub`, `note`, `nodes`: 1 to 4 of `{ "eyebrow", "title", "text", "hot" }` | Boxes joined by arrows. `hot: true` outlines one. `note` hangs under the first. |
| `vote` | `title` | The question, the options with live bars, a QR code to the page. |
| `winner` | `title`, `line`, `tie`, `waiting` | "You picked #2." with the option's `answer` and the result bars. |
| `poll` | `poll` (required, a poll's id), `title`, `sub` | Live bars for that poll. |
| `link` | `url` (defaults to `brand.url`), `sub`, `qr: false` | The address, huge, with a QR code. |
| `html` | `html` (required) | Your own markup, as written. For the one slide no type fits. |

### Stages

The audience page shows one of five things: `intro`, `vote` (the vote is open), `demo`
(the vote is closed and the winner shows), `polls` or `thanks`. It follows the slides.
A `vote` slide opens the vote, a `winner` slide closes it, a `poll` slide shows the
polls and a `link` slide says thanks. Any other slide keeps the stage of the slide
before it; the deck starts on `intro`. Set `stage` on a slide to say otherwise.

The presenter can also set the stage by hand in the presenter window. "Close vote"
closes the vote while the vote slide stays up, before the live demo.

Text on a slide fits itself: the title shrinks until the slide fits its frame. Don't
tune sizes; shorten the text if it gets small.

### Marks in slide text

| Write | Get |
| --- | --- |
| `*words*` | The accent color. A number (`*3,968*`) also counts up. |
| `**words**` | The accent color with an underline that draws itself. One per slide. |
| `` `words` `` | Monospace. |
| `\n` | A line break. |
| `{votes}` | The live vote count ("12 votes"). |

### The script

`notes` is what you say. Line breaks (`\n`) are where you breathe.

| Write | Get |
| --- | --- |
| `*words*` | Words to stress, in the accent color. |
| `[pause]`, `[next]`, `[switch to the demo]` | A cue in a box. Not said out loud. |
| A line that starts with `- ` | A smaller line for one case only. `- 2 · ...` is the line for when option 2 wins. |
| `Number N`, `#N` | The live leader ("Number 3"), or the winner you picked by hand. |

The deck is behind the presenter token, and the overlay's copy of it has no notes. A
copy saved with `scripts/artifact.sh` does hold them, so keep keys out of the script.
