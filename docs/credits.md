# Credit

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
Hallmark's `sloplint.mjs` (commit 04977e1). The contrast (`isn't X. It's Y`), setup and sourceless-claim phrases in `prose-ai-phrases`, the rest of its word and phrase list in `prose-ai-phrases` (tapestry, "studies show", "Not a X. Not a Y."), and the five-a-file line of `emdash-prose` come from the pattern list in `skills/no-ai-slop/SKILL.md` of [no-ai-slop](https://github.com/petergyang/no-ai-slop) by Peter Yang (commit 000650b); all MIT License. The editing approach of `skills/tellsweep-rewrite/SKILL.md` (learn the writer's voice first, make the smallest edit, never invent a fact) and the sentence-level checks in its step 5 (contrast framing, synonym cycling, even rhythm, trailing `-ing` clauses, unnamed authorities, kicker and recap endings) follow the same file; the wording is new, and the skill is driven by tellsweep's findings rather than a read of the whole draft. `bold-label-list`, `title-case-heading`, the spaced en dash in `emdash-prose`, `You're absolutely right` and `Want me to...?` in `chat-signoff`, the knowledge-limit lines in `ai-self-reference`, and the closer, saying, run-up, inflation, sales and overused-word phrases in `prose-ai-phrases` turn sections 2 to 5, 8, 12, 13, 16, 19, 20, 22, 23 and 25 of Humanizer's `SKILL.md` (same commit, MIT License) into static checks. The code and thresholds are new. `section-label-comment` turns the "empty labels" entry of `skills/antislop-code/SKILL.md` in [anti-slop](https://github.com/miqdadbadjuber/anti-slop) by Miqdad Badjuber (commit aff9f88, MIT License) into a check, `ascii-banner-comment` does the same for its "decorative separators" entry (commit 823aa67), and the `supercharge`, `next-level`, `unparalleled`, `synergy`, `holistic`, `bespoke`, `look no further`, `buckle up` and `secret sauce` phrases in `prose-ai-phrases` come from the word lists in `tools/deslop.py` of [SlopMonster](https://github.com/ItsssssJack/SlopMonster) by Jack Roberts (commit 3fc9787, MIT License); the stop-slop phrases added at the same time (`here's why`, `Full stop.`, `this matters because`) are from the commit credited above. The code is new. The second pass of `prose-ai-phrases` ("genuinely", "deep dive", "the landscape", "lean into", "actually matters", "Why does this matter?", "experts say") comes from the same stop-slop commit and from `skills/antislop-copywriting/SKILL.md` of anti-slop (commit 823aa67); each phrase was kept only if no human project in the corpus uses it. Leaving `vendor/` and `third_party/` folders unread, `extern crate x as y` in `rust-undeclared-crate` and the `Cargo.toml.orig` exception in `backup-file` come from running tellsweep over [craft-anything](https://github.com/storytold/craft-anything) by the ArtCraft team (commit 7b9098d, MIT OR Apache-2.0); none of its code is used. `numbered-eyebrow` and `scroll-cue` follow the `tell-numbered-eyebrow` and `tell-scroll-cue` checks in `audit.py` of [genjutsu](https://github.com/AThevon/genjutsu) by Adrien Thevon (commit b7f831d, MIT License); the code is new, and both were kept only after a check against human Tailwind projects picked from [awesome-tailwindcss](https://github.com/aniftyco/awesome-tailwindcss), pinned to commits before December 2022. The local-state paths in `ai-tool-file` come from `examples/agent.gitignore` in [agent-gitignore](https://github.com/Leawind/agent-gitignore) by Leawind (commit 7f4a19a, MIT License) and the path table in `data.js` of [chatleak](https://github.com/jay-tank/chatleak) by Jay Tank (commit b48d1bf, MIT License), which is also where reading chat transcripts for keys comes from. The MCP rules follow the advice in OWASP's MCP security cheat sheet (pin versions, keep keys out of config); the code and the sample of 286 committed configs behind them are new. The baseline (fingerprints that ignore line numbers, so CI fails only on new findings) follows [Slopscore](https://github.com/jman4162/slopscore) by jman4162 (commit 8696326, MIT License); the code is new. `agent-permission-bypass` follows checks PERM-001, PERM-003 and PERM-009, and `hidden-instruction-char` check INJ-005, of [agent-config-audit](https://github.com/basitalisandhu/agent-config-audit) by Muhammad Basit Ali (commit 8b92c45, MIT License); the invisible-character classes also follow `skills/remove-ai-marks/references/mark-classes.md` in [watermarks-remover](https://github.com/guillaumemeyer/watermarks-remover) by Guillaume Meyer (commit cc0c5ee, MIT License), and the `per the task` and `step 3 of the plan` forms of `prompt-echo-comment` follow the plan-reference patterns in `src/engines/ai-slop/meta-comment.ts` of [aislop](https://github.com/scanaislop/aislop) by heavykenny (commit 8b057f5, MIT License). The code is new. The hook paths of Codex, Cursor, Qoder and Copilot that `agent-remote-exec` reads were found by running tellsweep over the [ponytail](https://github.com/DietrichGebert/ponytail) plugin by Dietrich Gebert (MIT License) and then checked against each tool's documentation; no ponytail code is used. The control-character, filler, separator, selector-run and escaped-character cases in `hidden-instruction-char`, the decoded `\u` escapes in `agent-remote-exec`, the plugin `commands/` and `agents/` files, and the `allowed-tools` and `permissionMode` checks in `agent-permission-bypass` follow `.github/scripts/skill-guard.py` and `tests/skill-guard-test.sh` of [ponytail-sec](https://github.com/andypitcher/ponytail-sec) by Andy Pitcher (commit 8121d33, MIT License); the tests reuse its attack cases, and the code is new. `agent-backdoor`, and the download-decoded-into-a-shell case of `agent-remote-exec`, follow the HIGH rules of `scripts/skill-scan.sh` in [aeon](https://github.com/aeonfun/aeon) by Aeon Inc (commit d8270ba, MIT License); the tests reuse cases from its labelled fixtures in `scripts/tests/skill-scan-fixtures/`, and the code is new. Checking for swallowed errors at all, the idea behind `swallowed-promise`, comes from the defensive rules of [slop-scan](https://github.com/benvinegar/slop-scan) by Ben Vinegar (0.3.0, MIT License); no code or pattern is reused, and the threshold was measured on tellsweep's own corpora. Skipping words in double quotes in `prose-ai-phrases` and `chat-signoff` (a word in quotes is named, not used) follows the same rule in `lib/prose-lint.ts` of [gstack](https://github.com/garrytan/gstack) by Garry Tan (commit dd73a71, MIT License); the code is new, and the false alarms fixed with it were found by running tellsweep over gstack. Copies of the licenses whose lists or patterns are reused are in
`LICENSES/`.

`signing-key-in-code`, `allowed-hosts-wildcard`, `debug-endpoint-exposed`, `nginx-alias-traversal`, and the Django
`autoescape`, cloudflared `noTLSVerify`, Rails `consider_all_requests_local` and Spring `include-stacktrace` checks
added to `unsanitized-html`, `tls-verify-off`, `debug-mode-on` and `stack-trace-response`, turn entries of
`skills/security-audit/FRAMEWORK-DEFAULTS.md` in [security-audit-skill](https://github.com/cloudflare/security-audit-skill)
by Cloudflare (commit 0af7d42f2e1f57bcf3b9fe9fb461f2798d84fcb4, MIT License) into static checks. That file is a list
for a reviewer to read, not a linter; the code, the file matching and the near misses it passes are new. A copy of the
license is in `LICENSES/`.

Most of the vendor key shapes in `secret-in-code` past the first ten (GitLab, Bedrock, SendGrid, Brevo, Shopify, npm,
PyPI, DigitalOcean, Doppler, Linear, Notion, PlanetScale, Postman, Databricks, Sentry, Grafana, Heroku, Fly.io, Vault,
Terraform Cloud, age, 1Password, Pulumi, Square, Facebook page, Airtable, Perplexity, Slack and Teams webhook URLs),
the Hugging Face org prefix, the AWS ABIA and ACCA prefixes, the letters-only Hugging Face body and the entropy floor
come from `config/gitleaks.toml` in [Gitleaks](https://github.com/gitleaks/gitleaks) by Zachary Rice (commit 5f6ec56,
MIT License). Only rules that match the key's own shape were taken, not the ones that need a keyword nearby. The
Telegram, Discord and Gemini shapes, the PyPI sample check and the code are new. A copy of the license is in
`LICENSES/`.

The idea of `agents-md-unread` is the `agents-md-shadowed` rule in [AsItIs](https://github.com/Katta041/asitis-agent-tools)
(commit a920c3a, MIT License). The code is new and reports fewer cases: only a pair in one folder that says nothing about
each other.

`border-wide-shadow` follows the idea of `gpt-thin-border-wide-shadow` in
[Impeccable](https://github.com/pbakaus/impeccable) by Paul Bakaus (engine 0.1.59, Apache License 2.0), which judges a
rendered row of cards; the exemptions in `layout-animation` follow its decision to retire `layout-transition` after
reviewers found progress bars and accordions harmless. The code for both is new and reads CSS only.

The places `mcp-inline-secret` looks for a key in a server's URL and arguments, and the idea of `mcp-broad-filesystem`,
follow [mcpshield-action](https://github.com/RunTimeAdmin/mcpshield-action) (commit 6f42ba8, MIT License). Its risk
cases are copied into `test/fixtures/`, with the license in `LICENSES/`. The code is new.
