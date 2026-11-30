---
name: demo-publish
description: Publish the demo to Cloudflare - the first publish on an account or domain, deploying a change, closing the demo between talks, and saving the deck as a shareable artifact. Use when the user asks to publish, deploy, go live, set up hosting or a domain for the demo, take it offline, or share the deck.
---

# Publish

Publishing goes through two scripts and nothing else. Never call `wrangler` yourself:
the scripts check the config first, and the user's permission prompt is tied to them.

| Situation | Run |
| --- | --- |
| A change to an already published demo | `./scripts/deploy.sh` |
| The first publish on an account | `./scripts/setup.sh` |

## First publish

1. In `wrangler.jsonc`, set `name` to the user's own. There is no database to create.
2. **The address.** With no `routes`, the demo is at `<name>.<account>.workers.dev`, which
   is enough to rehearse. For the user's own domain, add one of the two `routes` forms
   shown in the comments of `wrangler.jsonc`. Ask for the domain if they have not said it;
   it must be a zone in their Cloudflare account.
3. The user must be logged in: `npx wrangler login` is theirs to run, in their terminal.
   With more than one Cloudflare account, they set `CLOUDFLARE_ACCOUNT_ID` first.
4. Run `./scripts/setup.sh`. It publishes and makes the presenter token. It is safe to
   run again after a failure.
5. On workers.dev, `wrangler` prints the address. The other scripts need it: tell the
   user to set `DEMO_URL` to it.

**A domain another Worker already serves** is not yours to take. If a route fails
because the pattern belongs to another Worker, say which one and stop: moving it is the
user's decision. (demo.arakun.dev is such a case: it belongs to `arakun-live` in the
arakun.dev repo.)

**The presenter token** is a secret, and the deck's password. `setup.sh` writes it to
`~/.config/<worker name>/presenter-token` and never prints it. Don't read that file,
don't print it, and never ask for the token in chat. Tell the user where the file is;
they paste it themselves.

## After every publish

```sh
curl -fsS "$DEMO_URL/api/config" | head -c 200     # the new config is live
curl -fsS "$DEMO_URL/api/results"                  # the room answers
```

Done when both answer and the page at the address shows the change. Changed the vote
options? Tell the user to reset the votes (`demo-run` skill).

## Between talks

Set `DEMO_OPEN` to `"false"` in `wrangler.jsonc` and publish: every page says there is
no demo (the words are `closed` in the config) and the API refuses. The room keeps its
state. Set it back to `"true"` and publish before the next talk.

## If it fails

- **A list of config problems:** fix `demo.config.json`; the check runs before anything is uploaded.
- **A domain or zone error:** the route's domain is not in the logged-in account, or
  another Worker has it. Say so and stop; don't change the route to make it pass.
- **Not logged in, or a choice between accounts:** that is the user's to fix. Say what to run.

## Share the deck

`./scripts/artifact.sh <name>` saves the published deck as `artifacts/<name>.html`: one
file with the config and the script inside and no token, which keeps reading the live
votes. In Arakun it shows in the Artifacts tab, and Share makes a link. The name `deck`
is taken: `artifacts/deck.html` is the first talk's deck and stays as it is.
