# Contributing

tellsweep gets better one tell at a time. If you've spotted something that gives away AI-made work (a phrase, a
layout habit, a file a tool left behind), it belongs here.

## Propose a tell

You don't need to write code. Open an issue with the **Propose a tell** form and give:

- what the tell is, in one sentence
- a real example (a snippet, a link, a screenshot)
- a near miss: something that looks like it but is fine, so the rule doesn't cry wolf
- how sure you are it comes from AI tools rather than plain habit

The near miss matters most. A rule that flags human work gets switched off, and then it catches nothing.

## Add a rule

There are two kinds of check.

**HTML and CSS checks** live in `src/site.mjs`. They share one pass over the whole site (custom properties
resolved, site-wide answers such as "is there a `:focus-visible` style anywhere"), so they sit together. Add one
there only if it needs that shared view.

**Every other check** is one file in `src/rules/`, named after the rule. Copy this, fill it in, and add it to
`src/rules/index.mjs`:

```js
// src/rules/chat-apology.mjs
import { PROSE, wordsOf, hits } from '../text.mjs';

export default {
  id: 'chat-apology',                  // two or more lowercase words joined by hyphens
  severity: 'P1',                      // P0 must fix, P1 should fix, P2 nice to fix
  category: 'chat',                    // chat, tool-files, secrets, mcp, agent, code or prose
  since: '0.8.0',                      // the next release: the first one that will have the rule
  what: 'A chatbot apology left in the text ("I apologize for the confusion").',
  fix: 'Delete it.',
  files: PROSE,                        // which file paths it reads (a regular expression)
  check(file) {                        // file is { path, text }; return [{ at, snippet }]
    // at: where the match starts in file.text, for the line number
    return hits(wordsOf(file), /\bI apologi[sz]e for (?:the|any) (?:confusion|oversight)\b/gi);
  },
};
```

```js
// src/rules/index.mjs
import chatApology from './chat-apology.mjs';
export default [
  // ...the rules already there
  chatApology,
];
```

`src/text.mjs` has helpers most rules want: `proseOf(text)` blanks code blocks and inline code out of Markdown,
`commentLines(path, text)` gives the comments of a code file one line at a time, `wordsOf(file)` gives whichever of
the two fits the file, and `hits(pieces, pattern)` turns regex matches into findings. Two optional flags:
`dotfiles: true` lets the rule see files inside dot folders (where tools keep their state), and `pathOnly: true`
says the rule needs only the path, so the file is not read. `untracks: true` tells `--fix` to untrack a
committed file the rule reports rather than edit it. `check` also gets a second argument, `{ files }`: every file the run read, for a rule that
has to compare files (a module against the `package.json` that should declare it).

Then:

1. Add a test in `test/` with at least one case it catches and one near miss it leaves alone. Name the rule in
   quotes (`'chat-apology'`) so the catalog test can find it. Before you open the PR, run the rule over a few
   repos written before 2022 and read every hit: each one is a false positive to fix.
2. Add a row for it to the rule table in `docs/what-it-catches.md`.
3. Run `node scripts/make-schema.mjs` and `node scripts/make-rule-index.mjs`, so `.tellsweeprc.schema.json` and
   [docs/rules.md](docs/rules.md) know the new rule, then run `node --test`. The catalog test fails if the rule is malformed, missing from `index.mjs`, `docs/what-it-catches.md` or the
   tests, so it tells you what's left.

### Renaming a rule or a report field

Don't, if you can help it: ids end up in waivers, configs, baselines and code-scanning history. When it has to
happen, add the old id to `src/renamed.mjs` (it keeps working for at least three minor releases), list it under
Changed in the CHANGELOG, and never give the old id to another rule. A field in the `--json` report is only added,
never renamed or removed without a release that keeps both; add it to `tellsweep-report.schema.json` or
`test/stability.test.mjs` fails. [docs/stability.md](docs/stability.md) has the whole policy.

### Picking a severity

- **P0**: nobody would ship it on purpose: lorem ipsum, a pasted chat preamble, a stray API key, the default
  Tailwind indigo. It fails the run.
- **P1**: almost always a tell or a real problem, but a person might have a reason.
- **P2**: a habit worth a second look. Fine on its own; telling in a crowd.

### Rules of thumb

- Report what you saw, with a snippet. A person should be able to judge each finding without opening the file.
- Prefer missing a tell to flagging human work.
- No dependencies. tellsweep runs on plain Node 22 or later and should stay that way.
- If the rule adapts someone else's list or code, say so in `docs/credits.md` and put their license in
  `LICENSES/`.
- Docs here get the same scan as code. CI runs tellsweep on this repository at `--fail-on P2`, so a README change
  full of `**Label:**` bullets or em dashes fails like any other finding. Run `node tellsweep.mjs . --fail-on P2`
  before you push.

## Prove it on real code

Two checks keep the rule set honest ([docs/evidence.md](docs/evidence.md)):

