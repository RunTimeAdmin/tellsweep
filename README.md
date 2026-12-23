# tellsweep

[![npm](https://img.shields.io/npm/v/tellsweep)](https://www.npmjs.com/package/tellsweep)
[![test](https://github.com/RunTimeAdmin/tellsweep/actions/workflows/test.yml/badge.svg)](https://github.com/RunTimeAdmin/tellsweep/actions/workflows/test.yml)
[![license: MIT](https://img.shields.io/npm/l/tellsweep)](LICENSE)
[![node](https://img.shields.io/node/v/tellsweep)](package.json)
[![dependencies: 0](https://img.shields.io/badge/dependencies-0-brightgreen)](package.json)
[![checked with tellsweep](https://img.shields.io/badge/checked%20with-tellsweep-brightgreen)](https://github.com/RunTimeAdmin/tellsweep)

Finds AI slop in your code, docs and website. Also checks agent settings, app security and launch readiness.

![tellsweep finding 15 AI tells in a sample project, then --fix removing the debris and leaving 8 for a person](https://raw.githubusercontent.com/RunTimeAdmin/tellsweep/main/docs/demo.gif)

tellsweep is a linter for what AI leaves in a project: pasted chatbot replies, code a model left out, placeholder
keys, stray tool files, stock prose and the generated site look.

**In short:** run `npx tellsweep` in your project. P0 findings (a pasted chatbot reply, code a model left out, a
live key, placeholder copy) should be fixed before you ship; P1 and P2 are worth a look. `npx tellsweep --fix`
removes the pure debris and never touches your copy or design. `npx tellsweep init` sets up the config and a
GitHub Actions workflow in one step.

Useful? A ⭐ on GitHub helps other people find it.

## What it catches

The slop, which is what it's for:

- **AI tool files and leftovers:** committed `.claude/settings.local.json`, `.aider.chat.history.md`, agent session
  reports such as `IMPLEMENTATION_SUMMARY.md`, `.bak` copies and `.env` files.
- **Pasted from a chat:** `Certainly! Here is...`, `I hope this helps!`, ChatGPT citation markers, `As an AI
  language model`.
- **Code leftovers:** `// ... existing code ...`, `// Simulate API call` delays, `YOUR_API_KEY`, imports of packages
  nothing declares (JavaScript, TypeScript, Python, Go and Rust), comments written to the chat, live-looking keys
  (masked in the report), and Trojan Source bidirectional characters in source code.
- **Prose:** stock phrases, walls of `**Label:**` bullets, emoji headings, em dash clusters.
- **Sites (HTML and CSS):** the generated look and copy (violet gradients, Tailwind default indigo, "unlock seamless"
  hero copy, lorem ipsum, "10x faster") plus accessibility and search basics.

And the extras that grew around it:

- **Agent and MCP settings that put everyone at risk:** shared settings that turn off permission prompts (Claude Code,
  Codex, VS Code, Cursor), MCP configs with inline keys, unpinned `npx` servers or pre-approved shell and SQL tools,
  invisible characters in `CLAUDE.md` and rule files, and an `AGENTS.md` that Claude Code never loads.
- **Launch readiness:** `--preset launch` checks a website for what it most often ships without: an AI key with a
  `VITE_` or `NEXT_PUBLIC_` name, a favicon, a 404 page, a sitemap, share images, privacy and terms pages, broken
  links and heavy images. [docs/launch.md](docs/launch.md) maps a common launch checklist item by item.
- **App security:** `--preset security` is a first pass over what the files show: string-built SQL, open CORS, a
  Firebase database in test mode, Supabase tables with RLS off, unverified Stripe webhooks, weak password hashes,
  tokens that never expire, secrets in logs, a framework's signing key in the code. Off unless asked for. [docs/security.md](docs/security.md) maps a
  30-item security checklist item by item, and `tellsweep audit` adds a 14-item app audit sheet (IDOR, price trust,
  coupon reuse, signup roles) with the files to read for what no rule can judge ([docs/audit.md](docs/audit.md)).
- **Compliance triage:** `tellsweep audit --compliance` adds a six-item legal-risk sheet: Google Fonts loaded from
  Google (GDPR), session replay that records typing (California's wiretap law), marketing email with no unsubscribe
  link (CAN-SPAM), renewal terms by the checkout button, age at signup (COPPA) and a DMCA agent for uploads. Three
  are rules (`--preset compliance`); the rest are questions with files to read. Engineering triage, not legal advice.
- **Operations readiness:** `tellsweep audit --readiness` adds a 23-item sheet of what should exist around the code:
  tests, e2e, CI, dependency updates, error tracking, a health check, account deletion, migrations, foreign-key
  indexes, staging, backups and load tests, then the security work around it: a threat model, written invariants,
  fuzz tests, automated review on pull requests, an incident plan, who holds which key, admin access, a wait before new packages
  install, pinned GitHub Actions, secret scanning and a cap on AI spending. It says what kind of project it sees (a
  website, an app with a backend, or something that holds keys or value) and which items to start with. Each comes
  back found, missing, by hand or not applicable, with the file that shows it.

That's 48 rules for repos, docs and agent files, 125 for sites (launch checks included), and 31 app security rules
that run with `--preset security`. [docs/what-it-catches.md](docs/what-it-catches.md) has a line and an example for
each; [docs/rules.md](docs/rules.md) is the full index. It is not an AI detector (no probability scores, only findings
you can check), and the security preset is a first pass, not an audit. No dependencies, Node 22 or later, and it
sends nothing over the network.

### The agent settings check

A committed `.claude/settings.json` applies to everyone who clones the repo. In December 2026, GitHub code search
found about 1,300 of them that set `bypassPermissions`. Claude Code has ignored that line in a shared file since
2.1.257, but of 40 read by hand, 16 also allowed every shell command, and that part still works: once you trust the
folder, Manual mode runs shell commands without asking. tellsweep flags that file before it ships:

```jsonc
// before: agent-permission-bypass, P1 for "Bash" and P2 for the mode older versions obey
{ "permissions": { "defaultMode": "bypassPermissions", "allow": ["Bash", "Read", "Edit"] } }

// after: clean
{ "permissions": { "allow": ["Bash(npm test:*)", "Read", "Edit"], "deny": ["Read(./.env)"] } }
```

The same goes for MCP servers that run whatever version the registry hands out on the day someone opens the repo:

```jsonc
// before: P2 mcp-unpinned-server
"args": ["-y", "@modelcontextprotocol/server-github"]

// after: clean
"args": ["-y", "--before=2026-11-01", "@modelcontextprotocol/server-github@2025.4.8"]
```

It reads the shared settings of Claude Code, Codex, VS Code, Cursor, Gemini CLI, Windsurf and Roo, MCP configs, hooks
and skills, and the invisible characters that hide an instruction in `CLAUDE.md` or a rule file. It's part of every
plain `npx tellsweep` run; `npx tellsweep --preset agent` runs only this and the AI leftovers.

## Run it

```
npx tellsweep                      # no install; checks the folder you're in
npx tellsweep init                 # write .tellsweeprc.json and a GitHub Actions workflow, then check
npx tellsweep --fix                # remove debris; copy and design are left alone
npx tellsweep --preset agent       # only AI leftovers, agent and MCP settings (or --preset site)
npx tellsweep --preset launch      # a website's pre-launch checklist (docs/launch.md)
npx tellsweep --preset security    # an app security pass (docs/security.md)
npx tellsweep audit --compliance   # the audit sheet plus six legal-risk items (docs/audit.md)
npx tellsweep audit --readiness    # plus 23 operations items: tests, CI, backups, threat model, key list
npx tellsweep audit                # that pass plus a 14-item audit checklist (docs/audit.md)
npx tellsweep --explain emoji-log  # what one rule catches and how to fix it
```

Each finding has a severity:

| Level | Means | Fails the build by default |
|---|---|---|
| P0 | Nobody should ship it: a pasted chatbot reply, elided code, a live key, placeholder copy | Yes |
| P1 | Should fix: committed tool files, agent settings that skip prompts, the stock AI site look | No |
| P2 | Nice to fix: style tells such as stock phrases or section-label comments | No |

Exit code 1 when a finding reaches the `--fail-on` level (P0 unless you say otherwise, P1 with `--preset security`), 2 when it couldn't check
(a mistake in the command or config, or a folder it can't read), 0 otherwise. Every option, the report formats
(JSON, SARIF, JUnit, GitHub annotations) and how to adopt it on an old repo with a baseline are in
[docs/usage.md](docs/usage.md). What stays stable between releases for CI (the JSON report, rule ids, exit codes) is in
[docs/stability.md](docs/stability.md).

### In GitHub Actions

`tellsweep init` writes this for you. By hand:

```yaml
- uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
  with:
    fetch-depth: 0      # changed-only compares the pull request with its base branch
- uses: RunTimeAdmin/tellsweep@v0.38.0
  with:
    fail-on: P0         # P1 or P2 to be stricter, none to only annotate
    changed-only: true  # on pull requests, only the lines they change
```

Findings show as annotations on the pull request; `summary: true` adds a Markdown summary to the run's page
(`--format markdown` prints the same anywhere). SARIF for code scanning, GitLab and monorepos:
[docs/usage.md](docs/usage.md#in-github-actions).

### Before each commit

With [pre-commit](https://pre-commit.com), add this to `.pre-commit-config.yaml`. It checks only the lines you
staged:

```yaml
- repo: https://github.com/RunTimeAdmin/tellsweep
  rev: v0.38.0
  hooks:
    - id: tellsweep
```

### Settings, waivers and your own rules

One `.tellsweeprc.json` at the repository root is shared by local runs, the hook and CI. It sets `failOn`, a
`preset`, paths to `ignore`, and rule levels for the whole repo or some paths. tellsweep finds it from any subfolder.
See [Sharing settings](docs/usage.md#sharing-settings-with-your-team).

To keep something on purpose, add a comment: `/* tellsweep-ok gradient-text: the house neon fade */`. Add
`owner=@team expires=2027-03-31` and the waiver lapses after that day; `--list-waivers` shows them all. Team rules
go in a folder of `.mjs` files passed with `--rules`. Both are in [docs/usage.md](docs/usage.md).

### Rewrite what it flags

`--fix` only deletes debris; it never rewrites your copy. `--fix --dry-run --diff` shows the patch first. For the stock phrases, dash clusters and headings it
reports, [skills/tellsweep-rewrite/SKILL.md](skills/tellsweep-rewrite/SKILL.md) hands the job to a coding agent.
In Claude Code, install it (and the [audit skill](skills/tellsweep-audit/SKILL.md)) as a plugin with
`/plugin install tellsweep --marketplace runtimeadmin/tellsweep`; on older versions, run
`/plugin marketplace add RunTimeAdmin/tellsweep` and then `/plugin install tellsweep@tellsweep`. For any other agent,
copy the folder into its skills folder or paste the file as a prompt. The agent runs
`tellsweep --json`, rewrites only the flagged lines in the writer's voice (no new facts, no swapping one stock word
for its cousin), checks the paragraphs it touched for the tells no pattern sees (contrast framing, synonym cycling,
even rhythm), then runs tellsweep again until those findings are gone. It runs on your own agent; tellsweep itself
still calls no model and sends nothing anywhere.

### What it reads

Markdown and text, the comments in code files, config and agent files, `.html`/`.css` files, the Tailwind classes
in `.jsx`, `.tsx`, `.vue`, `.svelte` and `.astro` components, and the copy and inline styles in React components. In a
git checkout it skips what `.gitignore` leaves out. On components only the look and copy rules run, not the
accessibility and search checks, which need a whole page. Details in [docs/usage.md](docs/usage.md#what-it-reads).

The wording rules (chat leftovers, stock phrases, stub and hedging comments, title-case headings, generic site
copy) match English only; text in other languages passes them unchecked, it isn't judged. Keys, MCP and agent
settings, imports, invisible characters, the security rules and the HTML and CSS checks work whatever language the
text is in.

## How well it works

- **It catches what it should.** 44 before-and-after samples: every "before" is caught, every "after" comes back
  clean, and `--fix` turns one into the other where it applies.
- **It doesn't cry wolf.** Over 13,985 files from 21 releases tagged before 2022 (Django, Rails, Laravel, OkHttp,
  Phoenix and more), the repo and prose rules report 94 findings, none P0. 61 are real mistakes a person made, 33
  are false alarms, and all but two of those are P2. CI fails if any rule fires more often, or stops firing.
- **It fires on AI-built code.** 167 of 200 public repos with an AI-builder marker trip at least one tell rule,
  against 9 of the 21 human releases.
- **It catches malicious agent skills.** On 200 labeled skills from MalSkills it flags 87 of 100 malicious ones and
  0 of 100 benign ones. Read the caveats: it was tuned on skills from the same campaigns, and no held-out set of
  skill files is public yet.
- **Its security rules are checked on human apps too.** On 13 human-built web apps from before 2022, the security
  and compliance rules report 46 findings: 15 real, 29 false alarms, 2 unclear. Most of the noise is `cors-wildcard`
  on APIs that are public on purpose. CI fails if any of them fires more often.

All five were re-run with tellsweep 0.26.0 in December 2026 (the first four give the same numbers as at 0.21.0);
each results file in `bench/` records its version.
The tables, the method and the ideas that were tested and left out: [docs/evidence.md](docs/evidence.md),
[docs/precision.md](docs/precision.md), [docs/ai-sample.md](docs/ai-sample.md),
[docs/security.md](docs/security.md#false-alarms-on-human-code) and [docs/agent-benchmark.md](docs/agent-benchmark.md), which compares tellsweep with Cisco's skill scanner and Piton.

## Pair it with

tellsweep reads files as they are now and sends nothing anywhere. It doesn't do these, so pair it with a tool that
does: secrets in git history (Gitleaks, TruffleHog), vulnerable dependencies (OSV-Scanner, `npm audit`), code
security (Semgrep, CodeQL), testing a running app the way an attacker would (Strix), live security headers and TLS (MDN Observatory, SSL Labs), rendered-page checks
(Lighthouse, axe), unused files and dependencies (Knip), copy-pasted code (jscpd), a full audit of agent hooks,
skills and MCP tool descriptions (agent-config-audit, Snyk Agent Scan), and AI trailers or bot authors in commit
history (AI Commit Check to report them, Git Repo Cleaner to rewrite them).

For grammar, spelling and wordy phrasing in the same docs and comments, run [Harper](https://github.com/Automattic/harper)
next to it: tellsweep finds the tells, Harper fixes the grammar.

## Add a badge

Checked your repo with tellsweep? Say so in your README:

[![checked with tellsweep](https://img.shields.io/badge/checked%20with-tellsweep-brightgreen)](https://github.com/RunTimeAdmin/tellsweep)

```markdown
[![checked with tellsweep](https://img.shields.io/badge/checked%20with-tellsweep-brightgreen)](https://github.com/RunTimeAdmin/tellsweep)
```

## Contributing

Each tell is one small rule file, and you can propose one without writing code. See
[CONTRIBUTING.md](CONTRIBUTING.md). New rules need a before-and-after sample and a clean run on the human corpus.

## Credit

Many rules are adapted from other open-source linters and checklists (OpenDesign, unslop-anything, KarpeSlop,
secretlint, Humanizer, Hallmark and others). Each is named, with its commit and license, in
[docs/credits.md](docs/credits.md); license copies are in `LICENSES/`.

## Security

Report security problems privately, as [SECURITY.md](SECURITY.md) explains. Everyone taking part follows the
[code of conduct](CODE_OF_CONDUCT.md).

## Made by

tellsweep is built and maintained by [RunTimeAdmin](https://github.com/RunTimeAdmin), who works on network,
infrastructure and AI agent security. More of that work, including consulting, is at
[infrastructureintel.io](https://infrastructureintel.io), and the other tools are on
[GitHub](https://github.com/RunTimeAdmin?tab=repositories).

## License

MIT, in `LICENSE`. Code adapted from other projects keeps its own license, listed in
[docs/credits.md](docs/credits.md) with copies in `LICENSES/`.
