# How often each rule fires on AI-built code

<!-- tellsweep-ok-file chat-signoff prose-ai-phrases: this page quotes what the rules caught -->

[precision.md](precision.md) counts false alarms on human code. This page is the other half: how often each rule
fires on code built with AI tools, side by side with the same count on the human releases.

`bench/ai-sample.mjs` runs tellsweep over 200 public repos pinned to a commit each (`bench/ai-sample.json`). They
were drawn at random from about 2,300 repos that GitHub code search found with an AI-builder marker committed: a
root `CLAUDE.md` or `AGENTS.md`, `.cursorrules`, `.windsurfrules`, `.github/copilot-instructions.md`,
`IMPLEMENTATION_SUMMARY.md`, a `.bolt` folder or `lovable-tagger`. Repos over 60 MB were left out. Every head commit
is from 2024 or later. The human side is the 21 releases from before 2022 in `bench/corpus.json`.

Last run: December 28, 2026, on tellsweep 0.40.0 as npm serves it. 199 of the 200 repos are counted: `erxes/erxes-next`
has since been deleted or made private. `bench/ai-sample-results.json` has the counts.

The run before it was on 0.26.0. What changed between them, on the same 199 repos:

- Repos with at least one tell: 166 on 0.26.0, 167 on 0.40.0.
- `secret-in-code` went from 3 repos to 6. It learned Google AI (Gemini) keys in 0.31.0, and the three new repos each
  have one in the source.
- `ascii-banner-comment` (46 repos), `swallowed-promise` (9), `agents-md-unread` (7), `numbered-eyebrow` (5) and
  `scroll-cue` (3) are new rules.
- `prose-ai-phrases` went from 24 to 26, `stand-in-comment` from 28 to 29, and `placeholder-value`,
  `py-undeclared-import`, `local-path-leak` and `title-case-heading` each lost one. Three of
  those four were in copied-in code (a `vendor/` folder), which is no longer read.

The one `bidi-control-in-code` hit is a Go test that puts a right-to-left override in a user name on purpose, written as
the character rather than as `\u202E`: deliberate, and the rule's fix (write it as an escape) still applies.

## Read these numbers with care

