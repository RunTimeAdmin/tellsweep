# How well it works

Two checks, both in `bench/`, both run in CI.

## It catches what it should

`bench/samples/` holds a "before" for each tell, written the way an AI tool leaves it, and the "after" a person
would ship. Every "before" must be caught and every "after" must come back clean. Where `--fix` applies, it must
turn the "before" into exactly the "after". Run `node bench/samples.mjs` for this table:

| Sample | Caught | After is clean | --fix |
|---|---|---|---|
| `chat-preamble` | `chat-preamble` | yes | yes, exact |
| `chat-signoff` | `chat-signoff` | yes | yes, exact |
| `ai-self-reference` | `ai-self-reference` | yes | no (a person decides) |
| `chatgpt-citation` | `chatgpt-citation` | yes | yes, exact |
| `ai-tool-file` | `ai-tool-file` | yes | untracks the file |
| `committed-env-file` | `committed-env-file` | yes | untracks the file |
| `prompt-echo-comment` | `prompt-echo-comment` | yes | yes, exact |
| `box-drawing-divider` | `box-drawing-divider` | yes | yes, exact |
| `ascii-banner-comment` | `ascii-banner-comment` | yes | no (a person decides) |
| `emoji-log` | `emoji-log` | yes | no (a person decides) |
| `elided-code` | `elided-code` | yes | no (a person decides) |
| `stub-comment` | `stub-comment` | yes | no (a person decides) |
| `placeholder-value` | `placeholder-value` | yes | no (a person decides) |
| `phantom-import` | `phantom-import` | yes | no (a person decides) |
| `py-undeclared-import` | `py-undeclared-import` | yes | no (a person decides) |
| `prose-ai-phrases` | `prose-ai-phrases` | yes | no (a person decides) |
| `md-emoji-heading` | `md-emoji-heading` | yes | no (a person decides) |
| `landing-page` | `purple-gradient`, `slop-copy`, `fake-urgency`, `gradient-text` | yes | no (a person decides) |
| `local-path-leak` | `local-path-leak` | yes | no (a person decides) |
| `hedging-comment` | `hedging-comment` | yes | no (a person decides) |
| `backup-file` | `backup-file` | yes | untracks the file |
| `ai-report-doc` | `ai-report-doc` | yes | no (a person decides) |
| `builder-readme` | `builder-readme` | yes | no (a person decides) |
| `stand-in-comment` | `stand-in-comment` | yes | no (a person decides) |
| `fake-latency` | `fake-latency` | yes | no (a person decides) |
| `change-label-comment` | `change-label-comment` | yes | no (a person decides) |
| `emdash-comment` | `emdash-comment` | yes | no (a person decides) |
| `done-heading` | `done-heading` | yes | no (a person decides) |
| `emdash-prose` | `emdash-prose` | yes | no (a person decides) |
| `bold-label-list` | `bold-label-list` | yes | no (a person decides) |
| `title-case-heading` | `title-case-heading` | yes | no (a person decides) |
| `section-label-comment` | `section-label-comment` | yes | no (a person decides) |
| `mcp-unpinned-server` | `mcp-unpinned-server` | yes | no (a person decides) |
| `mcp-unfrozen-launcher` | `mcp-unfrozen-launcher` | yes | no (a person decides) |
| `mcp-shell-wrapper` | `mcp-shell-wrapper` | yes | no (a person decides) |
| `mcp-auto-approve` | `mcp-auto-approve` | yes | no (a person decides) |
| `agent-permission-bypass` | `agent-permission-bypass` | yes | no (a person decides) |
| `hidden-instruction-char` | `hidden-instruction-char` | yes | no (a person decides) |
| `agents-md-unread` | `agents-md-unread` | yes | no (a person decides) |
| `agent-remote-exec` | `agent-remote-exec` | yes | no (a person decides) |
| `agent-backdoor` | `agent-backdoor` | yes | no (a person decides) |
| `mojibake-text` | `mojibake-text` | yes | no (a person decides) |
| `tailwind-hero` | `purple-gradient`, `gradient-text`, `left-accent-card`, `glow-shadow`, `transition-all`, `hover-scale`, `decorative-pulse` | yes | no (a person decides) |
| `react-copy` | `purple-gradient`, `emoji-icon`, `slop-copy`, `invented-metric`, `unverified-claim`, `filler-copy` | yes | no (a person decides) |
| `swallowed-promise` | `swallowed-promise` | yes | no (a person decides) |

45 of 45 samples pass.

`secret-in-code` and `mcp-inline-secret` aren't in the set because a key-shaped string in a public repo trips every secret scanner. Its tests
build fake keys at run time instead.

## It doesn't cry wolf

`bench/corpus.mjs` runs tellsweep over 21 releases tagged before 2022, before AI coding tools were common, so every
finding there was earned by human code. They cover Python, JavaScript, Go, Rust, PHP, Ruby, C#, Kotlin, Java,
Swift, Scala, Elixir, Lua, Dart and C.

