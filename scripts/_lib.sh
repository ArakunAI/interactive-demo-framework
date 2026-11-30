# Shared by the scripts here: values from wrangler.jsonc, and where the token is kept.
# Source it; don't run it.

# conf name | url
conf() {
  node -e '
    const fs = require("node:fs");
    // The comments in wrangler.jsonc are whole lines, so dropping those lines leaves JSON.
    const c = JSON.parse(fs.readFileSync("wrangler.jsonc", "utf8").replace(/^\s*\/\/.*$/gm, ""));
    const route = (c.routes || [])[0];
    const out = {
      name: c.name,
      url: route ? "https://" + (route.pattern || route).replace(/\/\*$/, "") : "",
    }[process.argv[1]];
    if (out === undefined) process.exit(1);
    console.log(out);
  ' "$1"
}

# The address of the demo: DEMO_URL, or the route in wrangler.jsonc. Without a route the
# demo is on workers.dev, and only wrangler knows that address: set DEMO_URL to it.
demo_url() { echo "${DEMO_URL:-$(conf url)}"; }
need_url() {
  [ -n "$(demo_url)" ] || { echo "Set DEMO_URL to the demo's address (wrangler printed it when you published)." >&2; exit 1; }
}

# The presenter token lives outside the repo, one file per Worker.
token_file() { echo "${PRESENTER_TOKEN_FILE:-$HOME/.config/$(conf name)/presenter-token}"; }

wrangler() { npx --yes wrangler@4 "$@"; }
