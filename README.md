# deslop

Checks a static site's HTML and CSS for the look and wording of generated sites, using the de-slop and Text rules
in the global CLAUDE.md plus checks adapted from OpenDesign's artifact linter. No dependencies, Node 18 or later.

```
node deslop.mjs <site folder or file>... [--json]
node --test
```

It reads every `.html`, `.htm` and `.css` file under the folder (skipping dot folders, `node_modules` and
`*.min.css`), including `<style>` blocks and `style=""` attributes. CSS custom properties are resolved, so
`letter-spacing: var(--track)` is judged by what `--track` holds. Copy that a script writes into the page is not
checked, and neither is CSS that a build generates from classes at run time.

Point it at the source folder, not a build output next to it, or each finding shows up twice.

Exit code 1 when anything must be fixed (P0), 0 otherwise, so it can gate a deploy or a CI step.

## Rules

| Severity | Rule | Catches |
|---|---|---|
| P0 | `purple-gradient` | Violet or indigo gradient |
| P0 | `trust-gradient` | Two-stop blue to cyan gradient |
| P0 | `ai-default-indigo` | Tailwind indigo or violet (`#6366f1`, `#7c3aed`...) anywhere, tokens included |
| P0 | `emoji-icon` | Emoji in a heading, button, list item or `*icon*` element |
| P0 | `left-accent-card` | Rounded box with a colored left border of 2px or more |
| P0 | `invented-metric` | "10x faster", "99.9% uptime", "zero downtime" |
| P0 | `filler-copy` | lorem ipsum, "feature one", "placeholder text" |
| P0 | `instrument-serif-italic` | Italic Instrument Serif, in CSS or a Google Fonts link |
| P1 | `single-typeface` | One typeface for the whole site (mono faces aside) |
| P1 | `stock-display-font` | Headlines in Inter, Geist, Space Grotesk, Poppins and the rest of the stock list |
| P1 | `tight-headline-tracking` | -0.02em or tighter on a headline or text of 32px and up |
| P1 | `gradient-text` | `background-clip: text` over a gradient |
| P1 | `caps-tracking` | `text-transform: uppercase` with less than 0.06em letter-spacing |
| P1 | `long-dash` | Em-dash, or an en-dash with spaces round it, in visible copy, alt or title text |
| P1 | `slop-copy` | seamless, unlock, elevate, streamline, delve, "it's not just X, it's Y"... |
| P1 | `placeholder-image` | Unsplash, picsum, placehold.co and the like |
| P2 | `few-weights` | Three font weights or fewer across the site |
| P2 | `filler-words` | basically, essentially, of course, it's worth noting |

To keep something on purpose, put a comment holding `deslop-ok <rule>` (one or more rule names, then any reason)
on the finding's line or the line above it: `/* deslop-ok gradient-text: the house neon fade */` in CSS,
`<!-- deslop-ok slop-copy: a real door -->` in HTML. It passes only the rules it names.

Each finding has a file, a line and a snippet. The checks are pattern matches, so read the snippet before you
change anything: "the door is unlocked" in a bar's opening hours is not marketing copy.

## Credit

The color lists, the emoji list, the invented-metric and filler patterns, and the gradient and left-border checks
are adapted from `apps/daemon/src/lint-artifact.ts` in [OpenDesign](https://github.com/nexu-io/open-design)
(commit 6a74a15), licensed under the Apache License 2.0. A copy of that license is in `LICENSES/`. Changes: rewritten
in plain JavaScript to read whole sites (separate CSS files, resolved custom properties, line numbers), with
OpenDesign-specific rules dropped and the de-slop and Text rules added.
