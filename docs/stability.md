# What stays stable between releases

tellsweep runs in CI, and CI keeps things: baselines, waivers in the code, `.tellsweeprc.json` levels, SARIF history in
code scanning, scripts that read `--json`. A release that renames a field or a rule quietly breaks all of those. This
page says what a release may change and what it may not. The tests in `test/stability.test.mjs` hold the code to it.

tellsweep is still 0.x, so this is a promise about how changes are made, not a promise that nothing changes.

## Rule ids

- **An id is never reused.** Once a rule has shipped under an id, no other rule gets that id, even after the first
  one is removed.
- **A rename keeps the old id working for at least three minor releases.** The old id goes into `src/renamed.mjs`
  with the new id and the release that renamed it. Until it is taken out:
  - a `tellsweep-ok old-id` waiver keeps the finding, as it did before;
  - `"old-id": "off"` in `.tellsweeprc.json` (in `rules` or an override) still sets the level, and the schema still
    accepts it; when a config names both ids, the new one wins;
  - a baseline written before the rename still knows the finding, because its fingerprint under the old id is tried
    too;
  - `tellsweep --explain old-id` says what it was renamed to and explains the new one.
  The CHANGELOG entry for that release lists the rename under **Changed**, with both ids.
- **SARIF results carry the id the rule has now.** Code scanning will show the old alerts as fixed and the same
  findings as new under the new id. That is the one place a rename is visible; it is why ids are renamed rarely.
- **Removing a rule** is listed under **Removed** in the CHANGELOG. A `.tellsweeprc.json` that still names it stops
  the run with exit 2 and says which rule, so the config can't go quiet without anyone noticing. A waiver that names
  it keeps nothing, since there is nothing left to keep.

No rule has been renamed so far.

## Severity and what a rule catches

A rule may get more careful (fewer findings) or move between P0, P1 and P2 in a minor release; each change is in the
CHANGELOG. One rule can rate its findings differently: `agent-permission-bypass` is P1, and P2 for a setting that
current versions of the tool ignore. A level set in `.tellsweeprc.json` applies to all of a rule's findings.

A rule that starts finding more on human code fails `node bench/corpus.mjs --check` in CI first, so a
release that makes a rule noisier on the benchmark can't ship by accident. New rules are new findings: pin the
version in CI (`npx tellsweep@0.26.0`, or the Action at a tag) and upgrade on purpose. New app security and
compliance rules are off by default and arrive only through `--preset security`, `--preset compliance` and
`tellsweep audit`.

## The `--json` report

The shape is described by [tellsweep-report.schema.json](https://github.com/RunTimeAdmin/tellsweep/blob/main/tellsweep-report.schema.json) (JSON Schema, draft-07),
which ships in the npm package.

- **Fields are only added.** A field is not renamed or removed, and its type does not change, without one release
  that keeps the old field next to the new one and says so in the CHANGELOG.
- **Read what you know, ignore the rest.** A new release may add fields to the report, to a target or to a finding.
  The schema does not forbid unknown properties, so a strict validator built from it keeps passing after an upgrade.
- **Match on `id`, `file` and `line`, not on `snippet`.** The snippet is for a person; its wording, clipping and
  masking can change in any release.
- `file` is `null` for a finding about the project as a whole, and `line` is `null` for one about a whole file or
  folder. Paths use forward slashes on every OS.

The test suite checks every field tellsweep prints against the schema, in plain, `--fix --diff`, `--baseline`,
`--stats` and `--stdin` runs, so a field can't be added to the report without being documented there.

## Exit codes

`0` nothing at or above `--fail-on` (and no more than `--max-warnings` below it), `1` there is, `2` tellsweep could
not finish: a bad flag, a config it can't read, a target that isn't there, a file made to hold a rule up, a `--fix`
with nobody to ask. These do not change.

## What `--fix` may write

`--fix` changes nothing on its own say-so. A person answers yes after seeing every change, or a script passes `--yes`.
A release may change what counts as debris, and says so in the CHANGELOG. It won't bring back a `--fix` that writes
without one of the two.

## Fingerprints

Baseline fingerprints and SARIF `partialFingerprints` (`tellsweep/v1`) hash the rule id, the file and the snippet
with whitespace collapsed, not the line, so moving code does not make a finding new. If the hash ever has to
change, it gets a new key (`tellsweep/v2`) and the baseline format gets a new `version`, and the old baseline is
still read for one release.