- A hit says the rule fired, not that the finding is right. In a random draw of 50 read by Claude, an AI model, 41 were right (82%, likely between
  69% and 90%). On 0.42.0 and 200 other repos, 91 of 100 were. [accuracy.md](accuracy.md) lists every verdict. Earlier spot checks of the P0 and P1 rules found mostly real findings (`.claude/settings.local.json` committed, keys in `.env` files, "Your
  implementation here" stubs), and two kinds of false alarm: `chat-signoff` firing on real meeting transcripts
  ("Let me know if you need anything"), and `phantom-import` on build-time aliases, which is now fixed.
- A marker file says someone used an AI tool on the repo, not that every file was generated. Some repos in the
  sample are large, long-lived projects with one `AGENTS.md` added last year.
- The two sides differ in more than authorship. The AI side is mostly small apps and landing pages from 2025 and
  2026. The human side is big, well-kept libraries and frameworks from before 2022. Some of the gap is that.
- Rates are per repo: a repo counts once however many findings it has.

## Tell rules

167 of the 199 AI-built repos (84%) have at least one tell finding. 9 of the 21 human releases do.

| Rule | Level | AI-built (of 199) | Human (of 21) |
|---|---|---|---|
| `md-emoji-heading` | P2 | 86 (43%) | 1 |
| `emdash-prose` | P2 | 65 (33%) | 2 |
| `bold-label-list` | P2 | 62 (31%) | 1 |
| `emoji-log` | P1 | 54 (27%) | 0 |
| `emdash-comment` | P2 | 49 (25%) | 0 |
| `ascii-banner-comment` | P2 | 46 (23%) | 0 |
| `box-drawing-divider` | P1 | 43 (22%) | 0 |
| `phantom-import` | P1 | 43 (22%) | 1 |
| `placeholder-value` | P1 | 42 (21%) | 0 |
| `ai-report-doc` | P1 | 36 (18%) | 0 |
| `done-heading` | P2 | 33 (17%) | 0 |
| `stand-in-comment` | P1 | 29 (15%) | 0 |
| `prose-ai-phrases` | P2 | 26 (13%) | 2 |
| `py-undeclared-import` | P2 | 24 (12%) | 2 |
| `local-path-leak` | P2 | 23 (12%) | 3 |
| `section-label-comment` | P2 | 20 (10%) | 1 |
| `change-label-comment` | P2 | 12 (6%) | 0 |
| `backup-file` | P1 | 11 (6%) | 0 |
| `fake-latency` | P1 | 10 (5%) | 0 |
| `builder-readme` | P2 | 9 (5%) | 0 |
| `swallowed-promise` | P2 | 9 (5%) | 0 |
| `committed-env-file` | P1 | 8 (4%) | 0 |
| `title-case-heading` | P2 | 8 (4%) | 1 |
| `ai-tool-file` | P1 | 7 (4%) | 0 |
| `agents-md-unread` | P2 | 7 (4%) | 0 |
| `stub-comment` | P1 | 7 (4%) | 0 |
| `chat-signoff` | P1 | 6 (3%) | 2 |
| `secret-in-code` | P0 | 6 (3%) | 0 |
| `elided-code` | P0 | 6 (3%) | 0 |
| `mcp-unpinned-server` | P2 | 5 (3%) | 0 |
| `agent-permission-bypass` | P1 | 5 (3%) | 0 |
| `public-env-secret` | P1 | 3 (2%) | 0 |
| `hedging-comment` | P2 | 2 (1%) | 0 |
| `ai-self-reference` | P0 | 1 (1%) | 0 |
| `prompt-echo-comment` | P1 | 1 (1%) | 0 |
| `agent-remote-exec` | P1 | 1 (1%) | 0 |
| `bidi-control-in-code` | P1 | 1 (1%) | 0 |
| `mojibake-text` | P2 | 1 (1%) | 0 |
| `chat-preamble` | P0 | 0 (0%) | 0 |
| `chatgpt-citation` | P0 | 0 (0%) | 0 |
| `mcp-inline-secret` | P1 | 0 (0%) | 0 |
| `mcp-unfrozen-launcher` | P2 | 0 (0%) | 0 |
| `mcp-shell-wrapper` | P2 | 0 (0%) | 0 |
| `mcp-auto-approve` | P2 | 0 (0%) | 0 |
| `hidden-instruction-char` | P1 | 0 (0%) | 0 |
| `agent-backdoor` | P1 | 0 (0%) | 0 |
| `go-undeclared-import` | P1 | 0 (0%) | 0 |
| `rust-undeclared-crate` | P2 | 0 (0%) | 0 |

Ten rules found nothing in this sample. `go-undeclared-import` and `rust-undeclared-crate` had little Go and Rust to
read. The other eight look for rarer, higher-stakes things, and their evidence comes from targeted code searches instead, described in the README
under "How well it works": for example 16 of 40 `.claude/settings.json` files with `bypassPermissions` that also
allow every shell command, and 72 of 118 `.vscode/settings.json` files that auto-approve every tool.

`agents-md-unread` fires in 7. 33 repos have both
`AGENTS.md` and `CLAUDE.md` at the root; the rest link the two, name one in the other, or say they're separate on purpose.

## Site rules

The site rules read HTML and CSS, and (since 0.12.0) the Tailwind classes in `.jsx`, `.tsx`, `.vue`, `.svelte` and
`.astro` components and the copy and inline styles in React components, so this table counts only repos that have some: 147 of the 199 AI-built repos and 11 of the 21
human releases. Eleven human sites is a small base, and they are documentation sites and admin
templates rather than landing pages, so treat the human column as a rough guide.

The rules split in two. The look and copy signals look for the stock generated look: purple gradients, glow
shadows, emoji icons, tinted icon tiles, "seamless" copy. The accessibility, search and quality checks look for real
problems whoever made the page: missing labels, no `lang`, low contrast. `src/site.mjs` lists the first group as
`SITE_LOOK`.

### Look and copy signals

| Rule | Level | AI-built (of 147) | Human (of 11) |
|---|---|---|---|
| `decorative-pulse` | P2 | 63 (43%) | 0 (0%) |
| `hover-scale` | P2 | 48 (33%) | 0 (0%) |
| `glow-shadow` | P2 | 37 (25%) | 0 (0%) |
| `single-typeface` | P1 | 36 (24%) | 4 (36%) |
| `purple-gradient` | P1 | 35 (24%) | 0 (0%) |
| `caps-tracking` | P1 | 32 (22%) | 4 (36%) |
| `gradient-text` | P1 | 32 (22%) | 0 (0%) |
| `slop-copy` | P1 | 30 (20%) | 0 (0%) |
| `stock-display-font` | P1 | 26 (18%) | 0 (0%) |
| `long-dash` | P1 | 23 (16%) | 3 (27%) |
| `emoji-icon` | P1 | 23 (16%) | 0 (0%) |
| `few-weights` | P2 | 22 (15%) | 5 (45%) |
| `tight-headline-tracking` | P1 | 21 (14%) | 1 (9%) |
| `left-accent-card` | P1 | 20 (14%) | 0 (0%) |
| `status-dot` | P2 | 19 (13%) | 0 (0%) |
| `glass-everywhere` | P2 | 16 (11%) | 0 (0%) |
| `ai-default-indigo` | P1 | 13 (9%) | 0 (0%) |
| `trust-gradient` | P1 | 12 (8%) | 0 (0%) |
| `template-punctuation` | P2 | 11 (7%) | 0 (0%) |
| `proof-claim` | P2 | 8 (5%) | 0 (0%) |
| `bounce-easing` | P2 | 7 (5%) | 0 (0%) |
| `icon-tile` | P2 | 6 (4%) | 0 (0%) |
| `eyebrow-label` | P2 | 6 (4%) | 0 (0%) |
| `numbered-eyebrow` | P2 | 5 (3%) | 0 (0%) |
| `scale-from-zero` | P2 | 4 (3%) | 1 (9%) |
| `nested-cards` | P1 | 3 (2%) | 0 (0%) |
| `scroll-cue` | P2 | 3 (2%) | 0 (0%) |
| `oops-error` | P1 | 2 (1%) | 1 (9%) |
| `italic-word-heading` | P1 | 2 (1%) | 1 (9%) |
| `invented-metric` | P0 | 2 (1%) | 0 (0%) |
| `placeholder-image` | P1 | 2 (1%) | 0 (0%) |
| `filler-copy` | P0 | 1 (1%) | 1 (9%) |
| `unverified-claim` | P1 | 1 (1%) | 0 (0%) |
| `browser-chrome` | P2 | 1 (1%) | 0 (0%) |
| `fake-urgency` | P1 | 1 (1%) | 0 (0%) |
| `filler-words` | P2 | 0 (0%) | 1 (9%) |
| `instrument-serif-italic` | P1 | 0 (0%) | 0 (0%) |

What this shows:

- The strongest signals fire on AI-built sites and never on the human ones: `decorative-pulse` (43%),
  `glow-shadow` (25%), `purple-gradient` (24%), `slop-copy` (20%), `gradient-text` (22%), `hover-scale` (33%),
  `stock-display-font` (18%), `emoji-icon` (16%), `left-accent-card` (14%), `status-dot` (13%). Reading Tailwind
  classes took `purple-gradient` from 4% to 24% and `gradient-text` from 9% to 22%, and reading JSX took `slop-copy`
  from 7% to 23% at the time and `emoji-icon` from 9% to 16%: most AI-built sites keep their look and copy in components, not in
  HTML and CSS. The human releases have no React or Tailwind components, so for that side six human-built
  React apps from 2021 were checked too (Cal.com, Headless UI, Next.js Commerce, Supabase, Excalidraw and
  Docusaurus). The class rules found nothing. The JSX copy rules found 7 lines, all on Supabase's marketing pages
  ("Limited time offer", "Everything you need to scale", "Leveraging PostgreSQL's proven Row Level Security", and
  "1.3x faster than XXX", a placeholder left in the copy): the same wording these rules flag on any HTML page.
- Some don't separate at all. `few-weights`, `single-typeface`, `caps-tracking`, `long-dash` and `oops-error` fire on
  a larger share of the human sites than the AI ones. They are typography and copy checks that hold for any site,
  not signs of generation. Read a hit from them as a quality note.
- The rare rules (`instrument-serif-italic`, `trust-gradient`, `invented-metric`) are rare here too. Since 0.11.0
  only `filler-copy` and `invented-metric` are P0 among the site rules: placeholder copy and stock claims shouldn't
  ship whoever made the page. The look rules are P1, a signal to check, not a build failure.

### Accessibility, search and quality checks

| Rule | Level | AI-built (of 147) | Human (of 11) |
|---|---|---|---|
| `no-canonical` | P2 | 102 (69%) | 5 (45%) |
| `sticky-hover` | P2 | 95 (65%) | 8 (73%) |
| `transition-all` | P2 | 91 (62%) | 3 (27%) |
| `no-og-image` | P2 | 88 (60%) | 5 (45%) |
| `h1-count` | P2 | 88 (60%) | 5 (45%) |
| `robots-sitemap` | P2 | 84 (57%) | 0 (0%) |
| `no-description` | P2 | 75 (51%) | 5 (45%) |
| `title-length` | P2 | 75 (51%) | 5 (45%) |
| `pure-black-white` | P2 | 64 (44%) | 10 (91%) |
| `vh-height` | P2 | 45 (31%) | 2 (18%) |
| `low-contrast` | P1 | 39 (27%) | 6 (55%) |
| `reduced-motion` | P1 | 32 (22%) | 0 (0%) |
| `no-404-page` | P2 | 31 (21%) | 0 (0%) |
| `input-no-label` | P1 | 27 (18%) | 6 (55%) |
| `layout-animation` | P2 | 26 (18%) | 1 (9%) |
| `no-privacy-page` | P1 | 26 (18%) | 0 (0%) |
| `svg-no-label` | P2 | 22 (15%) | 2 (18%) |
| `three-dot-ellipsis` | P2 | 20 (14%) | 1 (9%) |
| `no-favicon` | P2 | 20 (14%) | 0 (0%) |
| `huge-z-index` | P2 | 19 (13%) | 0 (0%) |
| `heading-skip` | P2 | 18 (12%) | 3 (27%) |
| `focus-removed` | P1 | 17 (12%) | 5 (45%) |
| `no-terms-page` | P2 | 15 (10%) | 0 (0%) |
| `straight-quotes` | P2 | 13 (9%) | 4 (36%) |
| `no-lang` | P1 | 13 (9%) | 3 (27%) |
| `new-tab-unannounced` | P2 | 13 (9%) | 3 (27%) |
| `section-no-heading` | P2 | 13 (9%) | 3 (27%) |
| `duplicate-title` | P1 | 13 (9%) | 2 (18%) |
| `no-viewport` | P1 | 12 (8%) | 5 (45%) |
| `heavy-image` | P2 | 11 (7%) | 0 (0%) |
| `too-many-families` | P2 | 10 (7%) | 3 (27%) |
| `link-as-button` | P2 | 10 (7%) | 2 (18%) |
| `img-no-size` | P2 | 9 (6%) | 3 (27%) |
| `slow-ui-motion` | P2 | 8 (5%) | 0 (0%) |
| `charset-missing` | P2 | 7 (5%) | 4 (36%) |
| `zoom-disabled` | P1 | 7 (5%) | 2 (18%) |
| `vw-width` | P2 | 7 (5%) | 2 (18%) |
| `clickable-div` | P1 | 7 (5%) | 1 (9%) |
| `text-justify` | P2 | 7 (5%) | 1 (9%) |
| `hidden-until-js` | P1 | 6 (4%) | 2 (18%) |
| `img-no-alt` | P1 | 5 (3%) | 2 (18%) |
| `double-sticky` | P2 | 5 (3%) | 0 (0%) |
| `no-title` | P1 | 4 (3%) | 2 (18%) |
| `unnamed-control` | P1 | 4 (3%) | 1 (9%) |
| `small-target` | P2 | 4 (3%) | 0 (0%) |
| `duplicate-description` | P2 | 4 (3%) | 0 (0%) |
| `relative-og-image` | P2 | 4 (3%) | 0 (0%) |
| `tiny-text` | P2 | 3 (2%) | 1 (9%) |
| `lazy-first-image` | P2 | 3 (2%) | 1 (9%) |
| `duplicate-id` | P1 | 3 (2%) | 0 (0%) |
| `ease-in-transition` | P2 | 3 (2%) | 0 (0%) |
| `generic-alt` | P2 | 3 (2%) | 0 (0%) |
| `broken-idref` | P2 | 2 (1%) | 1 (9%) |
| `noindex-left-on` | P1 | 2 (1%) | 1 (9%) |
| `button-no-type` | P2 | 2 (1%) | 1 (9%) |
| `input-type` | P2 | 2 (1%) | 0 (0%) |
| `focus-fade` | P2 | 2 (1%) | 0 (0%) |
| `font-display` | P2 | 1 (1%) | 3 (27%) |
| `font-not-woff2` | P2 | 1 (1%) | 2 (18%) |
| `list-markup` | P1 | 1 (1%) | 2 (18%) |
| `no-doctype` | P1 | 1 (1%) | 1 (9%) |
| `iframe-no-title` | P1 | 1 (1%) | 1 (9%) |
| `mixed-content` | P1 | 1 (1%) | 1 (9%) |
| `unlabelled-navs` | P2 | 1 (1%) | 1 (9%) |
| `autocomplete-off` | P2 | 1 (1%) | 0 (0%) |
| `generic-image-name` | P2 | 1 (1%) | 0 (0%) |
| `autoplay-unmuted` | P1 | 1 (1%) | 0 (0%) |
| `obsolete-element` | P2 | 1 (1%) | 0 (0%) |
| `tight-line-height` | P2 | 0 (0%) | 3 (27%) |
| `meta-refresh` | P2 | 0 (0%) | 1 (9%) |
| `bad-dir` | P1 | 0 (0%) | 1 (9%) |
| `tabindex-removed` | P2 | 0 (0%) | 1 (9%) |
| `accesskey` | P2 | 0 (0%) | 1 (9%) |
| `vague-button` | P2 | 0 (0%) | 0 (0%) |
| `paste-blocked` | P1 | 0 (0%) | 0 (0%) |
| `bad-json-ld` | P1 | 0 (0%) | 0 (0%) |
| `aria-hidden-focusable` | P1 | 0 (0%) | 0 (0%) |
| `canonical-mismatch` | P2 | 0 (0%) | 0 (0%) |
| `empty-heading` | P2 | 0 (0%) | 0 (0%) |
| `caps-display-leading` | P2 | 0 (0%) | 0 (0%) |
| `nested-interactive` | P1 | 0 (0%) | 0 (0%) |
| `positive-tabindex` | P1 | 0 (0%) | 0 (0%) |
| `role-img-no-name` | P1 | 0 (0%) | 0 (0%) |
| `doc-link-unannounced` | P2 | 0 (0%) | 0 (0%) |
| `underline-element` | P2 | 0 (0%) | 0 (0%) |
| `fake-disabled` | P2 | 0 (0%) | 0 (0%) |
| `broken-link` | P2 | 0 (0%) | 0 (0%) |
| `form-no-validation` | P2 | 0 (0%) | 0 (0%) |

These fire on both sides, as they should: a page with no `lang` or an unlabelled field has the problem whoever
wrote it. The human releases show more of the classic HTML problems (no viewport, no charset, missing alt text),
which fits pages written before those became defaults. The AI-built ones show more of the newer ones (missing
canonical and social-card tags, `100vh`, animation with no reduced-motion rule).

## Run it yourself

```sh
node bench/corpus.mjs       # clone the human releases first
node bench/ai-sample.mjs --release 0.40.0    # then the AI-built sample, and print these tables
```

`--release` installs that version from npm and measures it, so the numbers match what `npx tellsweep@0.40.0` reports even
after the rules here have changed. Without it, the script measures your checkout. The script needs a clone of this
repository, because the npm package leaves the benchmarks out.

To check one repo, check out the commit listed for it in `bench/ai-sample.json` first. `npx tellsweep` on its latest
commit reads different code. The script also prints the counts in [launch.md](launch.md) and [security.md](security.md).

The first run fetches about 2 GB for the AI-built sample. A repo that has since gone private or been deleted is
skipped and named as missing, so the totals can drift down over time. The saved counts are in
`bench/ai-sample-results.json`.
