---
name: demo-rebrand
description: Put the demo page, deck and stream overlay in another brand - colors, fonts, logo, icon and name - by editing the brand block of demo.config.json. Use when the user asks to rebrand, restyle or white-label the demo, gives brand colors or a logo, or wants a light or dark version.
---

# Rebrand

The whole look comes from `brand` in `demo.config.json`: four colors, two fonts, a logo,
an icon and a name. The pages mix every gray from `text` and `background`, so there is
no CSS to edit. If you find yourself opening a file under `site/` to change a color, stop: the brand
goes in the config.

Fields and limits: "brand" in [docs/config.md](../../../docs/config.md).

## Steps

1. **Get the brand.** Ask for what is missing: background, text and one accent color as
   hex, the font names, the logo file, the site address. Given only a site address, read
   its colors and fonts from the page, and say that you did.
2. **Pick the four colors.**
   - `background` and `text`: the brand's ground and its text color. Light or dark both work.
   - `accent`: one color. It marks the audience's own vote, the leader, live dots and key words.
   - `onAccent`: near-black or near-white, whichever reads on the accent.
   - A brand with two accents still gets one here. Pick the one used for buttons.
3. **Fonts.** A font the device has needs only the name. A web font needs
   `fonts.stylesheet` too: an `https://` stylesheet that loads it.
4. **Logo.** Copy the files into `site/brand/` and point `brand.logo` and `brand.icon`
   at them (`/brand/logo.svg`). SVG is best. The logo sits on `background`, about 36 px
   high on the phone and 60 px on the first slide, so use the version made for that ground.
5. **Check.** `./scripts/check.sh` refuses colors people cannot read. When it does,
   change the color it names; don't lower the bar.
6. **Look at both.** Run `./scripts/dev.sh`. Open http://localhost:8787/deck (any user
   name, password `dev`) on the `vote` slide with the presenter window open (P), so the
   vote is open. Screenshot that slide, a `title` slide, and http://localhost:8787 after voting. Done when
   the accent shows on the picked option, the leader and the live dot, and no text is faint.

Rebranding changes no votes and needs no reset. Publish with the `demo-publish` skill.
