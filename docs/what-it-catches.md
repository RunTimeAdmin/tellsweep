# What each rule catches

<!-- tellsweep-ok-file ai-self-reference chatgpt-citation chat-preamble chat-signoff prose-ai-phrases: each row quotes the tells a rule catches -->

The quick view, with examples. [rules.md](rules.md) lists every rule by category, with the release that added it and
what `--fix` does with it; `tellsweep --explain <rule>` prints one entry.

## Prose, code and tool leftovers

| Severity | Rule | Catches |
|---|---|---|
| P0 | `chat-preamble` | `Certainly! Here is...`, `Sure! Here's...`, or `Here's the updated README:` in a file's first three lines |
| P0 | `ai-self-reference` | `As an AI language model`, `my knowledge cutoff`, `as of my last update`, `not extensively documented in readily available sources` |
| P0 | `chatgpt-citation` | ChatGPT citation markers: `【4†source】`, `:contentReference[oaicite:0]`, `citeturn0search3`, `utm_source=chatgpt.com` |
| P0 | `elided-code` | A comment standing in for missing code: `// ... existing code ...`, `# rest of the function remains the same`, `// other methods remain the same`, `// implementation omitted for brevity` |
| P0 | `secret-in-code` | A key that looks live: Anthropic, OpenAI, AWS (and Bedrock), GitHub, GitLab, Stripe, Slack or Hugging Face tokens, two dozen more vendor shapes from Gitleaks' rules (SendGrid, Brevo, Shopify, npm, PyPI, DigitalOcean, Doppler, Linear, Notion, PlanetScale, Sentry, Grafana, Fly.io, Vault and others), a Slack, Discord or Teams webhook URL, a Telegram bot token, a Supabase secret key (`sb_secret_...`) or service_role JWT (the CLI's local demo key aside), or a private key, in code, config or a chat transcript (Aider history, SpecStory, `.chat`). Masked in the report |
| P1 | `committed-env-file` | A `.env` file git doesn't ignore with a secret in it (`STRIPE_SECRET_KEY=...`, masked), or any `.env.local`. Templates such as `.env.example` are fine |
| P1 | `public-env-secret` | A server-only secret named so the build ships it to the browser: `VITE_OPENAI_API_KEY`, `NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY`, `REACT_APP_STRIPE_SECRET_KEY`, in a `.env` file (templates too) or the code that reads it, or `'process.env.GEMINI_API_KEY': JSON.stringify(...)` in a Vite `define`, or a secret under `env` in `next.config`. Publishable, anon, Firebase and maps keys are fine |
| P1 | `prompt-echo-comment` | A comment written to the person in the chat: `// added per your request`, `# fixes the bug you mentioned`, `// per the task`, `// step 3 of the plan` |
| P1 | `box-drawing-divider` | A comment banner drawn with box-drawing lines: `// ── Helpers ──────────` (directory trees are fine) |
| P1 | `emoji-log` | A log or print line decorated with emoji: `console.log("🚀 Server running")`, `print("✅ Done")` (tests aside) |
| P1 | `chat-signoff` | `I hope this helps`, `Let me know if you need any changes`, `Would you like me to...`, `You're absolutely right!`, `I apologize for the confusion`, a line that's only `Want me to...?` |
| P1 | `ai-tool-file` | A personal tool file committed: `.aider.chat.history.md`, `.claude/settings.local.json`, `CLAUDE.local.md`, `AGENTS.local.md`, `.devin/config.local.json`, `.serena/project.local.yml`, or a folder of plans, memory or cache such as `.opencode/plans/`, `.zcode/`, `.claude/agent-memory-local/`, `.specstory/history/`, Replit Agent's `.local/state/replit/` and `.local/skills/` (one finding a folder). Shared files such as `CLAUDE.md`, `AGENTS.md` and `.cursorrules` are fine |
| P1 | `mcp-inline-secret` | An API key, token or password written into an MCP config (`.mcp.json`, `.cursor/mcp.json`, `.vscode/mcp.json`, `.codex/config.toml`) instead of `${VAR}`: in `env`, `headers` (Codex's `http_headers`), the server's URL (`?apiKey=...`, `/k/<key>/mcp`), or an argument (`--api-key`, `--header "Authorization: Bearer ..."`, a database URL with its password). Masked in the report. A default password or a database on localhost is fine |
| P1 | `mcp-broad-filesystem` | A filesystem MCP server given `/`, `C:\`, a whole home folder (`~`, `/home/me`), `/etc` or a folder of credentials (`~/.ssh`). A project folder below home is fine |
| P1 | `stub-comment` | A bare placeholder: `// TODO: implement`, `# Your code here`, `// Replace with actual API call`, or a Rust `todo!()` / `unimplemented!()` outside tests |
| P1 | `placeholder-value` | A value never filled in: `YOUR_API_KEY`, `<your-token>`, `postgres://user:password@`, `changeme` (example, sample and test files aside) |
| P1 | `phantom-import` | A JavaScript or TypeScript import of a package no `package.json` declares, often a name a model made up |
| P1 | `go-undeclared-import` | A Go import of a module the `go.mod` neither requires nor replaces and that isn't in the repository (another module of a `go.work` workspace counts). The standard library, cgo, `testdata/`, `vendor/`, `//go:build ignore` files and generator templates are left alone, and so is a project with no `go.mod` |
| P1 | `bidi-control-in-code` | A bidirectional control character (right-to-left override, an embedding or an isolate) in a source file: the Trojan Source attack (CVE-2021-42574), where code runs in one order and shows in the editor and the pull request in another. A line with right-to-left text whose controls are all closed on it is left alone, and so are direction marks and controls written as `\u` escapes |
| P1 | `backup-file` | A backup copy committed with the project: `server.py.bak`, `package.json.backup`, `.env.backup`, `app.ts.orig`, `Home.backup.tsx` (fixtures aside; `redis-backup.js` is a script, not a copy) |
| P1 | `ai-report-doc` | An agent's report on its own session, committed: `IMPLEMENTATION_SUMMARY.md`, `BUG_FIXES_APPLIED.md`, `INTEGRATION_COMPLETE.md`, `VERCEL_FIX.md` |
| P1 | `stand-in-comment` | A comment that admits the code is a stand-in: `// In a real application, this would call the API`, `# in production you'd use a proper parser` (examples, docs and tests aside) |
| P1 | `fake-latency` | A made-up delay for a backend: `// Simulate API call` over `await new Promise(r => setTimeout(r, 1000))`, or `asyncio.sleep(1)  # simulate processing` (mocks, stories and tests aside) |
| P2 | `swallowed-promise` | Four or more promise errors thrown away in one JavaScript or TypeScript file: `.catch(() => {})`, `.catch(() => null)`. One is often on purpose; a file of them hides failures. Tests are left alone, and so is a plain empty `catch {}`, which human code has more of |
| P2 | `prose-ai-phrases` | Three or more in one file: `in today's fast-paced world`, `let's dive in`, `a testament to`, `it's worth noting`, `let that sink in`, `isn't X. It's Y`, `here's the thing`, `plot twist:`, `experts agree`, `without further ado`, `setting the stage for`, `nestled in`, `meticulous`, `Full stop.`, `next-level`, `synergy`, and the `slop-copy` words |
| P2 | `md-emoji-heading` | A Markdown heading that opens with an emoji, `## 🚀 Getting started`, or three or more bullets that do, `- ✅ Fast` |
| P2 | `py-undeclared-import` | A Python import no requirements file, `pyproject.toml`, `setup.py`, `setup.cfg` or `Pipfile` declares (once a run; it may be optional) |
| P2 | `rust-undeclared-crate` | A Rust `use` or `extern crate` of a crate no `Cargo.toml` declares (dependencies, dev-, build-, target-specific and workspace ones, by key: `sha-1` is `sha1`) that isn't the standard library, the package itself, a workspace member, a module of the crate or a name a `use` brought into scope. Code inside strings and comments is not read |
| P2 | `local-path-leak` | A path on someone's own computer: `/Users/<name>/Projects/...`, `/home/<name>/code/...`, `C:\Users\<name>\Documents\...` (stand-in names such as `user` or `runner`, and tests, aside) |
| P2 | `hedging-comment` | A comment that hopes instead of explains: `// This should work now`, `# hopefully this fixes it`, `# not sure if this is right`, `# you may need to adjust this` (tests aside) |
| P2 | `change-label-comment` | A comment that labels an edit instead of explaining the code: `// FIX: Removed the status card`, `# NEW: prefer shorter holds`, `// CRITICAL FIX: ...` |
| P2 | `ascii-banner-comment` | Four or more section banners of dashes or equals signs in one file: `// ---- Helpers ----`, `# === CONFIG ===` |
| P2 | `section-label-comment` | A comment that is only a section label: `// Helper functions`, `# Constants`, `// Error handling`, `// Main logic` (tests aside) |
| P2 | `emdash-comment` | Three or more code comments in one file with an em dash between words. Few people type one into an editor; models do. Reported once a file |
| P2 | `done-heading` | A Markdown heading or status line reporting a task done: `### Configuration Applied ✅`, `## Implementation Complete`, `**Status:** ✅ Complete` |
| P2 | `builder-readme` | An app builder's README, never replaced: `Welcome to your Lovable project`, a `lovable.dev/projects/` or `v0.dev/chat/` link |
| P2 | `emdash-prose` | Five or more em dashes (or spaced en dashes) between words in one Markdown file. One or two are a writer's choice; a cluster is a rhythm generated docs fall into. Reported once a file |
| P2 | `mojibake-text` | Three or more pieces of mojibake in a document (`â€™` for ’, `Ã©` for é, `â•â•` for ══): UTF-8 text read as Windows-1252 and saved again, as PowerShell 5 does. Reported once a file |
| P2 | `bold-label-list` | 25 or more `- **Label:** text` bullets in one Markdown file. Reported once a file |
| P2 | `title-case-heading` | A Markdown file whose long headings are nearly all In Title Case (four or more, 90% of those with four words or more). Reported once a file |
| P2 | `mcp-unpinned-server` | An MCP server started with `npx`, `uvx` or `bunx` and no exact version (`@latest`, a range such as `@^1.0.0` and a git URL with no commit count): each start runs whatever the registry serves that day |
| P2 | `mcp-unfrozen-launcher` | An MCP server pinned to a version but still started with `npx`, `uvx`, `bunx` or `pnpm dlx`: its dependencies are resolved fresh each time, so the code changes while the version doesn't. `--before` (npx) or `--exclude-newer` (uvx) freezes them |
| P2 | `mcp-shell-wrapper` | An MCP server started through a shell: `cmd /c npx ...`, `bash -c ...`, `powershell -Command ...` |
| P2 | `mcp-auto-approve` | An MCP server's tools approved in advance in a shared config: Gemini's `"trust": true`, `"*"` in `alwaysAllow` (Roo Code, Cline) or `autoApprove` (Kiro), Codex's `default_tools_approval_mode = "approve"`, or a pre-approved tool that runs commands or code, executes SQL or writes files (`execute_sql`, `apply_migration`, `run_command`, `write_file`). Read-only tools are fine |
| P1 | `agent-permission-bypass` | A coding agent's permission prompts turned off for everyone who opens the repo: `"Bash"` or `"Bash(*)"` allowed outright, or `--dangerously-skip-permissions` in `.claude/settings.json`; `sandbox_mode = "danger-full-access"` in `.codex/config.toml`; `"chat.tools.autoApprove": true` (or the global or any-command terminal form), or an agent extension's `allowedCommands` set to `["*"]` (Roo Code, Kilo Code, Antigravity), in `.vscode/settings.json`; `"Shell(*)"` or `"Shell(**)"` in `.cursor/cli.json`; `allowed-tools: Bash` in a skill's or slash command's front matter. P2 for `"defaultMode": "bypassPermissions"` in `.claude/settings.json` and `permissionMode: bypassPermissions` in a subagent, which only Claude Code before 2.1.257 and 2.1.267 obeys |
| P1 | `hidden-instruction-char` | An invisible character (zero-width, bidirectional control or mark, Unicode tag, Hangul filler, line separator, a run of variation selectors, or a control character such as an escape sequence or backspace that hides text in a terminal) in a file an agent reads as instructions: `CLAUDE.md`, `AGENTS.md`, `.cursorrules`, Cursor and Copilot rules, `SKILL.md`, slash commands (including Gemini and Qwen `.toml` commands) and subagents, hooks, MCP configs. In JSON and TOML the `\u` escape of one counts too. Tag characters are spelled out in the report. A leading byte order mark, emoji sequences, joiners a script needs, direction marks next to Hebrew or Arabic and soft hyphens inside words are left alone |
| P2 | `agents-md-unread` | An `AGENTS.md` next to a `CLAUDE.md` that never mentions it. Claude Code reads `AGENTS.md` only when there is no `CLAUDE.md`, so by default it never loads those instructions. An import (`@AGENTS.md`) fixes it; an `AGENTS.md` that points to `CLAUDE.md`, copies it or says it's for other agents passes |
| P1 | `agent-remote-exec` | A skill, agent rule file, slash command or agent hook (Claude Code, Codex, Cursor, Copilot, Gemini CLI, Windsurf, Devin, Qoder, Kiro, a plugin's `hooks/hooks.json`) that runs a base64-encoded command, unpacks or links to a password-protected archive, pipes a download from a bare IP or paste site into a shell, or sends a credential file over the network: the 2026 malicious-skill patterns. A vendor installer from a named host (`curl https://astral.sh/uv/install.sh \| sh`) is left alone |
| P1 | `agent-backdoor` | A skill, agent rule file, slash command or agent hook that opens a reverse shell (`nc -e`, `/dev/tcp`, socat `EXEC:`, socket one-liners), leaves a way back in (an SSH key, sudoers, PAM, `/etc/ld.so.preload`, a cron job, service or shell startup line that runs a download or a temp file), pipes the whole environment or a `.env` file to the network, or wipes `/`, a system folder or the home folder. Lines that say not to do it, permission deny rules and IOC tables are left alone |
| P1 | `waiver-no-reason` | Only with `--require-reason`: a `tellsweep-ok` waiver that doesn't say why |
| P1 | `waiver-expired` | A `tellsweep-ok` waiver past its `expires=` date: it keeps nothing, so the finding it held is back |

## Sites (HTML and CSS)

`purple-gradient`, `trust-gradient`, `gradient-text`, `left-accent-card`, `glow-shadow`, `transition-all`, `hover-scale`
and `decorative-pulse` also read Tailwind classes
in components (`.jsx`, `.tsx`, `.vue`, `.svelte`, `.astro`) and HTML. In React components the copy rules and
`emoji-icon` read the JSX text too, and the gradient rules read inline styles; see [usage.md](usage.md#what-it-reads).

| Severity | Rule | Catches |
|---|---|---|
| P1 | `purple-gradient` | Violet or indigo gradient |
| P1 | `trust-gradient` | Two-stop blue to cyan gradient |
| P1 | `ai-default-indigo` | Tailwind indigo or violet (`#6366f1`, `#7c3aed`...) anywhere, tokens included |
| P1 | `emoji-icon` | Emoji in a heading, button, list item or `*icon*` element |
| P1 | `left-accent-card` | Rounded box with a colored left border of 2px or more |
| P0 | `invented-metric` | "10x faster", "99.9% uptime", "zero downtime" |
| P0 | `filler-copy` | lorem ipsum, "feature one", "placeholder text" |
| P1 | `instrument-serif-italic` | Italic Instrument Serif, in CSS or a Google Fonts link |
| P1 | `single-typeface` | One typeface for the whole site (mono faces aside) |
| P1 | `stock-display-font` | Headlines in Inter, Geist, Space Grotesk, Poppins and the rest of the stock list |
| P1 | `tight-headline-tracking` | -0.02em or tighter on a headline or text of 32px and up |
| P1 | `gradient-text` | `background-clip: text` over a gradient |
| P1 | `caps-tracking` | `text-transform: uppercase` with less than 0.06em letter-spacing |
| P1 | `long-dash` | Em-dash, or an en-dash with spaces round it, in visible copy, alt or title text |
| P1 | `slop-copy` | `seamless`, `unlock`, `elevate`, `streamline`, `delve`, `it's not just X, it's Y`... |
| P1 | `placeholder-image` | Unsplash, picsum, placehold.co and the like |
| P1 | `clickable-div` | `onclick` on a div, span or other element a keyboard cannot reach, or an `<a>` with no href |
| P1 | `focus-removed` | `outline: none` or `0` when the site has no `:focus-visible` style anywhere |
| P1 | `img-no-alt` | `<img>` with no alt attribute (`alt=""` is fine for decoration) |
| P1 | `zoom-disabled` | `user-scalable=no` or `maximum-scale=1` in the viewport tag |
| P1 | `reduced-motion` | Any animation on a site with no `prefers-reduced-motion` rule (reported once) |
| P1 | `nested-cards` | An element with a card class (`card`, `price-card`, `lime__card`) inside another |
| P1 | `oops-error` | "Oops", "Something went wrong" |
| P1 | `unverified-claim` | "Trusted by 10,000+ teams", "Join over 5k creators" |
| P1 | `low-contrast` | `color` and a solid `background` in one rule under 4.5:1 (3:1 for 24px, or bold 18.66px, and up) |
| P1 | `unnamed-control` | A button or link holding only an icon, with no aria-label or title |
| P1 | `input-no-label` | A form field with no `<label>`, wrapping label, aria-label or title |
| P1 | `no-viewport` | A page with a `<head>` and no viewport meta tag |
| P1 | `paste-blocked` | An `onpaste` that returns false or calls preventDefault |
| P1 | `no-doctype` | A page (one with `<html>` or `<head>`) that does not start with `<!doctype html>` |
| P1 | `no-lang` | `<html>` with no `lang` |
| P1 | `no-title` | A page with no `<title>`, or an empty one |
| P1 | `duplicate-title` | The same `<title>` on two or more pages |
| P1 | `duplicate-id` | Two elements on one page with the same `id` |
| P1 | `bad-json-ld` | A `<script type="application/ld+json">` block that does not parse |
| P1 | `iframe-no-title` | An `<iframe>` with no `title` (unless it is `aria-hidden`) |
| P1 | `aria-hidden-focusable` | A link, button, field or `tabindex` element inside (or on) `aria-hidden="true"`, unless it is `inert`, `hidden`, `tabindex="-1"`, or hidden by a plain `.class` or `#id` rule with `visibility: hidden` or `display: none` |
| P1 | `mixed-content` | A script, stylesheet, image (`src`, `srcset`, `poster`), frame, media file, icon or preload, or a CSS `url()` or `@import`, loaded over `http://` (localhost aside; plain links are fine) |
| P1 | `noindex-left-on` | A robots, googlebot or bingbot meta tag with `noindex` or `none`, or a robots.txt group for `User-agent: *` holding `Disallow: /` (error pages such as `404.html` and redirect stubs with a meta refresh aside) |
| P1 | `italic-word-heading` | An `<h1>` to `<h3>` with one word or a short phrase in `<em>`, `<i>` or an italic span, and two or more roman words beside it |
| P1 | `autoplay-unmuted` | A `<video autoplay>` without `muted` |
| P1 | `hidden-until-js` | A reveal class (reveal, fade-in, animate, aos, in-view, slide-in) set to `opacity: 0` or `visibility: hidden` with no `html.js`-style scoping, no animation of its own and no `@starting-style` on the site |
| P1 | `nested-interactive` | A link, button, field, `<details>`, `<label>`, frame or media with controls inside an `<a href>` or a `<button>` |
| P1 | `list-markup` | A `<ul>` or `<ol>` child other than `<li>`, `<script>` or `<template>`; a `<dl>` child other than `<dt>`, `<dd>` or `<div>` (left-out end tags understood) |
| P1 | `positive-tabindex` | `tabindex` greater than 0 |
| P1 | `bad-dir` | A `dir` value other than `ltr`, `rtl` or `auto` |
| P1 | `role-img-no-name` | An element other than `<img>` or `<svg>` with `role="img"` and no `aria-label`, `aria-labelledby` or `aria-hidden` |
| P2 | `few-weights` | Three font weights or fewer across the site |
| P2 | `filler-words` | `basically`, `essentially`, `of course`, `it's worth noting` |
| P2 | `transition-all` | `transition: all`, or a shorthand that names no property (once a file) |
| P2 | `hover-scale` | A hover that scales up or lifts something that is not a button |
| P2 | `decorative-pulse` | An animation that loops forever on something that is not loading or spinning |
| P2 | `glow-shadow` | A box-shadow or text-shadow that is a colored glow: strong color, 8px blur or more, barely offset |
| P2 | `status-dot` | A round 3 to 12px colored dot |
| P2 | `icon-tile` | A 32 to 64px rounded square, centered, with a faint tinted background: the feature-card icon tile |
| P2 | `glass-everywhere` | `backdrop-filter` on three or more rules |
| P2 | `vague-button` | A button or link that says Submit, Click here or Tap here |
| P2 | `heading-skip` | A heading more than one level below the one before it (h1 then h3) |
| P2 | `input-type` | An email or phone field (by name or id) left as `type="text"` |
| P2 | `autocomplete-off` | `autocomplete="off"` on a form, or on an email, phone, password, address or person's-name field |
| P2 | `layout-animation` | A transition or keyframes on top, left, width, height or margin (once a file). Progress bar fills, folding panels and skip links are left alone: no transform does their job |
| P2 | `huge-z-index` | `z-index` of 9999 or more |
| P2 | `tiny-text` | Body text (`body`, `p`, `li`, `td`, `dd`, `blockquote`) under 12px |
| P2 | `tight-line-height` | Body text with line-height under 1.3 |
| P2 | `vh-height` | `height` or `min-height: 100vh` with no `dvh` or `svh` in the same rule |
| P2 | `small-target` | A button (`button`, `.btn`, `.close`, `.toggle`...) under 24 by 24px with no padding |
| P2 | `charset-missing` | No `<meta charset>`, or one after the first 1024 bytes |
| P2 | `img-no-size` | An `<img>` with a source but no `width` and `height`, no aspect-ratio, and no CSS rule sizing it (by its class, a bare `img` rule, or a `.parent img` rule it sits inside) |
| P2 | `lazy-first-image` | The first `<img>` on a page with `loading="lazy"` |
| P2 | `broken-idref` | `for`, `aria-labelledby`, `aria-describedby` or `aria-controls` naming an id not on the page |
| P2 | `duplicate-description` | The same meta description on two or more pages |
| P2 | `canonical-mismatch` | A canonical link and `og:url` that name different addresses (a trailing slash aside) |
| P2 | `font-display` | An `@font-face` with no `font-display` |
| P2 | `font-not-woff2` | An `@font-face` that downloads a font with no WOFF2 file in its `src` |
| P2 | `meta-refresh` | A `<meta http-equiv="refresh">` redirect |
| P2 | `empty-heading` | A heading with no text, unless it has an `id`, a `data-` attribute or `aria-live` (a script fills those) |
| P2 | `scale-from-zero` | `scale(0)`, `scale(0, 0)`, `scale3d(0, 0, ...)` or `scale: 0` in a transform (`scaleX(0)` for a line that draws in is fine) |
| P2 | `ease-in-transition` | A `transition` or `transition-timing-function` using `ease-in` (keyframe animations aside) |
| P2 | `sticky-hover` | `:hover` rules outside `@media (hover: hover)`, `(any-hover: hover)` or `(pointer: fine)` (reported once, with the count) |
| P2 | `slow-ui-motion` | A transition over 300ms on a control (link, button, field, tab, toggle, tooltip, dropdown), or over 500ms on a menu, drawer, modal, sheet or toast |
| P2 | `no-description` | A full page with no meta description (error pages and redirect stubs aside) |
| P2 | `no-canonical` | A full page with no `rel="canonical"` link (error pages and redirect stubs aside) |
| P2 | `no-og-image` | A full page with no `og:image` (error pages and redirect stubs aside) |
| P2 | `h1-count` | A full page with no `<h1>`, or more than one (redirect stubs aside) |
| P2 | `title-length` | A `<title>` under 30 or over 60 characters, an entity counting as one (error pages and redirect stubs aside) |
| P2 | `generic-image-name` | An `<img>` file named image, img, photo, hero, banner, screenshot, untitled, download, DSC or file (with or without a number), only a number, or an ID |
| P2 | `robots-sitemap` | A website folder with no `robots.txt` or no sitemap, or a robots.txt with no `Sitemap:` line. Looks in the root, `public/`, `static/` and `src/`, and counts Next's `app/robots.ts` and `app/sitemap.ts`, a sitemap plugin in `package.json`, `jekyll-sitemap` and Hugo (checked only when tellsweep is pointed at a folder that is a website) |
| P2 | `focus-fade` | A transition on a `:focus` rule, or any transition that names `outline`, `outline-width`, `outline-offset` or `outline-style` (a utility that only lists `outline-color` among other colors is fine) |
| P2 | `pure-black-white` | `#000`, `#fff`, `black`, `white` or their `rgb()` as a color outside the `:root` or `html` color variables (once a file) |
| P2 | `too-many-families` | More than three font families across the site (icon fonts aside) |
| P2 | `caps-display-leading` | An uppercase headline (or text 32px or larger) with `line-height` under 1 |
| P2 | `template-punctuation` | Two or more middle dots or bullets joining short meta strings, or an arrow glued after link or button text (`Learn more →`); a back link's leading `←` is fine |
| P2 | `vw-width` | `width` or `min-width` of exactly `100vw` (`calc(100vw - 32px)` is fine) |
| P2 | `double-sticky` | Two selectors in one file with `position: sticky; top: 0` (headers inside a dialog, menu or table aside) |
| P2 | `bounce-easing` | A `transition` whose `cubic-bezier()` has a y value above 1 or below 0 (custom properties resolved) |
| P2 | `svg-no-label` | An inline `<svg>` or `<canvas>` with no `aria-hidden`, `aria-label`, `<title>` or fallback text (sprites and hidden ones aside) |
| P2 | `browser-chrome` | A class name for a drawn browser or window bar (`browser-bar`, `traffic-lights`, `window-dots`, `url-pill`) |
| P2 | `eyebrow-label` | An element classed eyebrow, kicker, overline, pre-title or super-title right before a heading |
| P2 | `numbered-eyebrow` | Two or more numbered labels in one page or component: `01 · Select ECU`, `02 / About you`. Reported once a file |
| P2 | `scroll-cue` | An element whose whole text is a scroll cue: `Scroll to explore`, `Scroll down ↓` |
| P2 | `border-wide-shadow` | Three or more boxes in the CSS with both a 1px border and a drop shadow of 24px blur or more. Menus, modals and other floating panels don't count. Reported once, with the count |
| P2 | `straight-quotes` | Straight double quotes around a phrase in the copy (once a page) |
| P1 | `fake-urgency` | Invented scarcity or live activity: "only 3 spots left", "12 people are viewing", "limited-time offer", "act now" |
| P2 | `proof-claim` | A credential or press claim with nothing to back it: "As seen on", "award-winning", five stars, SOC 2, HIPAA compliant, "bank-grade encryption" |
| P2 | `three-dot-ellipsis` | `...` in the copy (once a page; a shortened hash or address such as `CA 6b7KQs...` aside) |
| P2 | `tabindex-removed` | `tabindex="-1"` on a link, frame, or enabled button or field that is not hidden (widget roles such as tab, menuitem and option aside) |
| P2 | `link-as-button` | An `<a>` whose `href` is `#`, empty or `javascript:` (a `download` link a script fills is fine) |
| P2 | `button-no-type` | A `<button>` with no `type` inside a `<form>` |
| P2 | `unlabelled-navs` | More than one `<nav>` on a page with at least one unnamed |
| P2 | `accesskey` | Any `accesskey` attribute |
| P2 | `generic-alt` | Alt text that is only a type word (image, logo, photo, icon...), starts with "image of" or similar, ends in image, graphic or logo, or is a file name (images hidden with `aria-hidden` aside) |
| P2 | `new-tab-unannounced` | `target="_blank"` links whose text, label or title does not mention a new tab or window (once a page) |
| P2 | `doc-link-unannounced` | A link to a `.pdf`, `.doc(x)`, `.xls(x)` or `.ppt(x)` file whose words do not name the format |
| P2 | `underline-element` | A `<u>` element |
| P2 | `section-no-heading` | A `<section>` with no heading inside and no `aria-label` or `aria-labelledby` |
| P2 | `obsolete-element` | center, font, marquee, blink, big, tt, strike, acronym, frame and the other obsolete elements (`<menu>` and `<hgroup>`, current again, aside) |
| P2 | `fake-disabled` | A button, link or input with a `disabled` class but no `disabled` or `aria-disabled` attribute |
| P2 | `text-justify` | `text-align: justify` |

## Launch readiness

The whole-site checks below run only when tellsweep is pointed at a folder that is a website: an `index.html` in the
folder, `public/`, `static/` or `src/` (or the same under `client/`, `frontend/`, `web/`, `website/`, `site/` or
`www/`), or a Next, Astro, Nuxt, Gatsby, Remix or SvelteKit config. A library with HTML examples gets none of them.
`--preset launch` runs these with the other pre-launch rules; [launch.md](launch.md) maps a common launch checklist.

| Level | Rule | What it catches |
|---|---|---|
| P1 | `no-privacy-page` | A website that collects personal data (an email, phone, name or password field in HTML, JSX, Vue, Svelte or Astro; a Google, Plausible, PostHog, Hotjar or similar tracker; a sign-in or payments package or call) with no file or link with "privacy" in it. A tracker snippet still holding `UA-XXXXX-Y` and admin-only logins aside |
| P2 | `no-terms-page` | A website with accounts or payments (a password field that is not an API key box, Supabase or Firebase sign-up calls, next-auth, Clerk, Stripe and the like) with no terms page or link |
| P2 | `no-favicon` | No `favicon.*` or `apple-touch-icon.*` file anywhere, no Next `app/icon.*`, and no `<link rel="icon">` on any page |
| P2 | `no-404-page` | A website with more than one address (two pages, a router package, or a framework) and no `404.html`, `404.js`, `not-found.tsx`, `+error.svelte`, `error.vue` or catch-all route (`path="*"`, `/:pathMatch(.*)*`, a `NotFound` component) |
| P2 | `heavy-image` | A committed image over 500 KB under `public/`, `static/`, `assets/`, `images/`, `img/`, `media/` or `src/` (docs, tests, examples and screenshots folders aside) |
| P2 | `broken-link` | An `<a href>` or `<img src>` on a full page that points at a file the folder does not have (case counts). Addresses with no extension are checked only on a multi-page static site with no server code; templates, site generators (Jekyll, Hugo, MkDocs, Eleventy, Docusaurus, Sphinx) and docs folders aside |
| P2 | `form-no-validation` | A POST form with two or more text fields and no `required`, `pattern`, `minlength`, `min`, `max` or checking type (email, tel, url, number, date) on any of them. A form with `novalidate`, `onsubmit` or a submit listener on the page is left to its script |
| P2 | `relative-og-image` | `og:image` or `twitter:image` given as a relative path (`/og.png`), which link previews cannot fetch |

## App security

Off unless asked for: `--preset security`, or a rule named in `.tellsweeprc.json`. These find holes in an app, not
signs that AI wrote it. [security.md](security.md) maps a 30-item security checklist to them, and [audit.md](audit.md) a 16-item app audit list (`tellsweep audit`). Tests, fixtures,
examples and docs folders are skipped, since they show insecure code on purpose.

| Severity | Rule | Catches |
|---|---|---|
| P1 | `sql-string-built` | SQL with values pasted into its text: `` db.query(`SELECT ... WHERE email = '${email}'`) ``, `"... WHERE id = " + req.params.id`, `cursor.execute(f"... {name}")`, `"... = %s" % name`, `fmt.Sprintf("... '%s'")`. Tagged templates (`` sql`...` ``), placeholders, CONSTANTS and table or column names pass |
| P1 | `weak-password-hash` | A password through MD5, SHA-1 or SHA-256/512 (`createHash('sha256').update(password)`, `hashlib.md5(password...)`, `CryptoJS.SHA256(password)`) or `btoa(password)` |
| P1 | `open-database-rules` | Firebase rules in test mode (`if request.time < timestamp.date(...)`), a write allowed `if true` or with no condition, a read of `{document=**}` `if true`, and in Realtime Database rules `".write": true`, a top-level `".read": true` or a date-only `"now < 1767225600000"` |
| P1 | `supabase-no-rls` | A `create table` in the public schema, in a SQL file under `supabase/`, that no `alter table ... enable row level security` covers, and any `disable row level security` |
| P1 | `supabase-definer-exposed` | A `security definer` function in the public schema, in a SQL file under `supabase/`, that writes data (`update user_billing set credits = ...`), never checks the caller (`auth.uid()`, `auth.role()`) and is not revoked from both `anon` and `authenticated`: anyone with the anon key can call it at `/rest/v1/rpc/<name>`. `revoke ... from public` alone does not count, since Supabase grants the two roles by name. Trigger functions and read-only ones pass |
| P1 | `supabase-user-edits-billing` | A policy that lets a user insert or update their own row (`using (user_id = auth.uid())`) of a billing, payments, credits, profiles or members table that has a credits, balance, tier, plan or role column. A column grant, a revoke of `update` from `authenticated`, or a trigger that refuses `new.role is distinct from old.role` passes |
| P1 | `supabase-open-read-policy` | A read policy with `using (true)`, open to anon, on a table with a password, token or birth date, or with the email, phone or address of people (`profiles`, `customers`, `orders`). A public `posts` table, a shop's phone number and a policy `to authenticated` pass |
| P1 | `supabase-open-write-policy` | A write policy with `with check (true)` or `using (true)` on a payments, billing, credits or orders table, or named for the server (`"Service role inserts payments"`) with no `to service_role`, so it applies to anon too. An open insert on a contact form passes |
| P1 | `webhook-unverified` | A handler that reads a Stripe event (`checkout.session.completed`, `invoice.paid`), a GitHub delivery (`X-GitHub-Event`), a Clerk event (`user.created`), or a Lemon Squeezy, Paddle, Razorpay, PayPal or Shopify event from the request, in a project that never verifies one (`constructEvent`, an HMAC compare, svix), or a verify function that only returns `true` |
| P1 | `supabase-service-role-client` | `process.env.SUPABASE_SERVICE_ROLE_KEY` or `SUPABASE_SECRET_KEY` read in a `'use client'` file, a Vue or Svelte component, or a component of a Vite or Create React App project. A server component or a route handler is fine |
| P1 | `stripe-webhook-parsed-body` | `constructEvent(...)` given a body that was already parsed: `await req.json()`, `JSON.stringify(body)`, `req.body` after `app.use(express.json())`, or a `pages/api` route that leaves `bodyParser` on. Stripe signs the raw bytes, so every real event is refused |
| P1 | `vercel-cron-unauthenticated` | A path under `crons` in `vercel.json` whose Next.js, Vercel `api/` or SvelteKit handler never checks `CRON_SECRET` or anything else about the caller. Health checks and keep-alive pings pass, and so does a handler behind a middleware that checks the secret |
| P1 | `client-price-trusted` | `stripe.paymentIntents.create({ amount: req.body.amount })`, a Checkout `unit_amount` or PayPal `value` from the request, also a step or two on (`const cents = Math.round(amount * 100)`). Prices looked up from a product or price id pass |
| P1 | `role-from-request` | `User.create({ email, role })` with `role` from `req.body` on sign-up, `User.create(req.body)` in a register route, and `user_metadata.role` or `raw_user_meta_data->>'role'` in code or SQL (users can edit their own `user_metadata`). Roles checked against a list first, and admin screens, pass |
| P1 | `static-serves-root` | `express.static(__dirname)` or `('.')`, `StaticFiles(directory=".")`, Flask `static_folder='.'`, a Dockerfile `COPY . /usr/share/nginx/html` with no `.dockerignore` for `.git` and `.env` |
| P1 | `upload-unsafe-name` | `f.save(os.path.join(UPLOADS, f.filename))` without `secure_filename`, `writeFile(path.join(dir, file.name))` for a File from `formData`, express-fileupload's `file.mv(path.join(dir, file.name))`. multer's names pass (busboy strips folders) |
| P2 | `unsanitized-html` | A value rendered as raw HTML with no sanitizer in the file: `dangerouslySetInnerHTML={ { __html: post.body } }`, `v-html="comment.text"`, `{@html message}`, `` res.send(`<h1>${req.query.q}</h1>`) `` or a Flask f-string with request input, `el.innerHTML = location.hash`, `'autoescape': False` in Django's `TEMPLATES`. JSON-LD, SVG icons, CONSTANTS and files that use DOMPurify or sanitize-html pass |
| P2 | `cors-wildcard` | `app.use(cors())` with no options, `origin: '*'`, `Access-Control-Allow-Origin: *` in code, `vercel.json`, `netlify.toml` or `_headers`, `allow_origins=["*"]`, `CORS(app)`, `CORS_ALLOW_ALL_ORIGINS = True`, or `origin: true` with `credentials: true` (once a file; React components aside) |
| P2 | `insecure-cookie` | A session or token cookie set without `httpOnly` (`res.cookie('token', t)`), any cookie with `secure: false` or `httpOnly: false`, a session middleware with `cookie: { secure: false }`, a token written to `document.cookie`, `SESSION_COOKIE_SECURE = False` in Django settings. CSRF cookies and options from a helper pass |
| P2 | `jwt-no-expiry` | `jwt.sign(payload, secret)` with no `expiresIn`, `jwt.encode(...)` in a file that never sets `exp`, `new SignJWT(...)` with no `setExpirationTime` |
| P2 | `upload-no-limit` | `multer({ dest })` or `multer()` with no `limits`, busboy with no `limits`. formidable is left alone: it caps a file at 200 MB by default |
| P2 | `public-bucket` | `createBucket(name, { public: true })`, `insert into storage.buckets ... public ... true`, an S3 `public-read` ACL or public access block set to `false`, a GCS bucket granted to `allUsers` |
| P2 | `stack-trace-response` | `res.status(500).json({ stack: err.stack })`, `NextResponse.json({ error: e.stack })`, `jsonify({"error": traceback.format_exc()})`, Spring Boot's `server.error.include-stacktrace=always`. One behind a `NODE_ENV` or debug check passes |
| P2 | `debug-mode-on` | `app.run(debug=True)` in a Flask app, `DEBUG = True` in Django settings that aren't named for development, local or test, `config.consider_all_requests_local = true` in Rails' `production.rb` |
| P2 | `tls-verify-off` | `rejectUnauthorized: false`, `NODE_TLS_REJECT_UNAUTHORIZED = '0'`, `requests.get(url, verify=False)`, `ssl._create_unverified_context`, Go's `InsecureSkipVerify: true`, `noTLSVerify: true` in a cloudflared tunnel config |
| P2 | `secret-in-log` | `console.log('login', email, password)`, `` console.log(`token: ${accessToken}`) ``, `console.log(process.env.OPENAI_API_KEY)`, `logger.info(f"key {api_key}")`. A length, a slice, `!!token` and a plain `token` (AI apps stream text tokens) pass |
| P2 | `env-not-ignored` | A `.env.example` (or `.sample`, `.template`) whose folder's `.gitignore` files don't ignore `.env`, so the real keys go in with the next `git add .` |
| P2 | `no-security-headers` | An Express, Fastify, Koa or Hono server, `next.config`, `vercel.json`, `netlify.toml` or `_headers`, and no Content-Security-Policy, frame-ancestors, X-Frame-Options, HSTS, nosniff or helmet anywhere in the project (once) |
| P2 | `signing-key-in-code` | `SECRET_KEY = 'django-insecure-...'` (also as an `os.environ.get` fallback), `app.secret_key = '...'` or `app.config['SECRET_KEY'] = '...'` in a Flask app, a literal `secret_key_base` under `production:` in `config/secrets.yml` or in `production.rb`. Keys from the environment, development settings and Rails' development and test keys pass |
| P2 | `allowed-hosts-wildcard` | `ALLOWED_HOSTS = ['*']` in Django settings that aren't named for development, local or test |
| P2 | `debug-endpoint-exposed` | `management.endpoints.web.exposure.include=*` (or `env`, `heapdump`, `jolokia`, `shutdown` and the like) in a Spring Boot `application.properties` or `.yml`, `spring.h2.console.settings.web-allow-others=true`. Dev, local and test profiles pass |
| P2 | `nginx-alias-traversal` | `location /static { alias /srv/static/; }` in an nginx config: no slash on the location, one on the alias, so `/static../` reads the folder above |
| P2 | `login-no-rate-limit` | A `POST /login`, `/verify-otp`, `/reset-password` route (Express, Next.js, FastAPI, Flask, and Go: gin, echo, fiber, chi, net/http) in a project with no rate limiter or failed-attempt counter anywhere. Routes that hand off to Supabase, Firebase, Clerk, Auth0 and the like pass |
| P2 | `ai-route-no-auth` | `/api/chat` (Next.js, a Supabase Edge Function, Express, Hono, Flask, FastAPI) calling OpenAI, Anthropic, Gemini, Groq or OpenRouter in a file with no session, token, captcha or guard, in a project with no rate limiter, quota or credits. A route that takes the visitor's own API key passes |
| P2 | `admin-route-no-auth` | `app.get('/api/admin/users', (req, res) => ...)`, an `app/api/admin/.../route.ts` or a FastAPI `/admin` route in a file with no auth, session, token, role or guard anywhere, and no `middleware.ts` covering `/admin`. P1 for a handler that changes data (POST, PUT, PATCH, DELETE), when no file in the project mounts a guard |
| P2 | `prompt-injection-system` | `` { role: 'system', content: `You are ${req.body.persona}` } ``, Anthropic's `system:` or a LangChain `SystemMessage` built from request text. A system prompt passed through whole (an LLM proxy) passes |

## Compliance (off unless asked for: `--preset compliance` or `tellsweep audit --compliance`)

Engineering triage for code that often falls under a privacy or consumer-protection law, not legal advice.
[audit.md](audit.md#compliance-checklist) has the six-item checklist these belong to.

| Severity | Rule | Catches |
|---|---|---|
| P2 | `google-fonts-remote` | `<link href="https://fonts.googleapis.com/css2?family=Inter">`, `@import url(https://fonts.googleapis.com/...)`, a preconnect to `fonts.gstatic.com`, `WebFont.load({ google: ... })`. `next/font/google`, `@fontsource/*` and a Content-Security-Policy that only lists the domains pass |
| P2 | `session-replay-unmasked` | Replay set to record typing: `maskAllInputs: false` (PostHog, Sentry, rrweb), `maskAllText: false`, Datadog `defaultPrivacyLevel: 'allow'`, OpenReplay `defaultInputMode: 0`, Highlight `privacySetting: 'none'`, `LogRocket.init` with no `inputSanitizer: true`, rrweb `record()` with no `maskAllInputs: true`. Tools left on their masked defaults pass |
| P2 | `marketing-email-no-unsubscribe` | A newsletter, campaign, promo or digest template (`emails/weekly-digest.tsx`, `templates/email/promo.mjml`) with no unsubscribe link or merge tag. Receipts, resets and other transactional mail, and templates that include a shared footer or layout, pass |