| Project | Release | Files read | Tell findings | Site findings |
|---|---|---|---|---|
| Django | 3.2 | 3,775 | 4 | 380 |
| Flask | 2.0.1 | 216 | 0 | 2 |
| Requests | 2.26.0 | 73 | 1 | 13 |
| Express | 4.17.1 | 187 | 0 | 17 |
| Vue | 2.6.14 | 536 | 1 | 144 |
| Commander.js | 8.0.0 | 149 | 0 | 0 |
| Cobra | 1.2.1 | 75 | 0 | 0 |
| ripgrep | 13.0.0 | 128 | 0 | 0 |
| Laravel | 8.40.0 | 1,694 | 0 | 4 |
| Rails | 6.1.4 | 3,281 | 10 | 81 |
| Sinatra | 2.1.0 | 188 | 1 | 0 |
| Newtonsoft.Json | 13.0.1 | 960 | 0 | 0 |
| OkHttp | 4.9.1 | 465 | 7 | 5 |
| Gson | 2.8.9 | 247 | 0 | 0 |
| Alamofire | 5.4.4 | 427 | 55 | 13,770 |
| scopt | 4.0.1 | 50 | 0 | 0 |
| Phoenix | 1.5.9 | 301 | 2 | 9 |
| LuaRocks | 3.7.0 | 170 | 0 | 0 |
| Dart http | 0.13.3 | 53 | 0 | 0 |
| jq | 1.6 | 72 | 0 | 0 |
| Bootstrap | 4.6.0 | 270 | 13 | 567 |

