# tellsweep

[![npm](https://img.shields.io/npm/v/tellsweep)](https://www.npmjs.com/package/tellsweep)
[![test](https://github.com/RunTimeAdmin/tellsweep/actions/workflows/test.yml/badge.svg)](https://github.com/RunTimeAdmin/tellsweep/actions/workflows/test.yml)
[![license: MIT](https://img.shields.io/npm/l/tellsweep)](LICENSE)
[![node](https://img.shields.io/node/v/tellsweep)](package.json)
[![dependencies: 0](https://img.shields.io/badge/dependencies-0-brightgreen)](package.json)

A linter for the stuff AI leaves in your repo. Formerly deslop.

**In short:** run `npx tellsweep` in your project. P0 findings (a pasted chatbot reply, code a model left out, a
live key) should be fixed before you ship; P1 and P2 are worth a look. `npx tellsweep --fix` removes the pure
debris and never touches your copy or design. To keep it out for good, add the [GitHub Action](#in-github-actions)
or the [pre-commit hook](#before-each-commit).

![tellsweep finding 15 AI tells in a sample project, then --fix removing the debris and leaving 8 for a person](https://raw.githubusercontent.com/RunTimeAdmin/tellsweep/main/docs/demo.gif)

It finds the tells that something was made with AI, and the debris AI tools leave behind: pasted chatbot replies,
ChatGPT citation markers, code a model left out, personal tool files committed by mistake, stock phrases in docs,
agent and MCP settings that switch off permission prompts for everyone, and the look and wording of generated
sites. Site checks read the HTML and CSS. Many are adapted from other
open-source linters and checklists, each named under [Credit](#credit). No dependencies, Node 18 or later.

It's built to drop into a team's workflow: a pre-commit hook, a GitHub Action with pull request annotations,
SARIF for code scanning, a baseline or changed-lines mode for old repositories, and one `.tellsweeprc.json` that
local runs, the hook and CI all share. It is not an AI detector (no probability scores, only findings you can
check) and not a security scanner; see [Pair it with](#pair-it-with).

Each new tell is one small rule file, and you can propose one without writing code. See
[CONTRIBUTING.md](CONTRIBUTING.md).

## Run it

```
npx tellsweep                                 # no install; checks the folder you're in
npx tellsweep init                            # set up a config file and a GitHub Actions workflow in one step
npx tellsweep --preset agent                  # only AI leftovers, agent and MCP settings (or --preset site)
npx tellsweep docs README.md                   # or name folders and files
npm install -g tellsweep                      # or keep it around
node tellsweep.mjs <folder or file>...        # from a clone
```

| Option | What it does |
|---|---|
| `--fix` | Removes debris: chat preambles and sign-off lines, ChatGPT citation markers, comments written to the chat, box-drawing banners (the section name stays). Committed AI-tool, backup (`.bak`, `.orig`) and `.env` files are untracked and added to `.gitignore`, never deleted. Copy and design are never touched |
| `--dry-run` | With `--fix`: say what would change, change nothing |
| `--fail-on P0\|P1\|P2\|none` | Exit 1 on a finding at this level or worse. Default `P0` |
| `--preset agent\|site` | Run one part of tellsweep. `agent`: pasted chat, AI tool and backup files, keys, MCP and agent settings, code leftovers. `site`: the HTML and CSS checks. Default: everything |
| `--format text\|json\|github\|sarif\|junit` | `github` prints annotations that show on a pull request's lines. `sarif` is for GitHub code scanning and other dashboards. `junit` is the test-report XML that GitLab, Jenkins, Azure Pipelines and CircleCI show: a finding at the `--fail-on` level is a failed test, one below it passes with its text attached. `--json` is short for `--format json` |
| `--changed <ref>` | Report only lines changed since a branch, tag or commit (from where it forked off), plus uncommitted work and new files. The way to adopt tellsweep on an old repository without a wall of findings |
| `--write-baseline <file>` | Record today's findings in a baseline file, all but P0. Commit it |
| `--baseline <file>` | Leave out findings the baseline already has, so CI fails only on new ones. Findings match by rule, file and text, not line number, so moving code around doesn't make them new. P0 findings always show. Run with the same path you wrote the baseline with |
| `--output <file>` | Write the report to a file instead of the screen, in whichever `--format` you chose. Saves fighting with shell redirection on Windows |
| `--max-warnings <n>` | Also exit 1 when more than `n` findings sit below the `--fail-on` level (with `--fail-on none`, every finding counts). Set it to today's count and lower it as you clean up, so the number can only go down |
| `--config <file>` / `--no-config` | Read settings from another file than `./.tellsweeprc.json`, or from none. See [Sharing settings](#sharing-settings-with-your-team) |
| `--quiet` (`-q`) | Only the findings: no headers, counts or "What they mean" |
| `--stats` | How long each rule took, how many files it read and how many findings it made, slowest first. In JSON each target gets a `stats` object; with `github`, `sarif` or `junit` the table goes to stderr |
| `--stdin --stdin-filename <path>` | Check text piped in instead of files on disk, for editors and other tools. The path (it needn't exist) decides which rules read it and which `.tellsweeprc.json` overrides apply: `cat draft.md \| tellsweep --stdin --stdin-filename docs/draft.md` |
| `--list-rules` | Every rule with its severity, category and what it catches. `--category mcp` (or `chat`, `tool-files`, `secrets`, `agent`, `code`, `prose`, `site`, `waivers`) lists one kind. `--format json` adds whether `--fix` handles it, the release that added it and a docs link |
| `--explain <rule>` | What one rule catches, how to fix it, what `--fix` does with it, and its entry in [docs/rules.md](docs/rules.md) |
| `--staged` | Report only what the next commit adds: staged lines, read from git's index. For a pre-commit hook; see [Before each commit](#before-each-commit) |
| `--require-reason` | For strict CI: a `tellsweep-ok` waiver keeps a finding only when it says why, in three words or more. One that doesn't keeps nothing and is reported as `waiver-no-reason` (P1). See [Keeping something on purpose](#keeping-something-on-purpose) |

Exit code 1 when a finding reaches the `--fail-on` level (or there are more than `--max-warnings`), 2 when it
couldn't check (a usage mistake, a path that doesn't exist, a bad config file, or a folder it has no permission to
read), 0 otherwise, so it can gate a deploy or a CI step.
`--version` prints the version. Files saved on Windows (CRLF line ends, a byte-order mark) read the same as any
other, and `--fix` keeps them that way. Run the tests with `node --test`.

### In GitHub Actions

```yaml
- uses: actions/checkout@v4
  with:
    fetch-depth: 0      # changed-only compares the pull request with its base branch
- uses: RunTimeAdmin/tellsweep@v0.10.0
  with:
    path: .
    fail-on: P0         # P1 or P2 to be stricter, none to only annotate
    changed-only: true  # on pull requests, only the lines they change
    # baseline: .tellsweep-baseline.json   # or: fail only on findings that aren't in this file
    # max-warnings: 20                      # also fail past this many findings below fail-on
    # config: packages/web/.tellsweeprc.json # a config other than the one at the repository root
    # preset: agent                          # only AI leftovers, agent and MCP settings; or site
```

The Action runs on the runner's own Node (18 or later; GitHub's hosted runners have it). On a self-hosted runner
without Node, add `actions/setup-node` first.

Leave `fail-on` out to use the `failOn` in your `.tellsweeprc.json` (or P0 if there is none). In a monorepo, run
the step once per package, with that package's folder as `path` and its own file as `config`; paths in a config
file are read from the folder it sits in.

`changed-only` and `baseline` are two ways to adopt tellsweep on an old repository. `changed-only` looks at the
lines a pull request touches. A baseline looks at the whole repo but forgives what was there when you wrote it,
which also covers whole-file findings such as committed tool files.

For GitHub code scanning, write SARIF and upload it. The upload step needs `security-events: write` in the job's
`permissions`:

```yaml
- run: npx tellsweep . --format sarif --fail-on none > tellsweep.sarif   # SARIF needs 0.5.0 or later
- uses: github/codeql-action/upload-sarif@v3
  with:
    sarif_file: tellsweep.sarif
```

Findings show as annotations on the pull request. A full workflow is in
[examples/tellsweep.yml](examples/tellsweep.yml).

On GitLab, or any CI that reads JUnit test reports:

```yaml
tellsweep:
  image: node:22
  script:
    - npx tellsweep . --format junit --output tellsweep.xml
  artifacts:
    when: always
    reports:
      junit: tellsweep.xml
```

### Sharing settings with your team

Put a `.tellsweeprc.json` at the repository root and local runs, the pre-commit hook and CI all use the same
settings. Run from a subfolder, tellsweep looks there first, then in each folder above it, up to the top of the git
checkout. A flag on the command line wins over the file.

```json
{
  "$schema": "https://raw.githubusercontent.com/RunTimeAdmin/tellsweep/main/.tellsweeprc.schema.json",
  "failOn": "P1",
  "maxWarnings": 20,
  "baseline": ".tellsweep-baseline.json",
  "requireReason": true,
  "ignore": ["fixtures/", "**/*.snap"],
  "rules": { "emdash-prose": "off", "title-case-heading": "P1" },
  "overrides": [{ "files": ["docs/**"], "rules": { "bold-label-list": "off" } }]
}
```

| Setting | What it does |
|---|---|
| `failOn`, `format`, `maxWarnings`, `baseline`, `requireReason`, `preset` | The same as the flags of those names. With a `preset`, a rule outside it still runs if `rules` or `overrides` gives it a level |
| `ignore` | Paths to skip, written the way `.tellsweepignore` lines are |
| `rules` | A rule's level everywhere: `P0`, `P1`, `P2`, or `"off"`. A rule that's off is also left alone by `--fix` |
| `overrides` | Levels for some paths only. A later override wins over an earlier one, and both win over `rules` |

Paths are relative to the folder the file is in. A misspelt setting or rule name stops the run with a message,
so a typo can't quietly turn a check off. The `$schema` line is optional; with it, VS Code and other editors complete setting
and rule names as you type and underline mistakes. `--config <file>` reads another file; `--no-config` ignores it. The
Action reads it too, since it runs from the repository root.

### Your own rules

House rules don't need a fork. Put each one in its own `.mjs` file, written the way the built-in rules in `src/rules/`
are (CONTRIBUTING.md walks through one), and name the folder:

```sh
npx tellsweep . --rules tools/tellsweep-rules
```

```js
// tools/tellsweep-rules/fixme-no-ticket.mjs
export default {
  id: 'fixme-no-ticket',
  severity: 'P1',
  what: 'A FIXME with no ticket number.',
  fix: 'Add the ticket: FIXME(ABC-123).',
  files: /\.(?:js|ts)$/,
  check: (file) => [...file.text.matchAll(/FIXME(?!\()/g)].map((m) => ({ at: m.index, snippet: 'FIXME' })),
};
```

Your rules show in `--list-rules --category local`, honor waivers and `.tellsweeprc.json` levels, and appear in
every report format. A rule file is code and runs with tellsweep's permissions, the way your tests do, so tellsweep
loads one only when the command line (or the Action's `rules` input) names its folder. A config file can't, and
neither can a repository you scan.

### Before each commit

`--staged` checks only what the next commit adds: the lines you staged with `git add`, read from git's index
rather than the working copy. With [pre-commit](https://pre-commit.com), add this to `.pre-commit-config.yaml`:

```yaml
- repo: https://github.com/RunTimeAdmin/tellsweep
  rev: v0.10.0           # --staged needs 0.7.0 or later
  hooks:
    - id: tellsweep
      # args: [--fail-on, P1]   # stricter than the default P0
```

Without pre-commit, put this in `.git/hooks/pre-commit` and make it executable (`chmod +x`):

```sh
#!/bin/sh
exec npx --yes tellsweep . --staged
```

### What it reads

It reads every `.html`, `.htm` and `.css` file under the folder (skipping dot folders, `node_modules` and
`*.min.css`), including `<style>` blocks and `style=""` attributes. CSS custom properties are resolved, so
`letter-spacing: var(--track)` is judged by what `--track` holds. Copy that a script writes into the page is not
checked, and neither is CSS that a build generates from classes at run time.

Point it at the source folder, not a build output next to it, or each finding shows up twice.

It also reads Markdown and text files (the prose, not code blocks) and the comments in code files (JavaScript,
TypeScript, Python, Go, Rust, Java, C, Ruby, shell and more). In a git checkout it skips whatever `.gitignore`
leaves out, plus minified scripts and anything over 1 MB. Dot folders are read only by the rules that need them
(tool files, MCP server configs, agent settings such as `.claude/settings.json`, `.codex/config.toml`,
`.vscode/settings.json` and `.cursor/cli.json`, keys and placeholders in `.env` or CI config). Symlinks are never followed. To skip paths such as test fixtures that are full
of tells on purpose, list them in a `.tellsweepignore` at the folder's root, one per line (`fixtures/`,
`**/*.snap`), or under `ignore` in [`.tellsweeprc.json`](#sharing-settings-with-your-team).

### Pair it with

tellsweep reads files as they are now and sends nothing anywhere. It doesn't do these, so pair it with a tool that
does: secrets in git history (Gitleaks, TruffleHog), vulnerable dependencies (OSV-Scanner, `npm audit`), code
security (Semgrep, CodeQL), testing a running app the way an attacker would (Strix), live security headers and TLS (MDN Observatory, SSL Labs), rendered-page checks
(Lighthouse, axe), unused files and dependencies (Knip), copy-pasted code (jscpd), a full audit of agent hooks,
skills and MCP tool descriptions (agent-config-audit, Snyk Agent Scan), and AI trailers or bot authors in commit
history (AI Commit Check to report them, Git Repo Cleaner to rewrite them).

## How well it works

Two checks, both in `bench/`, both run in CI.

### It catches what it should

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
| `mcp-shell-wrapper` | `mcp-shell-wrapper` | yes | no (a person decides) |
| `mcp-auto-approve` | `mcp-auto-approve` | yes | no (a person decides) |
| `agent-permission-bypass` | `agent-permission-bypass` | yes | no (a person decides) |
| `hidden-instruction-char` | `hidden-instruction-char` | yes | no (a person decides) |

36 of 36 samples pass.

`secret-in-code` and `mcp-inline-secret` aren't in the set because a key-shaped string in a public repo trips every secret scanner. Its tests
build fake keys at run time instead.

### It doesn't cry wolf

`bench/corpus.mjs` runs tellsweep over 21 releases tagged before 2022, before AI coding tools were common, so every
finding there was earned by human code. They cover Python, JavaScript, Go, Rust, PHP, Ruby, C#, Kotlin, Java,
Swift, Scala, Elixir, Lua, Dart and C.

| Project | Release | Files read | Tell findings | Site findings |
|---|---|---|---|---|
| Django | 3.2 | 3,774 | 4 | 382 |
| Flask | 2.0.1 | 213 | 0 | 4 |
| Requests | 2.26.0 | 71 | 1 | 15 |
| Express | 4.17.1 | 186 | 0 | 19 |
| Vue | 2.6.14 | 535 | 1 | 146 |
| Commander.js | 8.0.0 | 148 | 0 | 0 |
| Cobra | 1.2.1 | 73 | 0 | 0 |
| ripgrep | 13.0.0 | 123 | 0 | 0 |
| Laravel | 8.40.0 | 1,693 | 0 | 4 |
| Rails | 6.1.4 | 3,271 | 13 | 83 |
| Sinatra | 2.1.0 | 182 | 1 | 0 |
| Newtonsoft.Json | 13.0.1 | 959 | 0 | 0 |
| OkHttp | 4.9.1 | 464 | 9 | 5 |
| Gson | 2.8.9 | 245 | 0 | 0 |
| Alamofire | 5.4.4 | 424 | 55 | 13,772 |
| scopt | 4.0.1 | 49 | 0 | 0 |
| Phoenix | 1.5.9 | 299 | 2 | 9 |
| LuaRocks | 3.7.0 | 168 | 0 | 0 |
| Dart http | 0.13.3 | 52 | 0 | 0 |
| jq | 1.6 | 65 | 0 | 0 |
| Bootstrap | 4.6.0 | 269 | 11 | 569 |

Across 13,263 files, the 37 tell rules report 97 findings. None is P0. 61 are real problems a person made: 58 real
home-folder paths (`local-path-leak`, 50 of them in Alamofire's generated docset), two undeclared Python imports and
one undeclared JavaScript import. 36 are false alarms, all but two at P2: AI-favored words like "seamlessly" in the
Rails guides, Bootstrap's hand-drawn `Constants` banners, an emoji checkbox list in OkHttp's docs. The two P1 false
alarms are `chat-signoff` on a friendly sentence in Sinatra and in a Phoenix guide. [docs/precision.md](docs/precision.md)
has the count for every rule, what each finding was, and the false alarms we fixed and the ones we kept.

The site rules report 15,008 findings, 13,772 of them in Alamofire's generated API docs and most of the rest in
Django's admin. They check HTML and CSS quality (missing labels, straight quotes, no meta description)
as well as the stock AI look. Most of those findings are real problems in hand-written or generated pages. The look
rules are signals, not proof that a page was generated: human designers use tracked caps and `transition: all` too.

The CI job fails if a tell rule fires more often on this corpus than `bench/corpus-results.json` records. Run it
yourself with `node bench/corpus.mjs --check`. The first run makes shallow clones of about 270 MB. The corpus is
still dated and leans toward big, well-kept projects, so treat a low count as evidence rather than proof.
Pull requests that add releases to `bench/corpus.json` are welcome.

Then the other direction: does a tell show up in AI-built code at all? `bench/ai-sample.mjs` runs every rule over
200 public repos with an AI-builder marker committed (a root `CLAUDE.md` or `AGENTS.md`, `.cursorrules`, Lovable,
Bolt and the like), pinned to a commit each. 166 of the 200 trip at least one tell rule; 9 of the 21 human releases
do. [docs/ai-sample.md](docs/ai-sample.md) has the rate for every rule on both sides, with the site rules split into
look and copy signals (`decorative-pulse`, `glow-shadow`, `left-accent-card`: common on AI-built sites, absent from
the human ones) and accessibility and search checks (common on both, as they should be). It also names the look
rules that don't separate the two at all.

The rule-by-rule history goes back further. The eight rules from `backup-file` to `builder-readme` in the table below were mined from 139 public repos tied to an AI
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
repo and 16 also allow every shell command. A fresh sample of 194 AI-built repos (a committed `CLAUDE.md`,
`.cursorrules`, `.windsurfrules` or `AGENTS.md`, or `lovable-tagger`) had 20 shared Claude settings files, one of them
allowing all of Bash. `hidden-instruction-char` found nothing in the 3,476 agent instruction files of those 194 repos,
which is the point: it's a guard against an injection trick, and a hit deserves a close read. The new `per the task`
and `per the plan` forms of `prompt-echo-comment` fire in 3 of the 194. None of the three fires in the 13 human
releases.

The VS Code, Cursor and MCP auto-approve checks came from code-search samples later that month. Of 118 committed
`.vscode/settings.json` files that mention auto-approve, 72 turn it on for every tool (the line the prompt injection
in CVE-2025-53773 wrote). 30 of 180 repositories with a `.cursor/cli.json` allow `Shell(*)` or `Shell(**)`. For
`mcp-auto-approve`, 40 of 176 repositories with a `.roo/mcp.json` pre-approve a tool that runs commands, SQL or
writes (`execute_sql` and `apply_migration` lead), as do 10 of 180 with an `autoApprove` list, and 122 of 199
`.gemini/settings.json` files that mention `trust` set it to true. A check for MCP servers reached over plain
`http://` was dropped: every one of 232 sampled remote URLs that used it pointed at localhost or a LAN address.

### Checked and left out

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

## Rules

[docs/rules.md](docs/rules.md) lists every rule by category, with the release that added it and what `--fix`
does with it. The tables below are the quick view.

### Prose, code and tool leftovers

| Severity | Rule | Catches |
|---|---|---|
| P0 | `chat-preamble` | `Certainly! Here is...`, `Sure! Here's...`, or `Here's the updated README:` in a file's first three lines |
| P0 | `ai-self-reference` | `As an AI language model`, `my knowledge cutoff`, `as of my last update`, `not extensively documented in readily available sources` |
| P0 | `chatgpt-citation` | ChatGPT citation markers: `【4†source】`, `:contentReference[oaicite:0]`, `citeturn0search3`, `utm_source=chatgpt.com` |
| P0 | `elided-code` | A comment standing in for missing code: `// ... existing code ...`, `# rest of the function remains the same`, `// other methods remain the same`, `// implementation omitted for brevity` |
| P0 | `secret-in-code` | A key that looks live: Anthropic, OpenAI, AWS, GitHub, Stripe, Slack or Hugging Face tokens, or a private key, in code, config or a chat transcript (Aider history, SpecStory, `.chat`). Masked in the report |
| P1 | `committed-env-file` | A `.env` file git doesn't ignore with a secret in it (`STRIPE_SECRET_KEY=...`, masked), or any `.env.local`. Templates such as `.env.example` are fine |
| P1 | `prompt-echo-comment` | A comment written to the person in the chat: `// added per your request`, `# fixes the bug you mentioned`, `// per the task`, `// step 3 of the plan` |
| P1 | `box-drawing-divider` | A comment banner drawn with box-drawing lines: `// ── Helpers ──────────` (directory trees are fine) |
| P1 | `emoji-log` | A log or print line decorated with emoji: `console.log("🚀 Server running")`, `print("✅ Done")` (tests aside) |
| P1 | `chat-signoff` | `I hope this helps`, `Let me know if you need any changes`, `Would you like me to...`, `You're absolutely right!`, `I apologize for the confusion`, a line that's only `Want me to...?` |
| P1 | `ai-tool-file` | A personal tool file committed: `.aider.chat.history.md`, `.claude/settings.local.json`, `CLAUDE.local.md`, `AGENTS.local.md`, `.devin/config.local.json`, `.serena/project.local.yml`, or a folder of plans, memory or cache such as `.opencode/plans/`, `.zcode/`, `.claude/agent-memory-local/`, `.specstory/history/`, Replit Agent's `.local/state/replit/` and `.local/skills/` (one finding a folder). Shared files such as `CLAUDE.md`, `AGENTS.md` and `.cursorrules` are fine |
| P1 | `mcp-inline-secret` | An API key or token written into an MCP config (`.mcp.json`, `.cursor/mcp.json`, `.vscode/mcp.json`) in `env`, `headers` or `--api-key`, instead of `${VAR}`. Masked in the report |
| P1 | `stub-comment` | A bare placeholder: `// TODO: implement`, `# Your code here`, `// Replace with actual API call`, or a Rust `todo!()` / `unimplemented!()` outside tests |
| P1 | `placeholder-value` | A value never filled in: `YOUR_API_KEY`, `<your-token>`, `postgres://user:password@`, `changeme` (example, sample and test files aside) |
| P1 | `phantom-import` | A JavaScript or TypeScript import of a package no `package.json` declares, often a name a model made up |
| P1 | `backup-file` | A backup copy committed with the project: `server.py.bak`, `package.json.backup`, `.env.backup`, `app.ts.orig`, `Home.backup.tsx` (fixtures aside; `redis-backup.js` is a script, not a copy) |
| P1 | `ai-report-doc` | An agent's report on its own session, committed: `IMPLEMENTATION_SUMMARY.md`, `BUG_FIXES_APPLIED.md`, `INTEGRATION_COMPLETE.md`, `VERCEL_FIX.md` |
| P1 | `stand-in-comment` | A comment that admits the code is a stand-in: `// In a real application, this would call the API`, `# in production you'd use a proper parser` (examples, docs and tests aside) |
| P1 | `fake-latency` | A made-up delay for a backend: `// Simulate API call` over `await new Promise(r => setTimeout(r, 1000))`, or `asyncio.sleep(1)  # simulate processing` (mocks, stories and tests aside) |
| P2 | `prose-ai-phrases` | Three or more in one file: `in today's fast-paced world`, `let's dive in`, `a testament to`, `it's worth noting`, `let that sink in`, `isn't X. It's Y`, `here's the thing`, `plot twist:`, `experts agree`, `without further ado`, `setting the stage for`, `nestled in`, `meticulous`, `Full stop.`, `next-level`, `synergy`, and the `slop-copy` words |
| P2 | `md-emoji-heading` | A Markdown heading that opens with an emoji, `## 🚀 Getting started`, or three or more bullets that do, `- ✅ Fast` |
| P2 | `py-undeclared-import` | A Python import no requirements file, `pyproject.toml`, `setup.py`, `setup.cfg` or `Pipfile` declares (once a run; it may be optional) |
| P2 | `local-path-leak` | A path on someone's own computer: `/Users/<name>/Projects/...`, `/home/<name>/code/...`, `C:\Users\<name>\Documents\...` (stand-in names such as `user` or `runner`, and tests, aside) |
| P2 | `hedging-comment` | A comment that hopes instead of explains: `// This should work now`, `# hopefully this fixes it`, `# not sure if this is right`, `# you may need to adjust this` (tests aside) |
| P2 | `change-label-comment` | A comment that labels an edit instead of explaining the code: `// FIX: Removed the status card`, `# NEW: prefer shorter holds`, `// CRITICAL FIX: ...` |
| P2 | `section-label-comment` | A comment that is only a section label: `// Helper functions`, `# Constants`, `// Error handling`, `// Main logic` (tests aside) |
| P2 | `emdash-comment` | Three or more code comments in one file with an em dash between words. Few people type one into an editor; models do. Reported once a file |
| P2 | `done-heading` | A Markdown heading or status line reporting a task done: `### Configuration Applied ✅`, `## Implementation Complete`, `**Status:** ✅ Complete` |
| P2 | `builder-readme` | An app builder's README, never replaced: `Welcome to your Lovable project`, a `lovable.dev/projects/` or `v0.dev/chat/` link |
| P2 | `emdash-prose` | Five or more em dashes (or spaced en dashes) between words in one Markdown file. One or two are a writer's choice; a cluster is a rhythm generated docs fall into. Reported once a file |
| P2 | `bold-label-list` | 25 or more `- **Label:** text` bullets in one Markdown file. Reported once a file |
| P2 | `title-case-heading` | A Markdown file whose long headings are nearly all In Title Case (four or more, 90% of those with four words or more). Reported once a file |
| P2 | `mcp-unpinned-server` | An MCP server started with `npx`, `uvx` or `bunx` and no version (`@latest` counts): each start runs whatever the registry serves that day |
| P2 | `mcp-shell-wrapper` | An MCP server started through a shell: `cmd /c npx ...`, `bash -c ...`, `powershell -Command ...` |
| P2 | `mcp-auto-approve` | An MCP server's tools approved in advance in a shared config: Gemini's `"trust": true`, `"*"` in `alwaysAllow` (Roo Code, Cline) or `autoApprove` (Kiro), or a pre-approved tool that runs commands or code, executes SQL or writes files (`execute_sql`, `apply_migration`, `run_command`, `write_file`). Read-only tools are fine |
| P1 | `agent-permission-bypass` | A coding agent's permission prompts turned off for everyone who opens the repo: `"defaultMode": "bypassPermissions"`, `"Bash"` or `"Bash(*)"` allowed outright, or `--dangerously-skip-permissions` in `.claude/settings.json`; `sandbox_mode = "danger-full-access"` in `.codex/config.toml`; `"chat.tools.autoApprove": true` (or the global or any-command terminal form), or an agent extension's `allowedCommands` set to `["*"]` (Roo Code, Kilo Code, Antigravity), in `.vscode/settings.json`; `"Shell(*)"` or `"Shell(**)"` in `.cursor/cli.json` |
| P1 | `hidden-instruction-char` | An invisible character (zero-width, bidirectional control, Unicode tag) in a file an agent reads as instructions: `CLAUDE.md`, `AGENTS.md`, `.cursorrules`, Cursor and Copilot rules, `SKILL.md`, MCP configs. Tag characters are spelled out in the report. A leading byte order mark, emoji sequences and joiners a script needs are left alone |
| P1 | `waiver-no-reason` | Only with `--require-reason`: a `tellsweep-ok` waiver that doesn't say why |

### Sites (HTML and CSS)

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
| P2 | `layout-animation` | A transition or keyframes on top, left, width, height or margin (once a file) |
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
| P2 | `robots-sitemap` | A site folder with no `robots.txt` or no `sitemap*.xml` at its root, or a robots.txt with no `Sitemap:` line (checked only when tellsweep is pointed at a folder) |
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

### Keeping something on purpose

To keep something on purpose, put a comment holding `tellsweep-ok <rule>: <why>` (one or more rule names, then the
reason) on the finding's line or the line above it, or `tellsweep-ok-file <rule>: <why>` anywhere in a file to pass
those rules in the whole file (for a document that lists tells on purpose): `/* tellsweep-ok gradient-text: the house neon fade */`
in CSS, `<!-- tellsweep-ok slop-copy: a real door is unlocked here -->` in HTML. It passes only the rules it names. The
older `deslop-ok` spelling still works.

The reason is optional by default. With `--require-reason` (or `require-reason: true` in the Action, or `"requireReason": true` in `.tellsweeprc.json`) a waiver keeps
a finding only when its reason runs to three words or more, so a reviewer can see why the rule was switched off.
A bare waiver then keeps nothing and is a `waiver-no-reason` finding (P1) of its own. A file of tests about
waivers can say so: `tellsweep-ok-file waiver-no-reason: tests of bare waivers`.

Each finding has a file, a line and a snippet. The checks are pattern matches, so read the snippet before you
change anything: "the door is unlocked" in a bar's opening hours is not marketing copy.

## How it's laid out

- `tellsweep.mjs`: the command line. It finds the files, runs the checks and prints the report.
- `src/site.mjs`: the HTML and CSS checks, which share one pass over the whole site.
- `src/rules/`: every other check, one file per rule, listed in `src/rules/index.mjs`.
- `src/text.mjs`: helpers the rules share for reading prose and code comments.
- `src/mcp.mjs`: which files are MCP server configs, and the servers each one starts.
- `src/engine.mjs`: runs both kinds and merges the findings.
- `src/waivers.mjs`: reads `tellsweep-ok` comments.
- `src/config.mjs`: reads and checks `.tellsweeprc.json`, and the path patterns it shares with `.tellsweepignore`.
- `src/report-formats.mjs`: SARIF output and the baseline file.
- `action.yml` and `.pre-commit-hooks.yaml`: the GitHub Action and the pre-commit hook.
- `bench/`: the before-and-after samples, the human-code corpus check and the AI-built sample (see How well it works).
- `scripts/sync-version.mjs`: keeps the version in the README's examples in step on `npm version`.
- `scripts/make-schema.mjs` and `scripts/make-rule-index.mjs`: write `.tellsweeprc.schema.json` and `docs/rules.md`
  from the rule catalog (tests fail when either is out of date).
- `test/`: a test for every rule, plus a catalog test that fails when a rule is malformed, unlisted, untested or
  missing from the table above.

## Credit

The color lists, the emoji list, the invented-metric and filler patterns, and the gradient and left-border checks
are adapted from `apps/daemon/src/lint-artifact.ts` in [OpenDesign](https://github.com/nexu-io/open-design)
(commit 6a74a15), licensed under the Apache License 2.0. A copy of that license is in `LICENSES/`. Changes: rewritten
in plain JavaScript to read whole sites (separate CSS files, resolved custom properties, line numbers), with
OpenDesign-specific rules dropped and the de-slop and Text rules added.

The sixteen rules from `clickable-div` to `vague-button` are adapted from `skills/unslop-anything/scripts/detect.js`
in [unslop-anything](https://github.com/erkamyaman/unslop-anything) by Erkam Yaman (commit 18a2c77, version 3.3.1),
licensed under the MIT License. A copy of that license is in `LICENSES/`. Changes: rewritten for plain HTML and CSS
(its Tailwind, JSX and native-app forms dropped), read across the whole site where one rule anywhere settles it
(a `:focus-visible` style, a `prefers-reduced-motion` rule), and given its severities and messages. The
oops, social-proof and viewport patterns keep its wording.

The fourteen rules from `low-contrast` to `small-target` turn guidelines from `src/ui-ux-pro-max/data/ux-guidelines.csv`
in [ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) by Next Level Builder (commit
9ef93c0, version 2.15.0, rows 13, 15, 20, 36, 39, 40, 43, 54, 57, 58, 67, 68, 72, 76, 104, 107 and 137) into static
checks, licensed under the MIT License. A copy of that license is in `LICENSES/`. The code is new; the thresholds and
advice follow those rows, with WCAG 2.2 for contrast and target size. Two limits to know: `low-contrast` only compares
a text color and a background set in the same rule, so text over a layered or inherited background can be reported
wrongly or missed, and `unnamed-control` skips empty elements because a script usually fills them.

The seventeen rules from `no-doctype` to `empty-heading` turn items from the rule files in
`packages/content/rules/en/` of the [Front-End Checklist](https://github.com/thedaviddias/Front-End-Checklist)
by David Dias (commit e8d14d0) into static checks, licensed under the MIT License. A copy of that license is in
`LICENSES/`. The code is new. Site-wide rules (`duplicate-title`, `duplicate-description`) compare every page given
in one run, so point tellsweep at the source folder only: a build copy next to it makes every page a duplicate.
Elements a script fills (an image with no source yet, an empty heading with a `data-` hook) are skipped.

`mixed-content` and `font-not-woff2` turn two items of the
[Front-End Performance Checklist](https://github.com/thedaviddias/Front-End-Performance-Checklist) by David Dias
(commit 20ea2ca, MIT License) into static checks. The code is new.

`scale-from-zero`, `ease-in-transition`, `sticky-hover` and `slow-ui-motion` turn advice from
`skills/review-animations/STANDARDS.md` and `skills/mobile-native/SKILL.md` in
[Emil Kowalski's skills](https://github.com/emilkowalski/skills) (commit f2a50de, MIT License) into static checks.
The code is new; the durations follow its table (controls under 300ms, menus, drawers and modals up to 500ms).

`noindex-left-on`, `no-description`, `no-canonical`, `no-og-image`, `h1-count`, `title-length`,
`generic-image-name` and `robots-sitemap` turn advice from `seo/on-page`, `seo/seo-roast` and
`content/seo-blog-images` in [seo-skills](https://github.com/Illyism/seo-skills) by Ilias Ism (commit 8611e46,
MIT License) into static checks. A copy of that license is in `LICENSES/`. The code is new apart from the
generic file name list, which extends the one in `content/seo-blog-images/SKILL.md`. Its title range (40 to 55
characters) is widened to 30 to 60, since search results show about 60 characters and a short brand title is fine.

The sixteen rules from `italic-word-heading` to `three-dot-ellipsis` turn gates from `skills/hallmark/references/gates.md`
in [Hallmark](https://github.com/Nutlope/hallmark) by Nutlope (commit 04977e1, version 2.0.0, gates 7a, 10, 12, 15, 27,
28a, 33, 34, 37, 38i, 47a, 54, 55a, 56, 62, 63 and finish checks F1 and F2) into static checks, licensed under the MIT
License. A copy of that license is in `LICENSES/`. The code is new. Two of its gates are left out because static
HTML cannot settle them (an image grid on a bare `1fr` track, auto-rotating content with no pause), and gate 67
(small caps labels tracked under 0.03em) is left out because it contradicts `caps-tracking`.

The eighteen rules from `nested-interactive` to `text-justify`, and the `<input type="image">` case of `img-no-alt`, turn
checks from three CSS and Stylelint tools into static checks, all licensed under the MIT License, with copies in
`LICENSES/`: [Checka11y.css](https://github.com/jackdomleo7/Checka11y.css) by Jack Domleo (commit 69e13fb; errors
E0000, E0002, E0009, E0011 to E0014, warnings W0000, W0003, W0006, W0007, W0011 to W0013; its generic alt words are
reused), [A11Y.css](https://github.com/ffoodd/a11y.css) by Gaël Poupard (commit 71f7be0; positive tabindex, empty
links, `role="img"` names, `<input type="image">` alt, button type, disabled classes) and
[stylelint-a11y](https://github.com/YozhikM/stylelint-a11y) (copyright Stanislav and contributors, commit daf4a9a;
`no-text-align-justify` and its obsolete-element list, less `<menu>` and `<hgroup>`, which HTML has made current
again). The code is new.

`placeholder-value` adapts the placeholder patterns (`PLACEHOLDER_VALUE_PATTERNS`) in `rules.ts` of
[KarpeSlop](https://github.com/CodeDeficient/KarpeSlop) by Daniel King (commit 3ea2a3b, MIT License); `phantom-import`
follows its `undeclared_dependency` rule with new code that needs no TypeScript compiler and no network.
`fake-urgency` and `proof-claim` adapt the `fake-live` and `proof` patterns in `skills/ai-deslop/scripts/audit.py` of
[ai-deslop](https://github.com/elmir-mammadli/ai-deslop) by Elmir Mammadli (commit e1ffb8c, MIT License), with
"trusted by" left to `unverified-claim`. The "Great question" and knowledge-cutoff wording in `chat-signoff` and
`ai-self-reference` comes from the `chatbot-artifact` and `cutoff-disclaimer` patterns in `rules/slop-rules.json` of
[soundshuman](https://github.com/aashaexo/soundshuman) by aasha (commit a45cfbb, MIT License). Copies of all three
licenses are in `LICENSES/`. The key formats in `secret-in-code` are the ones the vendors publish.

The wider forms in `elided-code` (`other methods remain the same`, `omitted for brevity`) adapt KarpeSlop's
`elided_code_comment` patterns (same commit and license). `prompt-echo-comment`, `box-drawing-divider` and
`emoji-log` turn the `SLOP-COD-001` and `SLOP-COD-002` checks in `skills/unprompted/scripts/slop-audit.mjs` of
[unprompted](https://github.com/mocasus/unprompted) by mocasus (commit f95fbbe, MIT License) into new code, with
Unicode box-drawing lines in place of its ASCII banners. `committed-env-file` and `local-path-leak` follow the
ideas of `no-dotenv` and `no-homedir` in [secretlint](https://github.com/secretlint/secretlint) by azu (commit 1ef7689,
MIT License), `hedging-comment` narrows KarpeSlop's `HEDGING_COMMENT` pattern (same commit and license as above), and the Rust `todo!()`
case of `stub-comment` follows `rust_todo_macro` in [AI-SLOP-Detector](https://github.com/flamehaven01/AI-SLOP-Detector)
by Flamehaven Labs (commit 89c75a8, MIT License); the code for both is new. The later `prose-ai-phrases` phrases come
from [stop-slop](https://github.com/hardikpandya/stop-slop) by Hardik Pandya (commit 8da1f03),
[skill-deslop](https://github.com/stephenturner/skill-deslop) by Stephen D. Turner (commit a906154) and
[humanizer](https://github.com/blader/humanizer) by Siqi Chen (commit a32f244), and the `say goodbye to`,
`we've got you covered`, `everything you need to` and `all in one place` lines in `slop-copy` come from check 19 in
Hallmark's `sloplint.mjs` (commit 04977e1). The contrast (`isn't X. It's Y`), setup and sourceless-claim phrases in `prose-ai-phrases`, and the five-a-file line of `emdash-prose`, come from the pattern list in `skills/no-ai-slop/SKILL.md` of [no-ai-slop](https://github.com/petergyang/no-ai-slop) by Peter Yang (commit 000650b); all MIT License. `bold-label-list`, `title-case-heading`, the spaced en dash in `emdash-prose`, `You're absolutely right` and `Want me to...?` in `chat-signoff`, the knowledge-limit lines in `ai-self-reference`, and the closer, saying, run-up, inflation, sales and overused-word phrases in `prose-ai-phrases` turn sections 2 to 5, 8, 12, 13, 16, 19, 20, 22, 23 and 25 of Humanizer's `SKILL.md` (same commit, MIT License) into static checks. The code and thresholds are new. `section-label-comment` turns the "empty labels" entry of `skills/antislop-code/SKILL.md` in [anti-slop](https://github.com/miqdadbadjuber/anti-slop) by Miqdad Badjuber (commit aff9f88, MIT License) into a check, and the `supercharge`, `next-level`, `unparalleled`, `synergy`, `holistic`, `bespoke`, `look no further`, `buckle up` and `secret sauce` phrases in `prose-ai-phrases` come from the word lists in `tools/deslop.py` of [SlopMonster](https://github.com/ItsssssJack/SlopMonster) by Jack Roberts (commit 3fc9787, MIT License); the stop-slop phrases added at the same time (`here's why`, `Full stop.`, `this matters because`) are from the commit credited above. The code is new. The local-state paths in `ai-tool-file` come from `examples/agent.gitignore` in [agent-gitignore](https://github.com/Leawind/agent-gitignore) by Leawind (commit 7f4a19a, MIT License) and the path table in `data.js` of [chatleak](https://github.com/jay-tank/chatleak) by Jay Tank (commit b48d1bf, MIT License), which is also where reading chat transcripts for keys comes from. The MCP rules follow the advice in OWASP's MCP security cheat sheet (pin versions, keep keys out of config); the code and the sample of 286 committed configs behind them are new. The baseline (fingerprints that ignore line numbers, so CI fails only on new findings) follows [Slopscore](https://github.com/jman4162/slopscore) by jman4162 (commit 8696326, MIT License); the code is new. `agent-permission-bypass` follows checks PERM-001, PERM-003 and PERM-009, and `hidden-instruction-char` check INJ-005, of [agent-config-audit](https://github.com/basitalisandhu/agent-config-audit) by Muhammad Basit Ali (commit 8b92c45, MIT License); the invisible-character classes also follow `skills/remove-ai-marks/references/mark-classes.md` in [watermarks-remover](https://github.com/guillaumemeyer/watermarks-remover) by Guillaume Meyer (commit cc0c5ee, MIT License), and the `per the task` and `step 3 of the plan` forms of `prompt-echo-comment` follow the plan-reference patterns in `src/engines/ai-slop/meta-comment.ts` of [aislop](https://github.com/scanaislop/aislop) by heavykenny (commit 8b057f5, MIT License). The code is new. Copies of the licenses whose lists or patterns are reused are in
`LICENSES/`.

## Security

Report security problems privately, as [SECURITY.md](SECURITY.md) explains. Everyone taking part follows the
[code of conduct](CODE_OF_CONDUCT.md).

## License

MIT, in `LICENSE`. Code adapted from other projects keeps its own license, listed under Credit with copies in `LICENSES/`.
