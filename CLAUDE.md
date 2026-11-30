# Arakun Demo

An open source framework for interactive talks, and the repo Arakun presents from, live,
on screen. People may be watching every message you write.

- Answer in English. Keep messages short and plain.
- Keep each change small.
- The talk is `demo.config.json`: brand, vote, polls, reactions, questions and slides.
  What a page says and its colors come from there; `docs/config.md` describes every field.
  Edit a page only to change how it behaves or is laid out.
- The pages are `site/index.html` (the audience), `site/deck.html` (the slides and the
  presenter window) and `site/overlay.html` (over the stream): one file each, no build step.
- Colors and fonts are never written into a page. Arakun's brand, in the config: black
  `#0b0b0b`, white `#f2f2f2`, one amber accent `#ffb547`, Geist and Geist Mono. No other colors.
- Don't touch `artifacts/deck.html`. That is the presentation of the first talk.
- Don't rename the `demo_vote` event or its `option` property. The vote count reads them.
- Run `./scripts/check.sh` before you call a change done.
- To publish, run `./scripts/deploy.sh` (`./scripts/setup.sh` the first time). Don't
  call wrangler any other way. demo.arakun.dev belongs to the `arakun-live` Worker in
  the arakun.dev repo: never add that route here without being asked.
- Secrets: never ask for an API key, token or password in a chat message. Ask with
  Arakun's secret card (the `request_secret` tool), then run the command with
  `run_with_secrets`. `scripts/results.sh` needs `POSTHOG_PERSONAL_API_KEY` this way.
  The presenter token is in a file outside the repo; never read or print it.
- Commit messages and pull request titles follow Conventional Commits. `CONTRIBUTING.md`
  has the rules.
- The skills in `.claude/skills/` cover a new talk, a rebrand, the slides, publishing
  and running the show.
- When you need a decision from the person, ask one short question and stop.