Across 13,985 files, the 43 tell rules report 94 findings (tellsweep 0.26.0, December 2026). None is P0. 61 are real problems a person made: 58 real
home-folder paths (`local-path-leak`, 50 of them in Alamofire's generated docset), two undeclared Python imports and
one undeclared JavaScript import. 33 are false alarms, all but two at P2: AI-favored words like "seamlessly" in the
Rails guides, Bootstrap's hand-drawn `Constants` banners, an emoji checkbox list in OkHttp's docs. The two P1 false
alarms are `chat-signoff` on a friendly sentence in Sinatra and in a Phoenix guide. [docs/precision.md](precision.md)
has the count for every rule, what each finding was, and the false alarms we fixed and the ones we kept.

The site rules report 14,992 findings, 13,770 of them in Alamofire's generated API docs and most of the rest in
Django's admin. They check HTML and CSS quality (missing labels, straight quotes, no meta description)
as well as the stock AI look. Most of those findings are real problems in hand-written or generated pages. The look
rules are signals, not proof that a page was generated: human designers use tracked caps and `transition: all` too.

The CI job fails if a tell rule fires more often on this corpus than `bench/corpus-results.json` records. Run it
yourself with `node bench/corpus.mjs --check`. The first run makes shallow clones of about 270 MB. The corpus is
still dated and leans toward big, well-kept projects, so treat a low count as evidence rather than proof.
Pull requests that add releases to `bench/corpus.json` are welcome.

Then the other direction: does a tell show up in AI-built code at all? `bench/ai-sample.mjs` runs every rule over
200 public repos with an AI-builder marker committed (a root `CLAUDE.md` or `AGENTS.md`, `.cursorrules`, Lovable,
Bolt and the like), pinned to a commit each. 167 of the 200 trip at least one tell rule (tellsweep 0.26.0, the same as at 0.21.0); 9 of the 21 human releases
do. [docs/ai-sample.md](ai-sample.md) has the rate for every rule on both sides, with the site rules split into
look and copy signals (`decorative-pulse`, `glow-shadow`, `left-accent-card`: common on AI-built sites, absent from
the human ones) and accessibility and search checks (common on both, as they should be). It also names the look
rules that don't separate the two at all.

The rule-by-rule history goes back further. The eight rules from `backup-file` to `builder-readme` in [what-it-catches.md](what-it-catches.md) were mined from 139 public repos tied to an AI
builder (a committed `.cursorrules`, `.windsurfrules` or root `CLAUDE.md`, a Lovable or Bolt project, or commits
co-authored by Claude). Each fires in 6 to 41 of those repos (4% to 29%), and none fires anywhere in the 8 releases above or
in five more from before 2022 (create-react-app 4.0.3, Excalidraw 0.10.0, FastAPI 0.65.0, Gin 1.7.0, Next.js
10.0.0). Patterns that human code also uses were dropped: "for now" comments, `CRITICAL:` labels, `Step 1:` comments,
arrows in comments, `[Tag]` log prefixes, "production-ready" in a README.

The prose patterns from Humanizer went through the same test on a second sample: 200 repos with a committed
`IMPLEMENTATION_SUMMARY.md`, `SESSION_SUMMARY.md`, root `CLAUDE.md`, `.cursorrules` or `.windsurfrules`, or
`lovable-tagger`, against the same 13 human releases. That sample leans toward repos with a lot of generated docs. `bold-label-list` fires in 85 of the 200 (the most any human file had was
19 such bullets, in Vue's CONTRIBUTING), `title-case-heading` in 17, and the wider `emdash-prose`, `chat-signoff`
and `prose-ai-phrases` add 3, 2 and 1 repos. None fires in the human releases. Later, `section-label-comment` (from
anti-slop) fired in 45 of the 200, and the stop-slop and SlopMonster phrases took `prose-ai-phrases` from 39 to 43,
again with nothing in the human releases. Curly quotes, spaced `--` and "at its
core" were dropped: human docs use them too.

The agent-settings rules were checked a third way, in December 2026. GitHub code search finds about 1,300 committed
`.claude/settings.json` files containing `bypassPermissions` and about 500 `.codex/config.toml` files with
`danger-full-access`; of 40 of the former read by hand, 34 set it as the default mode for everyone who opens the
repo and 16 also allow every shell command. Claude Code has since stopped honoring the mode there (2.1.257,
September 2026), and in a subagent's front matter (2.1.267), so those two are P2. The rest stays P1: run against a
stub API that asks for one shell command, five versions from 2.1.252 to 2.1.356 all ran it unasked with `"allow":
["Bash"]` in a trusted folder, and 2.1.252, 2.1.267 and 2.1.356 did with `allowed-tools: Bash` in a skill, in a
folder nobody had trusted. Auto mode drops a blanket Bash rule; Manual mode and `claude -p` don't. A fresh sample of
194 AI-built repos (a committed `CLAUDE.md`, `.cursorrules`, `.windsurfrules` or `AGENTS.md`, or `lovable-tagger`)
had 20 shared Claude settings files, one of them allowing all of Bash. `hidden-instruction-char` found nothing in
the 3,476 agent instruction files of those 194 repos, which is the point: it's a guard against an injection trick,
and a hit deserves a close read. The new `per the task` and `per the plan` forms of `prompt-echo-comment` fire in 3
of the 194. None of the three fires in the 13 human releases.

The VS Code, Cursor and MCP auto-approve checks came from code-search samples later that month. Of 118 committed
`.vscode/settings.json` files that mention auto-approve, 72 turn it on for every tool (the line the prompt injection
in CVE-2025-53773 wrote). 30 of 180 repositories with a `.cursor/cli.json` allow `Shell(*)` or `Shell(**)`. For
`mcp-auto-approve`, 40 of 176 repositories with a `.roo/mcp.json` pre-approve a tool that runs commands, SQL or
writes (`execute_sql` and `apply_migration` lead), as do 10 of 180 with an `autoApprove` list, and 122 of 199
`.gemini/settings.json` files that mention `trust` set it to true. A check for MCP servers reached over plain
`http://` was dropped: every one of 232 sampled remote URLs that used it pointed at localhost or a LAN address.

## Checked and left out

Ideas that were tested against real repositories and didn't make the bar (they must catch real AI repos and stay
silent on human code), so they aren't rules. New evidence is welcome in an issue.

| Idea | Why it isn't a rule |
|---|---|
| A remote MCP server over plain `http://` | Of 232 remote MCP URLs sampled in December 2026, every `http://` one was localhost or a LAN address, which is normal for a local server |
| A separate rule for keys in agent settings | `secret-in-code` already reads `.claude/settings.json`, `.codex/config.toml`, `.cursor/` and other agent files and reports a live-looking key there as P0 |
| `package.json` scripts that start an agent with prompts off (`claude --dangerously-skip-permissions`) | 125 repositories do it, but someone has to run the script on purpose, and many run the agent inside a container, which is the setup Anthropic recommends for that flag. `agent-permission-bypass` covers the settings files that apply silently |
| Windsurf and Cline permission settings | Both keep auto-run and auto-approve in the user's own settings or the extension's storage, not in the repository: 1 of 100 sampled workspace settings files touched Windsurf's. Their MCP `alwaysAllow` lists are covered by `mcp-auto-approve` |
| `.continue/.env` | Code search found only templates (`.env.example`). A real one with a key in it is caught by `committed-env-file` and `secret-in-code` |
| `.opencode/package.json` and its lock file | OpenCode uses it to declare plugin dependencies, and projects that ship OpenCode plugins commit it on purpose (about 660 repositories). `node_modules` is never read |
| Jupyter AI's `.chat` files as tool state | Other tools use the `.chat` extension too. `secret-in-code` still reads them for keys |
| Harper's style and wordiness checks (hedging, boring words, redundant phrases) | Every phrase and style linter in [Harper](https://github.com/Automattic/harper) (commit 362b99c, Apache-2.0) was read in December 2026; none is aimed at generated prose. The closest were tested on the 21 human releases and the 200-repo AI sample: `I would argue that`, `, so to speak`, `more optimal`, `sufficient enough` and `very unique` appear in no AI repo, `to a certain degree` in 1, and `and also`, `all of the` and `interesting` are used more often in the human releases (13, 11 and 10 of 21) than in the AI repos (29, 36 and 35 of 200). Harper is a grammar checker; run it beside tellsweep instead |