- Add a sample: `bench/samples/<rule-id>/before/...` with the tell and `after/...` as a person would ship it, plus
  an entry in `bench/samples/manifest.json` (`"fix": true` when `--fix` should turn before into after exactly).
  `node bench/samples.mjs` prints the table; `node --test` runs it too.
- Run `node bench/corpus.mjs --check`. It runs tellsweep over pre-2022 releases of human projects and fails if any
  tell rule fires more often than `bench/corpus-results.json` records. A new rule should add no hits there. If it
  adds one that is a real problem rather than a false alarm, say so in the pull request and rerun with `--write`.
  Then update the rule's row in `docs/precision.md`. A false alarm you can't fix without losing AI-side hits goes
  under "Known false alarms we kept" there, with what you tried.
- Run `node bench/ai-sample.mjs` (after the corpus has cloned) to see how often the rule fires on 200 AI-built
  repos (`--release 0.40.0` measures that npm release instead of your checkout). A tell rule that fires on none of them needs other evidence in the pull request, such as a code search.
  Rerun with `--write` to update `bench/ai-sample-results.json`, and update `docs/ai-sample.md` to match.

## A rule only your team needs

If a rule fits your codebase but not everyone's, keep it in your own repository and load it with
`--rules <folder>`. It's written exactly like a rule here, but `category` and `since` can be left out. Ids must not
clash with the built-in ones.

## Changelog

Add a line under `## Unreleased` in `CHANGELOG.md` for each change a user will notice: a new rule, a new flag, a
rule that fires less or more. Say it in plain words. When a release is cut, `npm version` turns that heading into the
release's own.

## Waivers

A `tellsweep-ok <rule>: <why>` comment keeps a finding on purpose (see [docs/usage.md](docs/usage.md#keeping-something-on-purpose)). The engine applies waivers for
every rule, so a rule's `check()` never has to look for them. Give the reason in three words or more: projects that
run with `--require-reason` treat a bare waiver as keeping nothing. That includes this repository's own files, which
CI checks with `--require-reason`. Test files full of examples can use `tellsweep-ok-file <rules>: <why>` once at the top.

## Removing debris

Some findings are pure leftovers, like a pasted chat preamble or a tool's scratch file. A rule may offer a
`remove(file, keep)` method that returns `{ text, count }`: the cleaned text and how many things it removed.
`keep(offset)` is true where a `tellsweep-ok` comment protects that spot, so skip those. `src/text.mjs` has
`dropLines(text, offsets)` (removes whole lines) and `onlyCommentLine(text, offset)` (true when a comment has the
line to itself, so dropping the line can't touch code). See `prompt-echo-comment.mjs` for a short one.

tellsweep only ever removes debris. It never rewrites copy or design, because those calls belong to a person.
That's why `emoji-log` and `md-emoji-heading` have no `remove()`: taking an emoji out changes what people read.
Committed files are never deleted either: `--fix` untracks `ai-tool-file` and `committed-env-file` hits and adds
them to `.gitignore`. Every `remove()` needs a test that shows what it removes and what it leaves alone.

## Cutting a release (maintainers)

`npm version minor` (or `patch`) bumps `package.json`, runs `scripts/sync-version.mjs` so the README,
`docs/usage.md` and `examples/tellsweep.yml` pin the new tag and CHANGELOG.md's Unreleased section gets the
version, then commits and tags. Push with `git push --follow-tags`, run `npm publish`, and create the GitHub release
for the tag. `test/version.test.mjs` fails if the pins and `package.json` ever disagree.

## How it's laid out

- `tellsweep.mjs`: the command line. It finds the files, runs the checks and prints the report.
- `src/site.mjs`: the HTML and CSS checks, which share one pass over the whole site.
- `src/rules/`: every other check, one file per rule, listed in `src/rules/index.mjs`.
- `src/text.mjs`: helpers the rules share for reading prose and code comments.
- `src/mcp.mjs`: which files are MCP server configs, and the servers each one starts. `src/toml.mjs` reads the one that is TOML (Codex).
- `src/engine.mjs`: runs both kinds and merges the findings.
- `src/waivers.mjs`: reads `tellsweep-ok` comments.
- `src/config.mjs`: reads and checks `.tellsweeprc.json`, and the path patterns it shares with `.tellsweepignore`.
- `src/report-formats.mjs`: SARIF output and the baseline file.
- `src/fix-prompt.mjs`: `--format fix-prompt`, the findings as a prompt for a coding agent.
- `action.yml` and `.pre-commit-hooks.yaml`: the GitHub Action and the pre-commit hook.
- `bench/`: the before-and-after samples, the human-code corpus check and the AI-built sample (see How well it works).
- `scripts/sync-version.mjs`: keeps the version in the README and docs/usage.md examples in step on `npm version`.
- `scripts/make-schema.mjs` and `scripts/make-rule-index.mjs`: write `.tellsweeprc.schema.json` and `docs/rules.md`
  from the rule catalog (tests fail when either is out of date).
- `test/`: a test for every rule, plus a catalog test that fails when a rule is malformed, unlisted, untested or
  missing from the table in `docs/what-it-catches.md`.
