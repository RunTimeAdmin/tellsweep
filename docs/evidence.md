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
| `mcp-broad-filesystem` | `mcp-broad-filesystem` | yes | no (a person decides) |
| `agent-permission-bypass` | `agent-permission-bypass` | yes | no (a person decides) |
| `hidden-instruction-char` | `hidden-instruction-char` | yes | no (a person decides) |
| `agents-md-unread` | `agents-md-unread` | yes | no (a person decides) |
| `agent-remote-exec` | `agent-remote-exec` | yes | no (a person decides) |
| `agent-backdoor` | `agent-backdoor` | yes | no (a person decides) |
| `mojibake-text` | `mojibake-text` | yes | no (a person decides) |
| `tailwind-hero` | `purple-gradient`, `gradient-text`, `left-accent-card`, `glow-shadow`, `transition-all`, `hover-scale`, `decorative-pulse` | yes | no (a person decides) |
| `react-copy` | `purple-gradient`, `emoji-icon`, `slop-copy`, `invented-metric`, `unverified-claim`, `filler-copy` | yes | no (a person decides) |
| `swallowed-promise` | `swallowed-promise` | yes | no (a person decides) |

46 of 46 samples pass.

`secret-in-code` and `mcp-inline-secret` aren't in the set because a key-shaped string in a public repo trips every secret scanner. Its tests
build fake keys at run time instead.

## It doesn't cry wolf

`bench/corpus.mjs` runs tellsweep over 21 releases tagged before 2022, before AI coding tools were common, so every
finding there was earned by human code. They cover Python, JavaScript, Go, Rust, PHP, Ruby, C#, Kotlin, Java,
Swift, Scala, Elixir, Lua, Dart and C.

| Project | Release | Files read | Tell findings | Site findings |
|---|---|---|---|---|
| Django | 3.2 | 3,708 | 4 | 221 |
| Flask | 2.0.1 | 216 | 0 | 2 |
| Requests | 2.26.0 | 73 | 1 | 13 |
| Express | 4.17.1 | 210 | 0 | 17 |
| Vue | 2.6.14 | 536 | 1 | 131 |
| Commander.js | 8.0.0 | 149 | 0 | 0 |
| Cobra | 1.2.1 | 75 | 0 | 0 |
| ripgrep | 13.0.0 | 128 | 0 | 0 |
| Laravel | 8.40.0 | 1,684 | 0 | 4 |
| Rails | 6.1.4 | 3,767 | 10 | 30 |
| Sinatra | 2.1.0 | 218 | 1 | 0 |
| Newtonsoft.Json | 13.0.1 | 960 | 0 | 0 |
| OkHttp | 4.9.1 | 465 | 7 | 5 |
| Gson | 2.8.9 | 247 | 0 | 0 |
| Alamofire | 5.4.4 | 427 | 55 | 13,770 |
| scopt | 4.0.1 | 50 | 0 | 0 |
| Phoenix | 1.5.9 | 302 | 2 | 7 |
| LuaRocks | 3.7.0 | 170 | 0 | 0 |
| Dart http | 0.13.3 | 53 | 0 | 0 |
| jq | 1.6 | 79 | 0 | 0 |
| Bootstrap | 4.6.0 | 383 | 13 | 443 |

Across 13,900 files, the 48 tell rules report 94 findings (tellsweep 0.40.0, December 2026). None is P0. 61 are real problems a person made: 58 real
home-folder paths (`local-path-leak`, 50 of them in Alamofire's generated docset), two undeclared Python imports and
one undeclared JavaScript import. 33 are false alarms, all but two at P2: AI-favored words like "seamlessly" in the
Rails guides, Bootstrap's hand-drawn `Constants` banners, an emoji checkbox list in OkHttp's docs. The two P1 false
alarms are `chat-signoff` on a friendly sentence in Sinatra and in a Phoenix guide. [docs/precision.md](precision.md)
has the count for every rule, what each finding was, and the false alarms we fixed and the ones we kept.

The site rules report the only two P0s in a default run: `filler-copy` on "data placeholder text" in the sample table of
Bootstrap's dashboard example. It is placeholder text, in a page meant to hold it. To list the P0s in one project, run
`node tellsweep.mjs bench/.cache/bootstrap` after the benchmark has cloned it.

The site rules report 14,643 findings, 13,770 of them in Alamofire's generated API docs and most of the rest in
Django's admin. They check HTML and CSS quality (missing labels, straight quotes, no meta description)
as well as the stock AI look. Most of those findings are real problems in hand-written or generated pages. The look
rules are signals, not proof that a page was generated: human designers use tracked caps and `transition: all` too.

The CI job fails if a tell rule fires more often on this corpus than `bench/corpus-results.json` records. Run it
yourself with `node bench/corpus.mjs --check`. The first run makes shallow clones of about 270 MB. The corpus is
still dated and leans toward big, well-kept projects, so treat a low count as evidence rather than proof.
Pull requests that add releases to `bench/corpus.json` are welcome.

Then the other direction: does a tell show up in AI-built code at all? `bench/ai-sample.mjs` runs every rule over
200 public repos with an AI-builder marker committed (a root `CLAUDE.md` or `AGENTS.md`, `.cursorrules`, Lovable,
Bolt and the like), pinned to a commit each. One has gone offline. 167 of the other 199 trip at least one tell rule (tellsweep 0.40.0);
9 of the 21 human releases do. Of 50 findings drawn at random and read by Claude, an AI model, 41 were right on 0.40.0. On 0.42.0 and 200 repos it had not seen, 91 of 100 were ([docs/accuracy.md](accuracy.md)).
[docs/ai-sample.md](ai-sample.md) has the rate for every rule on both sides, with the site rules split into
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

The wider `mcp-inline-secret` and the new `mcp-broad-filesystem` were measured in January 2027 on 2,351 MCP configs from
a code search of public repositories. The search asked for filesystem servers, URLs and headers, so these counts are not
rates for MCP configs in general. Written on one half and checked on the other, `mcp-inline-secret` went from 102
findings to 154, and `mcp-broad-filesystem` reported 72. Every new hit in both halves was read, with its value masked. Two were wrong, a
Vercel team and project id in an address, and ids like that are now skipped. Some hits are test configs in other
security tools. `test/mcp-parity.test.mjs` also runs the 49 cases
[mcpshield-action](https://github.com/RunTimeAdmin/mcpshield-action) keeps for its own scorer: the test lists
what tellsweep reports for each, and why it leaves the rest alone.
