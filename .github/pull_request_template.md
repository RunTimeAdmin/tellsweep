## What this changes

## Checks

- [ ] `node --test` passes
- [ ] A line under `## Unreleased` in `CHANGELOG.md` if users will notice the change

## For a new rule

- [ ] One file in `src/rules/`, listed in `src/rules/index.mjs` (or a check in `src/site.mjs` if it needs the whole site)
- [ ] A test with a case it catches and a near miss it leaves alone
- [ ] A row in the table in `docs/what-it-catches.md`
- [ ] `node scripts/make-schema.mjs` and `node scripts/make-rule-index.mjs` run, so the schema and `docs/rules.md` know it
- [ ] Credit and license in `LICENSES/` if it adapts someone else's work
- [ ] A before-and-after sample in `bench/samples/` (and `bench/samples/manifest.json`)
- [ ] `node bench/corpus.mjs --check` shows no new hits on human code
