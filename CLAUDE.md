# Working on tellsweep

tellsweep is a zero-dependency Node.js CLI (Node 22 or later) and a composite GitHub Action. It finds AI slop in
code, docs and websites, and also checks agent settings, app security and launch readiness. Lead with the slop when
you describe it; `test/description.test.mjs` keeps the one-line description the same everywhere. It calls no model
and sends nothing anywhere: keep it that way, and keep `package.json` free of dependencies.

## Where things are

- `tellsweep.mjs`: the CLI entry. `action.yml`: the Action, which runs the same file.
- `src/rules/`: one file per rule, listed in `src/rules/index.mjs`. `src/site.mjs`: the HTML and CSS checks, which
  share one pass over the whole site. `src/presets.mjs`, `src/audit.mjs`, `src/readiness.mjs`,
  `src/compliance.mjs`: presets and the audit sheets.
- `skills/`: the two agent skills. `.claude-plugin/`: makes the repo a Claude Code plugin marketplace for them
  (`/plugin install tellsweep --marketplace runtimeadmin/tellsweep`).
- `bench/`: the false-alarm and catch-rate benchmarks. `docs/`: user docs, including `precision.md` (every known
  false alarm) and `stability.md` (what may change between releases).

## Before you open a PR

Run these and say the results in the PR:

- `node --test` (the catalog test tells you what a new rule is still missing).
- `node tellsweep.mjs . --fail-on P2 --require-reason`: the repo checks itself in CI the same way. A waiver
  (`tellsweep-ok`) needs a reason of three words or more.
- `node scripts/sync-version.mjs --check` if you touched version pins, the pre-commit example or the plugin manifest.
- `claude plugin validate . --strict` if you touched `.claude-plugin/` or `skills/`.
- A line under `## Unreleased` in `CHANGELOG.md` for anything users will notice.

Fill in `.github/pull_request_template.md`. Adding a rule has its own steps in `CONTRIBUTING.md`.

## Rules for rules

- Every rule needs a near miss in its test: a case that looks like the tell and isn't. Before a PR, run it over
  human code written before 2022 and read every hit.
- `node bench/corpus.mjs --check` runs the tell, security and compliance rules over 21 pre-2022 projects and 13
  human web apps (`bench/corpus.json`, `bench/apps.json`). CI fails if a rule fires more often than
  `bench/corpus-results.json` records. That file is from 0.26.0, so to judge a change, compare the output on
  `main` with the output on your branch rather than against the file.
- Other benches to re-run when a rule they cover changes: MalSkills via `bench/skills-benchmark.mjs` (87 of 100
  malicious, 0 of 100 benign), `bench/aeon-fixtures.mjs` (40 of 58 malicious, 0 of 25 benign) and
  `bench/ai-sample.mjs`. The 13 apps have been tuned on; add new held-out apps untouched.
- Clones go to `bench/.cache` or `$TELLSWEEP_BENCH_CACHE`. The first clone of everything takes about 10 minutes;
  after that `corpus.mjs --check` takes under a minute.
- `agent-backdoor` reads a line several ways (whole line, without its trailing comment, without `VAR=value`
  assignments, split at unquoted `;`, `&&`, `||` and `&` with `echo`/`printf` parts dropped) and flags it if any
  reading is a command that doesn't read as documentation. Add readings; don't remove them, so findings only grow.
- `src/time-limit.mjs` stops a rule that spends 10 seconds on one file, and the run exits 2. It is a backstop: a pattern
  that starts over at every character (`[^{}]*\{`, `<!--[\s\S]*?-->`, `\s*` next to `[ \t]*`) still needs rewriting, as
  `parts()` in `src/site.mjs` does. `test/hostile-input.test.mjs` times the worst ones.
- Presets without the site rules still read `.html` and `.css` for file rules that are on (`secret-in-code`,
  `bidi-control-in-code`, `--rules` rules).
- Don't rename a rule id or a `--json` report field. If you must, follow `docs/stability.md`: old ids go in
  `src/renamed.mjs`, report fields go in `tellsweep-report.schema.json`.

## CLI conventions

- An unknown option exits 2, also next to `--list-rules` and `--explain`.
- A value-taking option followed by another option exits 2 ("needs a value after it"). `--output=--json` is how
  to name a file like that.
- `tellsweep init` writes a workflow pinned to a release tag, not a commit SHA, because a release can't name its
  own commit. The generated file carries the `git ls-remote` command to pin it. For a package in a monorepo the
  workflow goes to the top of the checkout, the only place GitHub reads one.

## Releases

- `npm version minor` runs `scripts/sync-version.mjs`, which moves the `@vX.Y.Z` pins in README, docs/usage.md and
  examples, the pre-commit `rev:`, `.claude-plugin/plugin.json`'s version and the CHANGELOG heading. Then
  `git push --follow-tags`; `.github/workflows/release.yml` publishes to npm with provenance and creates the
  GitHub Release.
- GitHub Marketplace: the Action is listed by ticking "Publish this Action to the GitHub Marketplace" on a
  release, in the browser, with two-factor auth. Releases the workflow creates through the API probably don't move
  the listing, so tick it on each release.

## Writing

- Don't put people's names in PRs, commits, docs or comments. Say "the checklist", "the maintainer" and so on.
- No em dashes, and nothing the repo's own prose rules would flag: the self-scan runs on README, docs and this file.
- Keep generated launch material that quotes sample tells (social cards, demo pages) out of the repo, or the
  self-scan fails on it.
