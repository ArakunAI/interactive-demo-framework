# Contributing to Arakun Demo

Thanks for helping out. Issues, ideas and pull requests are all welcome.

This repository is Arakun Demo, a framework for interactive talks. The audience opens
a page on their phone to vote, answer polls, react and ask questions, and the deck
shows it live. A demo runs at [demo.arakun.dev](https://demo.arakun.dev).

## Ways to help

- **Report a problem** with the
  [bug report form](https://github.com/ArakunHQ/demo-day/issues/new/choose): a vote that
  doesn't count, a slide that looks wrong, a phone where the page breaks. The page,
  your browser and a screenshot help most.
- **Suggest a change** with the feature request form. Say what a presenter or the
  audience can't do today, not only the fix you have in mind.
- **Fix the docs.** If the README or `docs/` says something the code no longer does,
  fix it.
- **Send a pull request.** For anything bigger than a small fix, open an issue first so
  we can agree on the approach before you spend time on it.

**Security problems:** do not open a public issue. Follow [SECURITY.md](SECURITY.md).

## Contributor License Agreement

First-time contributors are asked to sign our [CLA](CLA.md). That includes anyone
named in a `Co-authored-by` line, except coding agents such as Claude Code. A bot
comments on your first pull request, and signing is a reply with only this
sentence:

```
I have read the CLA Document and I hereby sign the CLA
```

In short: **you keep the copyright to your work** and grant the maintainer the
right to distribute it under other terms too. The code stays AGPL-3.0. Unsigned
pull requests can't be merged.

## Setting up

You need [Node](https://nodejs.org/) 22 or newer. There is nothing to install: no
npm packages and no build step.

```sh
./scripts/dev.sh      # http://localhost:8787, with its own local state
```

Open the phone page and the deck side by side to see a vote arrive. Everything about
a talk (brand, questions, slides) is in `demo.config.json`. The
[README](README.md) says where each part lives.

`./scripts/deploy.sh` publishes the live instance. Only maintainers run it.

## Checks

CI runs this on every pull request. Run it before you push:

```sh
./scripts/check.sh    # validates demo.config.json and runs the tests (node --test)

# .github/ changed (brew install zizmor, or pipx install zizmor)
zizmor .github
```

`zizmor .github` checks the workflows for security problems. Pin every action to a
full commit SHA with its version as a comment (`uses: owner/action@<sha> # v1.2.3`);
Dependabot updates both. Give `actions/checkout` `persist-credentials: false` unless
the job pushes, and a job only the `permissions:` it uses. If a finding is safe where
it is, add `# zizmor: ignore[<rule>]` to the line it points at and say why.

### Git hooks

[`lefthook.yml`](lefthook.yml) runs `./scripts/check.sh` on commit, and checks the
commit message. Install [lefthook](https://lefthook.dev/installation/) (for example
`brew install lefthook` or `npm install -g lefthook`), then turn the hooks on in your
checkout:

```sh
lefthook install
```

Skip the hooks for one command with `LEFTHOOK=0 git commit ...`. Put your own changes
in `lefthook-local.yml` and don't commit it. Turn the hooks off with
`lefthook uninstall`.

## Writing code

- **The config is the interface.** A talk is described in `demo.config.json`, so a
  presenter should never need to edit the code. If you add or change a field, update
  `docs/config.md` and the skills in `.claude/skills/` in the same pull request.
- **No build step, no dependencies.** The pages are plain HTML, CSS and JavaScript,
  and the Worker is one file. Keep it that way. If something really needs a
  third-party script, say in the pull request why, and its license must allow use in
  AGPL-3.0 code that is also offered under other terms: no GPL, LGPL or AGPL code.
- **Phones first.** Most of the audience is on a phone. Check the phone page at 390 px
  wide, and the deck on a projector-sized screen.
- **Audience input is untrusted.** Questions, reactions and votes come from anyone in
  the room. Never put them into the page as HTML.
- **Comments** say why, not what. Write plain, short sentences, as in the existing code
  and docs. The same goes for text on the pages.
- **Add a screenshot** to the pull request for any visible change, before and after:
  the phone page and the deck. Drag it into the description. It is public: no real
  accounts, tokens, email addresses or home-directory paths in the picture.

## Pull requests

- **One fix or feature per pull request.** Split unrelated cleanups into their own.
- **Fill in the template:** what changed and why, the issue it fixes, and how you
  checked it (the commands you ran and what you tried by hand).
- **Commit messages** follow [Conventional Commits](https://www.conventionalcommits.org/):

  ```
  <type>(<scope>): <what the commit does>

  <why, if it is not obvious>
  ```

  - **type:** `feat` (a new feature), `fix` (a bug fix), `docs`, `refactor` (no change
    in behavior), `perf`, `test`, `build`, `ci`, `chore` or `revert`
    (`revert: <the title of the change you undo>`).
  - **scope** (optional): the part it touches: `page` (the phone page), `deck`,
    `worker`, `config` (`demo.config.json` and its validation), `skills`
    (`.claude/skills/`) or `docs`.
  - **description:** imperative and lower case, with no period at the end, for example
    `fix(page): keep the vote buttons on screen` or
    `feat(deck): show the questions on a slide`.
  - **Breaking changes** (a `demo.config.json` that no longer works, or an endpoint
    that changed): add `!` after the type or scope, and a `BREAKING CHANGE:` line in
    the body that says what to change.

  Give the pull request title the same format. Pull requests are squashed, so the title
  becomes the commit message on `main`. The **Pull request title** check fails on a title
  that does not follow it; edit the title and the check runs again by itself. Check one
  with `tools/conventional-commits.sh title "<title>"`.

  Commits inside the pull request are not checked, because they do not reach `main`. To
  check them as you write them, turn on the [Git hooks](#git-hooks).
- **Open it as a draft** (`gh pr create --draft`) while CI runs, and mark it ready with
  `gh pr ready` once the checks pass. A maintainer reviews every pull request before it
  merges.
- **Keep the branch up to date** with `main`, and make sure CI passes before you ask for
  a review. If a check fails and you think it is not your change, say so in the pull
  request.
- **Coding agents are welcome.** You are still responsible for the change: read the
  diff, run the checks, and make sure you can explain it. [CLAUDE.md](CLAUDE.md) gives
  agents the rules for this repository. If you change a rule here, change it there too.

## License

By contributing you agree that your contribution is released under the
[GNU Affero General Public License v3.0](LICENSE), in addition to the grants in
the [CLA](CLA.md).
