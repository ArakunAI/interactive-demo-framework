# Security policy

This repository is Arakun Demo, a framework for interactive talks. It is a
Cloudflare Worker with a Durable Object and a few static pages: a phone page where the
audience votes, answers polls, reacts and asks questions, and a deck that shows the
results live. We take reports about any of these seriously.

## Reporting a vulnerability

Please **do not open a public issue** for security problems.

Report it privately through GitHub Security Advisories:
<https://github.com/arakunhq/arakun/security/advisories/new>
(the app repository's **Security** tab, then **Report a vulnerability**). The same
maintainers look after this project, so use that form for it too, and say that the
report is about Arakun Demo (ArakunHQ/demo-day).

Include what you can of:

- the affected page, endpoint or commit;
- what an attacker can do, and what they need first (a phone in the audience, a
  crafted link, a position on the network...);
- steps or a proof of concept to reproduce it.

We will acknowledge the report, keep you updated while we work on a fix, and credit you in
the advisory unless you prefer otherwise. Please give us a reasonable time to release a
fix before disclosing details publicly.

## Supported versions

Only `main` is supported, and the instance that is live at demo.arakun.dev, built
from it.

## Scope

Of particular interest:

- **The presenter token.** Reading the audience's questions or resetting the votes
  without the presenter token (the `PRESENTER_TOKEN` Worker secret), or anything that
  leaks the token.
- **Vote limits.** A way to get past the per-network voter limit at scale, so one
  person can swing a vote.
- **Audience input.** Script injection through anything the audience sends. Questions
  are shown in the presenter window, so that window matters most.
- **`/qr.svg`.** Script injection or other content in the QR code image that the
  Worker did not mean to serve.

Out of scope:

- A deployer's own `demo.config.json`. It is trusted input: its `html` slides run as
  written.
- Forks and copies that other people host. Report those to whoever runs them.
- Vulnerabilities in Cloudflare, GitHub, Google Fonts or PostHog, and findings that
  need a compromised browser or machine.

Missing headers or a scanner's output with no way to use it are not vulnerabilities
on their own, although we welcome the report.
