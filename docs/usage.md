# Using tellsweep

Every option, CI setup, shared settings, your own rules and waivers. The [README](https://github.com/RunTimeAdmin/tellsweep/blob/main/README.md) has the short version.

<!-- tellsweep-ok-file chat-preamble chat-signoff: the examples quote what the rules catch -->

## Options

| Option | What it does |
|---|---|
| `--fix` | Shows every change it would make, as a diff, and asks yes or no before it makes any. With several folders or files it asks for each. With nobody to ask (CI, a hook, a pipe, an agent's shell) it shows the changes, makes none and exits 2, unless you add `--yes`. It removes debris: chat preambles and sign-off lines, ChatGPT citation markers, comments written to the chat, box-drawing banners (the section name stays). Committed AI-tool, backup (`.bak`, `.orig`) and `.env` files are untracked and added to `.gitignore`, never deleted. Copy and design are never touched. A chat opener goes only when it announces what follows (`Sure! Here is...`), and a citation marker only in the text and links of documents and HTML pages, not in their code: the rest are reported and left for you. A file that isn't UTF-8 is left alone, since writing it back would damage its other characters, and so is one git refuses to untrack: the report says why. A `.gitignore` that is a symbolic link is left alone, since writing through it would change a file outside the repository |
| `--yes` | With `--fix`: make the changes without asking. For a script |
| `--dry-run` | With `--fix`: say what would change, change nothing, ask nothing |
| `--diff` | With `--fix`: also show each change as a unified diff (`--- a/`, `+++ b/`, `@@` hunks), before the report, `.gitignore` lines included. `--fix --dry-run --diff` shows the patch and writes nothing. A file's diff stops at 200 lines and says so. With `--format json` each target gets `diffs: [{ file, diff, truncated }]` |
| `--fail-on P0\|P1\|P2\|none` | Exit 1 on a finding at this level or worse. Default `P0`; `P1` with `--preset security` and `tellsweep audit` |
| `--preset agent\|site\|launch\|security\|compliance` | Run one part of tellsweep. `agent`: pasted chat, AI tool and backup files, keys, MCP and agent settings, code leftovers. `site`: the HTML and CSS checks. `launch`: a website's pre-launch checklist ([launch.md](launch.md)). `security`: an app security pass ([security.md](security.md)). `compliance`: Google Fonts from Google, session replay that records typing, marketing email with no unsubscribe link ([audit.md](audit.md#compliance-checklist); fails on P2). Default: everything but the app security and compliance rules, which only those presets (or naming one in the config) turn on |
| `--compliance` | With `tellsweep audit` only: add the compliance rules and print the six-item compliance checklist after the audit sheet ([audit.md](audit.md#compliance-checklist)). Engineering triage, not legal advice |
| `--readiness` | With `tellsweep audit` only: print a 23-item operations checklist (tests, e2e, CI, dependency updates, error tracking, a health check, account deletion, migrations, foreign-key indexes, staging, backups, load tests, threat model, invariants, fuzz tests, automated PR review, incident plan, key list, admin access, package install delay, pinned Actions, secret scanning, AI spending cap), each found, missing, by hand or not applicable, with the file that shows it ([audit.md](audit.md#readiness-checklist)). Adds no rules and changes no exit code |
| `--format text\|json\|github\|sarif\|junit\|markdown\|fix-prompt` | `github` prints annotations that show on a pull request's lines. `sarif` is for GitHub code scanning and other dashboards. `junit` is the test-report XML that GitLab, Jenkins, Azure Pipelines and CircleCI show: a finding at the `--fail-on` level is a failed test, one below it passes with its text attached. `markdown` is a summary for a person: counts by level, the rules found, the first 20 findings and, with `--baseline`, how many are new. `--json` is short for `--format json`. `fix-prompt` is a prompt to paste into Claude Code or Cursor; see [Handing the findings to a coding agent](#handing-the-findings-to-a-coding-agent) |
| `--card` | Print a grade card instead of the report: a letter from A+ to F, the counts and the three worst findings. See [The grade card](#the-grade-card) |
| `--card-svg <file>` | Also write the card as an `.svg` file, whatever `--format` prints |
| `--summary-output <file>` | Also add the Markdown summary to a file, whatever `--format` prints. It appends, the way GitHub expects `$GITHUB_STEP_SUMMARY` to be written, so `--format github --summary-output "$GITHUB_STEP_SUMMARY"` gives annotations and a job summary from one run |
| `--changed <ref>` | Report only lines changed since a branch, tag or commit (from where it forked off), plus uncommitted work and new files. The way to adopt tellsweep on an old repository without a wall of findings |
| `--write-baseline <file>` | Record today's findings in a baseline file, all but P0. Commit it |
| `--baseline <file>` | Leave out findings the baseline already has, so CI fails only on new ones. Findings match by rule, file and text, not line number, so moving code around doesn't make them new. P0 findings always show. Run with the same path you wrote the baseline with |
| `--output <file>` | Write the report to a file instead of the screen, in whichever `--format` you chose. Saves fighting with shell redirection on Windows |
| `--max-file-size <MB>` | Skip files bigger than this. The default is 2 MB for HTML and CSS, and a page skipped that way is named on stderr so it doesn't pass unnoticed; other files over 1 MB are taken to be generated and skipped quietly, unless you named the file on the command line, in which case it says so too. Raise it for a page that really is that big |
| `--max-warnings <n>` | Also exit 1 when more than `n` findings sit below the `--fail-on` level (with `--fail-on none`, every finding counts). Set it to today's count and lower it as you clean up, so the number can only go down |
| `--config <file>` / `--no-config` | Read settings from another file than `./.tellsweeprc.json`, or from none. See [Sharing settings](#sharing-settings-with-your-team) |
| `--quiet` (`-q`) | Only the findings: no headers, counts or "What they mean" |
| `--stats` | How long each rule took, how many files it read and how many findings it made, slowest first. In JSON each target gets a `stats` object; with `github`, `sarif` or `junit` the table goes to stderr |
| `--stdin --stdin-filename <path>` | Check text piped in instead of files on disk, for editors and other tools. The path (it needn't exist) decides which rules read it and which `.tellsweeprc.json` overrides apply: `cat draft.md \| tellsweep --stdin --stdin-filename docs/draft.md` |
| `--no-waivers` / `--no-ignore-file` | Count findings a `tellsweep-ok` comment would keep, and don't read `.tellsweepignore`. For a gate on code you didn't write; see [What a pull request can change](#what-a-pull-request-can-change-about-its-own-check) |
| `--list-rules` | Every rule with its severity, category and what it catches. `--category mcp` (or `chat`, `tool-files`, `secrets`, `agent`, `code`, `prose`, `site`, `waivers`) lists one kind. `--format json` adds whether `--fix` handles it, the release that added it and a docs link |
| `--list-waivers` | Every `tellsweep-ok` waiver in the folders, with its file, line, rules, reason, `owner=`, `expires=` and whether it has expired. `--format json` for a script. It checks nothing else and exits 0; to fail CI on a lapsed waiver, set `"rules": { "waiver-expired": "P0" }` in `.tellsweeprc.json`. See [Keeping something on purpose](#keeping-something-on-purpose) |
| `--explain <rule>` | What one rule catches, how to fix it, what `--fix` does with it, and its entry in [docs/rules.md](rules.md) |
| `--staged` | Report only what the next commit adds: staged lines, read from git's index. For a pre-commit hook; see [Before each commit](#before-each-commit) |
| `--require-reason` | For strict CI: a `tellsweep-ok` waiver keeps a finding only when it says why, in three words or more. One that doesn't keeps nothing and is reported as `waiver-no-reason` (P1). See [Keeping something on purpose](#keeping-something-on-purpose) |

Exit code 1 when a finding reaches the `--fail-on` level (or there are more than `--max-warnings`), 2 when it
couldn't check (a usage mistake, a path that doesn't exist, a bad config file, a folder it has no permission to
read, a file that keeps one rule busy for more than 10 seconds, or a `--fix` with changes to make and nobody to ask), 0 otherwise, so it can gate a deploy or a CI step.

The `--json` report's shape is in [tellsweep-report.schema.json](https://github.com/RunTimeAdmin/tellsweep/blob/main/tellsweep-report.schema.json), which ships with
the package. What a release may and may not change (report fields, rule ids and renames, exit codes, fingerprints)
is in [stability.md](stability.md).
`--version` prints the version. Files saved on Windows (CRLF line ends, a byte-order mark) read the same as any
other, and `--fix` keeps them that way. Run the tests with `node --test`.

## The grade card

`npx tellsweep --card` sums up a run in a box you can screenshot:

```
┌──────────────────────────────────────────────────────────────────────┐
│ my-shop                                                              │
│ 4 files checked                                                      │
│                                                                      │
│ Grade D      P0 2   P1 2   P2 1                                      │
│                                                                      │
│ P0  chat-preamble  README.md:1                                       │
│     "Certainly! Here's the updated README for your project:"         │
│ P0  elided-code  src/server.js:1                                     │
│ P1  placeholder-value  src/server.js:2                               │
│     and 2 more findings                                              │
│                                                                      │
│ Part of the chat got committed. Fix the P0s before you ship.         │
├──────────────────────────────────────────────────────────────────────┤
│ npx tellsweep · github.com/RunTimeAdmin/tellsweep                    │
└──────────────────────────────────────────────────────────────────────┘
```

The grade is worked out from the counts and nothing else:

| Grade | When |
|---|---|
| A+ | Nothing found |
| A | No P0 or P1, 1 to 10 P2 |
| B | No P0, and 1 to 5 P1 or more than 10 P2 |
| C | No P0, more than 5 P1 |
| D | 1 or 2 P0 |
| F | 3 or more P0 |

It says how much tellsweep found to fix, not how likely it is that AI wrote the project. The size of the project
doesn't count, and a rule you turned off or a finding you waived doesn't either. A run that looks at only part of the
project (`--preset`, `--changed`, `--staged`, `--baseline`) says so on the card.

The card is for showing to other people, so it leaves things out. It has the folder's name and not the path to it, and
it quotes only pasted chat and prose, with keys masked. Other findings show the rule and the place, which still tells a
reader where a problem is: fix a security finding before you post its card.

`npx tellsweep --card-svg card.svg` writes the same card as an image for a README or a pull request. The file holds no
scripts, links or outside fonts. The name has to end in `.svg`, and tellsweep won't write it through a symbolic link.
The exit code is the same with or without a card.

## In GitHub Actions

```yaml
- uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
  with:
    fetch-depth: 0      # changed-only compares the pull request with its base branch
- uses: RunTimeAdmin/tellsweep@v0.44.0
  with:
    path: .
    fail-on: P0         # P1 or P2 to be stricter, none to only annotate
    changed-only: true  # on pull requests, only the lines they change
    # baseline: .tellsweep-baseline.json   # or: fail only on findings that aren't in this file
    # max-warnings: 20                      # also fail past this many findings below fail-on
    # config: packages/web/.tellsweeprc.json # a config other than the one at the repository root
    # preset: agent                          # only AI leftovers, agent and MCP settings; or site, launch, security
    # summary: true                          # also a Markdown summary on the job's summary page
```

The Action runs on the runner's own Node (22 or later; GitHub's hosted runners have it). On a self-hosted runner
without Node, add `actions/setup-node` first.

Leave `fail-on` out to use the `failOn` in your `.tellsweeprc.json` (or P0 if there is none). With
`preset: security` the default is P1 instead, since every app security rule is P1 or P2 and a P0 gate would pass
them all; set `fail-on: P0` to keep the old behavior. In a monorepo, run
the step once per package, with that package's folder as `path` and its own file as `config`; paths in a config
file are read from the folder it sits in. `tellsweep init packages/api` sets that up: the config goes in the package,
and a workflow for it, `tellsweep-packages-api.yml`, in the `.github/workflows` at the top of the checkout.

`summary: true` adds a summary to the run's summary page (`$GITHUB_STEP_SUMMARY`): the counts by level, a table of
the rules found, the first 20 findings and, with a baseline, how many are new. The annotations still show as
before. Snippets and file names are printed as code, so a pull request can't put links or images on that page
through a file it adds.

`changed-only` and `baseline` are two ways to adopt tellsweep on an old repository. `changed-only` looks at the
lines a pull request touches. A baseline looks at the whole repo but forgives what was there when you wrote it,
which also covers whole-file findings such as committed tool files.

To pin the Action to a commit rather than a tag, use the commit the release tag points to
(`git ls-remote https://github.com/RunTimeAdmin/tellsweep refs/tags/v0.21.0`) and keep the tag in a comment:
`uses: RunTimeAdmin/tellsweep@<commit> # v0.21.0`. A tag can be moved; a commit can't.

### What a pull request can change about its own check

tellsweep reads its settings from the repository it checks, so a pull request can change them: a
`.tellsweeprc.json` that turns a rule off or ignores a folder, a `.tellsweepignore` line, a new baseline file, or a
`tellsweep-ok` comment above the finding. `--require-reason` only asks a waiver to say why; it doesn't make anyone
approve it. That is how most linters work, but it matters when the check is a gate on code you didn't write.

Two ways to keep the gate in your hands:

- Set `no-config: true` on the Action and give the settings you need as inputs. The pull request's
  `.tellsweeprc.json` is then ignored. `.tellsweepignore` and waivers still count, unless you also set
  `no-ignore-file: true` and `no-waivers: true` (`--no-ignore-file` and `--no-waivers` on the command line). With
  `no-waivers`, waivers you accepted earlier stop counting too, so pair it with `changed-only: true` or a baseline
  kept under CODEOWNERS. With all three, what is still skipped is what tellsweep never reads: `vendor/` and
  `third_party/` folders, `node_modules`, a Python environment's `site-packages`, minified scripts, and files over the size cap.
- Or keep the config and list `.tellsweeprc.json`, `.tellsweepignore` and your baseline file in CODEOWNERS, with
  branch protection that requires a code owner's review, so a change to them needs your approval.

Either way, read new `tellsweep-ok` comments in review the way you would read a disabled test. P0 findings are
never hidden by a baseline.

For GitHub code scanning, have the Action write SARIF and upload it. The upload step needs `security-events: write`
in the job's `permissions`:

```yaml
- uses: RunTimeAdmin/tellsweep@v0.44.0
  with:
    format: sarif          # these two inputs need the release after 0.38.0
    output: tellsweep.sarif
- uses: github/codeql-action/upload-sarif@v4
  if: always()             # upload the findings when they fail the step above, too
  with:
    sarif_file: tellsweep.sarif
```

`format` takes anything `--format` does, and `max-file-size` is `--max-file-size`. Outside the Action,
`npx tellsweep . --format sarif --output tellsweep.sarif` writes the same file.

Findings show as annotations on the pull request. A full workflow is in
[examples/tellsweep.yml](https://github.com/RunTimeAdmin/tellsweep/blob/main/examples/tellsweep.yml).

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

## Sharing settings with your team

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

## Your own rules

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

## Before each commit

`--staged` checks only what the next commit adds: the lines you staged with `git add`, read from git's index
rather than the working copy. With [pre-commit](https://pre-commit.com), add this to `.pre-commit-config.yaml`:

```yaml
- repo: https://github.com/RunTimeAdmin/tellsweep
  rev: v0.44.0           # --staged needs 0.7.0 or later
  hooks:
    - id: tellsweep
      # args: [--fail-on, P1]   # stricter than the default P0
```

Without pre-commit, put this in `.git/hooks/pre-commit` and make it executable (`chmod +x`):

```sh
#!/bin/sh
exec npx --yes tellsweep . --staged
```

## What it reads

It reads every `.html`, `.htm` and `.css` file under the folder (skipping dot folders, `node_modules` and
`*.min.css`), including `<style>` blocks and `style=""` attributes. CSS custom properties are resolved, so
`letter-spacing: var(--track)` is judged by what `--track` holds. Copy that a script writes into the page is not
checked, and neither is CSS that a build generates from classes at run time.

It also reads the Tailwind class lists in `.jsx`, `.tsx`, `.vue`, `.svelte` and `.astro` components and in HTML:
`class="..."`, `className="..."` or ``className={`...`}``, Vue's `:class`, and the strings passed to `cn()`,
`clsx()`, `cva()` and `twMerge()`. Variant prefixes (`hover:`, `md:`, `dark:`) are ignored, except that `hover-scale`
looks for `hover:`. Eight look rules run on a class list: `purple-gradient` (`bg-gradient-to-r from-purple-600
to-indigo-600`), `trust-gradient`, `gradient-text` (a gradient with `bg-clip-text`), `left-accent-card` (`rounded-lg
border-l-4 border-blue-500`), `glow-shadow` (`shadow-indigo-500/50`), `transition-all` (once a file), `hover-scale`
(`hover:scale-105` or `hover:-translate-y-1` on something that isn't a button) and `decorative-pulse`
(`animate-pulse`, `animate-ping` or `animate-bounce`, unless the element or file says skeleton, loading, spinner,
progress, pending or `aria-busy`). `few-weights` counts the `font-*` weight utilities too. `ai-default-indigo` doesn't, because `bg-indigo-600` was Tailwind UI's own default and
human-built Tailwind apps use it all the time. A class built at run time (`` `from-${color}-500` ``) isn't seen.

In React components (`.jsx`, `.tsx`) it also reads the words a reader sees: the text between JSX tags (without the
`{expressions}`) and `alt`, `title`, `aria-label` and `placeholder` strings. The copy rules run on them
(`slop-copy`, `filler-copy`, `invented-metric`, `unverified-claim`, `fake-urgency`, `proof-claim`), and so does
`emoji-icon` on a heading, button, list item or `*icon*` element. Inline `style={ { background: '...' } }` objects
are checked for `purple-gradient` and `trust-gradient`. Tests, stories and fixtures (`*.test.tsx`, `*.stories.tsx`,
`__tests__/`, `fixtures/`) are skipped, since sample copy belongs there. It reads JSX with patterns, not a parser,
so copy kept in a variable or built in a loop isn't seen. A waiver in JSX is a comment like any other:
`{/* tellsweep-ok slop-copy: a real door is unlocked here */}`.

Point it at the source folder, not a build output next to it, or each finding shows up twice.

It also reads Markdown and text files (the prose, not code blocks) and the comments in code files (JavaScript,
TypeScript, Python, Go, Rust, Java, C, Ruby, shell and more). In a git checkout it skips whatever `.gitignore`
leaves out, plus minified scripts and anything over 1 MB. Dot folders are read only by the rules that need them
(tool files, MCP server configs, agent settings such as `.claude/settings.json`, `.codex/config.toml`,
`.vscode/settings.json` and `.cursor/cli.json`, keys and placeholders in `.env` or CI config). Symlinks are never followed. To skip paths such as test fixtures that are full
of tells on purpose, list them in a `.tellsweepignore` at the folder's root, one per line (`fixtures/`,
`**/*.snap`), or under `ignore` in [`.tellsweeprc.json`](#sharing-settings-with-your-team).

## Keeping something on purpose

To keep something on purpose, put a comment holding `tellsweep-ok <rule>: <why>` (one or more rule names, then the
reason) on the finding's line or the line above it, or `tellsweep-ok-file <rule>: <why>` anywhere in a file to pass
those rules in the whole file (for a document that lists tells on purpose): `/* tellsweep-ok gradient-text: the house neon fade */`
in CSS, `<!-- tellsweep-ok slop-copy: a real door is unlocked here -->` in HTML. It passes only the rules it names. The
older `deslop-ok` spelling still works. In JSON, which has no comments, a string does the job (`"//": "tellsweep-ok-file mcp-unpinned-server: tracks our own beta"`). In code, CSS and HTML the waiver has to sit in a comment (in HTML, a template
comment such as `{# #}` or one in a `<script>` or `<style>` counts too): one inside a string keeps nothing, since a
reviewer reads a string as data. In Markdown, one in inline code is an example and keeps nothing. One in a code block
can keep the line it is on and the next, such as a sample key, but not the whole file.

The reason is optional by default. With `--require-reason` (or `require-reason: true` in the Action, or `"requireReason": true` in `.tellsweeprc.json`) a waiver keeps
a finding only when its reason runs to three words or more, so a reviewer can see why the rule was switched off.
A bare waiver then keeps nothing and is a `waiver-no-reason` finding (P1) of its own. A file of tests about
waivers can say so: `tellsweep-ok-file waiver-no-reason: tests of bare waivers`.

### Owners and dates

A waiver can end with who owns it and when to look at it again, so a "for now" doesn't become forever:

```js
// tellsweep-ok sql-string-built: legacy admin report, table names only; owner=@data-team expires=2027-03-31
```

Both are optional and can come in either order after the reason. `owner=` is any text without spaces: a handle, a
team, an email. `expires=` is a date, `YYYY-MM-DD`. The waiver works through that day (in UTC); after it, the
waiver keeps nothing, the finding it held is back, and the waiver line is a `waiver-expired` finding (P1) of its
own, with or without `--require-reason`. A date tellsweep can't read (`expires=soon`, `2027-02-30`) counts as
passed, so a typo can't keep a finding forever. The fields aren't part of the reason: `ok; owner=@me` is still a
one-word reason to `--require-reason`.

`tellsweep --list-waivers` lists them all, with the owner, the date and whether it has passed; `--format json`
gives the same as a list of `{ file, line, scope, rules, reason, owner, expires, status }`. Run it before a
release, or diff its output in review to see which waivers a pull request adds.

Each finding has a file, a line and a snippet. The checks are pattern matches, so read the snippet before you
change anything: "the door is unlocked" in a bar's opening hours is not marketing copy.

## Handing the findings to a coding agent

```sh
npx tellsweep --preset launch --format fix-prompt
```

prints the findings as a prompt: ground rules, then each rule once with what it means and how to fix it, and a checklist
of every place it was found, worst first. Paste it into Claude Code or Cursor, or save it with `--output fix.md`. It
lists 200 findings at most and says how many are left. The exit code is the same as in any other format.

The prompt is read by something that follows instructions, and part of it comes from the code that was checked, so:

- File names and snippets are always in code spans, and the prompt tells the agent to treat them as data. Invisible and
  reordering characters are written out (`\u{200b}`). This makes a planted instruction easy to spot; it can't promise
  that an agent never follows one. On code you don't trust, read the prompt before you paste it.
- Text from the agent rules (`agent-backdoor`, `hidden-instruction-char` and the like) is left out, since it was reported
  for trying to steer an agent. The file and line are there.
- Keys are masked, as in every report, and the agent is told not to print or commit a secret.
- The agent is told to ask before it deletes files, adds packages or touches anything outside the repository, and not to
  silence a finding with a waiver. Rotating a key is still yours to do.

## Tools to run next to it

tellsweep reads files as they are now and sends nothing anywhere. It doesn't do these, so pair it with a tool that
does: secrets in git history (Gitleaks, TruffleHog), vulnerable dependencies (OSV-Scanner, `npm audit`), code
security (Semgrep, CodeQL), testing a running app the way an attacker would (Strix), live security headers and TLS (MDN Observatory, SSL Labs), rendered-page checks
(Lighthouse, axe), unused files and dependencies (Knip), copy-pasted code (jscpd), a full audit of agent hooks,
skills and MCP tool descriptions (agent-config-audit, Snyk Agent Scan), and AI trailers or bot authors in commit
history (AI Commit Check to report them, Git Repo Cleaner to rewrite them).

For grammar, spelling and wordy phrasing in the same docs and comments, run [Harper](https://github.com/Automattic/harper)
next to it: tellsweep finds the tells, Harper fixes the grammar.
