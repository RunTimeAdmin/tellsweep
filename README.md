# tellsweep

[![npm](https://img.shields.io/npm/v/tellsweep)](https://www.npmjs.com/package/tellsweep)
[![test](https://github.com/RunTimeAdmin/tellsweep/actions/workflows/test.yml/badge.svg)](https://github.com/RunTimeAdmin/tellsweep/actions/workflows/test.yml)
[![license: MIT](https://img.shields.io/npm/l/tellsweep)](LICENSE)
[![node](https://img.shields.io/node/v/tellsweep)](package.json)
[![dependencies: 0](https://img.shields.io/badge/dependencies-0-brightgreen)](package.json)
[![checked with tellsweep](https://img.shields.io/badge/checked%20with-tellsweep-brightgreen)](https://github.com/RunTimeAdmin/tellsweep)

Finds AI slop in your code, docs and website. Also checks agent settings, app security and launch readiness.

Tested on 13,900 files from 21 projects released before 2022, before AI coding tools were common. The code and prose
rules raise no P0 there. The only two P0s in a default run are placeholder text in a Bootstrap example page
([the results](docs/evidence.md)).

![tellsweep finding 15 AI tells in a sample project, then --fix removing the debris and leaving 8 for a person](https://raw.githubusercontent.com/RunTimeAdmin/tellsweep/main/docs/demo.gif)

tellsweep is a linter for what AI tools leave in a project: pasted chatbot replies, code a model left out, placeholder
keys, stray tool files, stock prose and the generated site look. Run it on your machine, before each commit, or on
every pull request. It has no dependencies, calls no AI model and sends nothing over the network.

## Run it

You need Node 22 or later. In your project's folder:

```
npx tellsweep
```

It lists what it found, with the file, the line and how to fix it:

```
  P0  chat-preamble            README.md:1  Certainly! Here's the updated README for your project:
  P0  elided-code              src/server.js:12  ... existing code ...
  P1  ai-tool-file             .claude/settings.local.json  .claude/settings.local.json
  P1  placeholder-value        src/server.js:5  "YOUR_API_KEY"
```

| Level | Means | Fails the build by default |
|---|---|---|
| P0 | Fix before you ship: a pasted chatbot reply, elided code, a live key, placeholder copy | Yes |
| P1 | Should fix: committed tool files, agent settings that skip prompts, the stock AI site look | No |
| P2 | Nice to fix: style tells such as stock phrases or section-label comments | No |

What you'll use next:

```
npx tellsweep --fix                    # show the debris it would remove, then ask before removing it
npx tellsweep --fix --dry-run --diff   # only show it
npx tellsweep init                     # write a config file and a GitHub Actions workflow, then check
npx tellsweep --explain emoji-log      # what one rule catches and how to fix it
```

`--fix` removes only debris, such as chat preambles and committed tool files. It never rewrites your copy or design.
In a script or CI there's nobody to ask, so it changes nothing unless you add `--yes`.
Every option is in [docs/usage.md](docs/usage.md).

`npx tellsweep --card` sums up a run in a box to share. This is the sample project from the demo after `--fix`:

```
┌──────────────────────────────────────────────────────────────────────┐
│ invoice-bot                                                          │
│ 5 files checked                                                      │
│                                                                      │
│ Grade D      P0 1   P1 3   P2 4                                      │
│                                                                      │
│ P0  elided-code  src/server.js:11                                    │
│ P1  phantom-import  src/server.js:2                                  │
│ P1  placeholder-value  src/server.js:5                               │
│     and 5 more findings                                              │
│                                                                      │
│ The model left gaps in the code. Fix the P0 before you ship.         │
├──────────────────────────────────────────────────────────────────────┤
│ npx tellsweep · github.com/RunTimeAdmin/tellsweep                    │
└──────────────────────────────────────────────────────────────────────┘
```

The grade comes from the P0, P1 and P2 counts ([the table](docs/usage.md#the-grade-card)). `--card-svg card.svg`
writes the card as an image for a README or a pull request.

Useful? A ⭐ on GitHub helps other people find it.

## What it catches

- **AI tool files and leftovers:** committed `.claude/settings.local.json`, `.aider.chat.history.md`, agent session
  reports such as `IMPLEMENTATION_SUMMARY.md`, `.bak` copies and `.env` files.
- **Pasted from a chat:** `Certainly! Here is...`, `I hope this helps!`, ChatGPT citation markers, `As an AI
  language model`.
- **Code leftovers:** `// ... existing code ...`, `// Simulate API call` delays, `YOUR_API_KEY`, imports of packages
  nothing declares, comments written to the chat, and live-looking keys (masked in the report).
- **Prose:** stock phrases, walls of `**Label:**` bullets, emoji headings, em dash clusters.
- **Sites (HTML, CSS, Tailwind and React):** violet gradients, "unlock seamless" hero copy, lorem ipsum, "10x faster",
  plus accessibility and search basics in HTML.
- **Agent and MCP settings:** shared settings that turn off permission prompts for everyone who clones the repo, MCP
  configs with inline keys or unpinned servers, and invisible characters in `CLAUDE.md` and rule files.

[docs/what-it-catches.md](docs/what-it-catches.md) has a line and an example for each rule, and
[docs/rules.md](docs/rules.md) is the full index.

## More checks

These run only when you ask for them:

| Command | What you get |
|---|---|
| `npx tellsweep --preset launch` | A website's pre-launch checks: AI keys shipped to the browser, a 404 page, a sitemap, share images, privacy and terms pages, broken links ([docs/launch.md](docs/launch.md)) |
| `npx tellsweep --preset security` | A first security pass over an app: string-built SQL, open CORS, Supabase tables with RLS off, unverified Stripe webhooks, secrets in logs ([docs/security.md](docs/security.md)) |
| `npx tellsweep audit` | The security pass plus a 16-item audit checklist, with the files to read for each item ([docs/audit.md](docs/audit.md)) |
| `npx tellsweep audit --compliance` | The audit plus six legal-risk items, such as GDPR, CAN-SPAM and COPPA ([docs/audit.md](docs/audit.md#compliance-checklist)) |
| `npx tellsweep audit --readiness` | The audit plus 23 operations items: tests, CI, backups, error tracking, an incident plan ([docs/audit.md](docs/audit.md#readiness-checklist)) |

Add `--format fix-prompt` to any of these and the findings come out as a prompt to paste into Claude Code or Cursor
([docs/usage.md](docs/usage.md#handing-the-findings-to-a-coding-agent)).

To run just one part of the default check, use `--preset agent` (AI leftovers, agent and MCP settings) or
`--preset site` (HTML and CSS).

## Add it to your workflow

### In GitHub Actions

`npx tellsweep init` writes the workflow for you. By hand:

```yaml
- uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
  with:
    fetch-depth: 0      # changed-only compares the pull request with its base branch
- uses: RunTimeAdmin/tellsweep@v0.44.0
  with:
    fail-on: P0         # P1 or P2 to be stricter, none to only annotate
    changed-only: true  # on pull requests, only the lines they change
```

Findings show as annotations on the pull request. For SARIF and code scanning, GitLab, monorepos and adopting it on
an old repo with a baseline, see [docs/usage.md](docs/usage.md#in-github-actions).

### Before each commit

With [pre-commit](https://pre-commit.com), add this to `.pre-commit-config.yaml`. It checks only the lines you
staged:

```yaml
- repo: https://github.com/RunTimeAdmin/tellsweep
  rev: v0.44.0
  hooks:
    - id: tellsweep
```

### Exit codes

| Code | Means |
|---|---|
| 0 | Nothing at the failing level |
| 1 | A finding at or above `--fail-on`: P0 unless you change it, P1 with `--preset security` and `audit` |
| 2 | It couldn't check: a mistake in the command or config, or a folder it can't read |

[docs/stability.md](docs/stability.md) says what stays the same between releases, for scripts that read the report.

## Make it yours

**Share settings.** A `.tellsweeprc.json` at the repository root sets the failing level, paths to skip and rule levels
for local runs, the pre-commit hook and CI ([how](docs/usage.md#sharing-settings-with-your-team)).

**Keep something on purpose.** Add a comment with the rule and your reason:
`/* tellsweep-ok gradient-text: the house neon fade */`. It can also carry an owner and an expiry date
([how](docs/usage.md#keeping-something-on-purpose)).

**Add your own rules.** Put them in a folder of `.mjs` files and pass it with `--rules`
([how](docs/usage.md#your-own-rules)).

## Rewrite the prose it flags

For stock phrases, dash clusters and headings, a skill hands the rewriting to your own coding agent. In Claude Code:

```
/plugin install tellsweep --marketplace runtimeadmin/tellsweep
```

On older versions, run `/plugin marketplace add RunTimeAdmin/tellsweep` and then
`/plugin install tellsweep@tellsweep`. The plugin also has an [audit skill](skills/tellsweep-audit/SKILL.md). For any
other agent, copy [the rewrite skill](skills/tellsweep-rewrite/SKILL.md) into its skills folder or paste it as a prompt.

## Good to know

- Findings are pattern matches you can check, not a score for how likely it is that AI wrote something.
  [docs/precision.md](docs/precision.md) lists the known false alarms.
- The wording rules read English only. Keys, settings, imports, security and the HTML and CSS checks work in any
  language.
- The security and compliance checks are a first pass over your files, not a full audit or legal advice.
- It doesn't search git history for secrets, look up vulnerable dependencies or test a running app.
  [Tools to run next to it](docs/usage.md#tools-to-run-next-to-it) lists what does.

## Add a badge

Checked your repo with tellsweep? Say so in your README:

[![checked with tellsweep](https://img.shields.io/badge/checked%20with-tellsweep-brightgreen)](https://github.com/RunTimeAdmin/tellsweep)

```markdown
[![checked with tellsweep](https://img.shields.io/badge/checked%20with-tellsweep-brightgreen)](https://github.com/RunTimeAdmin/tellsweep)
```

## Contributing

Found a tell it misses, or a false alarm? [Open an issue](https://github.com/RunTimeAdmin/tellsweep/issues). You can
propose a rule without writing code; [CONTRIBUTING.md](CONTRIBUTING.md) explains how. Report security problems
privately, as [SECURITY.md](SECURITY.md) describes. Everyone taking part follows the
[code of conduct](CODE_OF_CONDUCT.md).

## Related tools

- [sbomix](https://github.com/RunTimeAdmin/sbomix) writes SBOMs from your lockfiles and lists the MCP servers your
  agents can call.
- [mcpshield-action](https://github.com/RunTimeAdmin/mcpshield-action) is a GitHub Action that checks only MCP configs,
  and fails a pull request that adds a risky server.

## Credit and license

Made by [RunTimeAdmin](https://github.com/RunTimeAdmin), who works on network, infrastructure and AI agent security.
Consulting and other work: [infrastructureintel.io](https://infrastructureintel.io).

MIT, in [LICENSE](LICENSE). Many rules are adapted from other open-source linters and checklists, each named with its
license in [docs/credits.md](docs/credits.md).
