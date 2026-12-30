# How often a finding is right

<!-- tellsweep-ok-file chat-signoff prose-ai-phrases: this page describes what the rules caught -->

[ai-sample.md](ai-sample.md) counts how often each rule fires on 199 AI-built repos. This page checks whether the
findings are true: 50 of them, drawn at random and read by Claude, an AI model.

**41 of 50 were right (82%). 9 were false alarms.** With a sample of 50, the true figure is likely between 69% and
90% (a 95% Wilson interval).

| Level | Read | Right |
|---|---|---|
| P1 | 17 | 11 |
| P2 | 33 | 30 |

The release after 0.41.0 fixes all 9 false alarms ([precision.md](precision.md)). The figures here are for 0.40.0 and
stay as they were.

No P0 finding came up in the draw. The samples per rule are too small to rate a rule, with one warning sign: all four
`placeholder-value` findings were false alarms.

## How it was done

- **What was drawn from.** The 48 tell rules in tellsweep 0.40.0 on the 199 repos. The site and security rules were not
  part of it.
- **How.** The published table counts a repo once per rule, so the draw does too. It picked 50 of the 807 pairs of a
  repo and a rule that fired there, then one finding in each. Drawing from all 36,996 findings would mostly have tested
  one rule: half of them are emoji headings.
- **What counts as right.** The file has the thing the rule describes, and the rule's fix applies there. A match on
  something else, such as a quoted example or test data, is a false alarm. The draw rule was
  fixed before the 50 were drawn.
- **What right doesn't mean.** It doesn't say that AI wrote the line. People write em dashes and emoji headings too.
- **Who read them.** Claude, which also works on tellsweep's code. It read the lines around each finding, and looked further in the repo
  where those didn't settle it: package files for imports, and the rest of the file for counts and placeholders. No person has reviewed the verdicts, so they are listed below for you to check.

The draw is the same for everyone. After `node bench/corpus.mjs`, run:

```sh
node bench/ai-sample.mjs --release 0.40.0 --draw 50
```

It uses the commits in `bench/ai-sample.json`. If more repos have gone offline since, some rows will differ.

## Every verdict

Two rows are about keys or `.env` files. Their location is withheld, because the owners may not know yet.

| # | Rule | Where | Verdict | Why |
|---|---|---|---|---|
| 1 | `phantom-import` | makife/helper-hub, `playwright-fixture.ts` line 3 | Right | Imported, never declared |
| 2 | `done-heading` | taryll1876/Lucent-Circle, `VERIFICATION_REPORT.md` line 4 | Right | Status line that says all systems are operational |
| 3 | `emdash-prose` | CSOAI-ORG/credential-manager-mcp, `README.md` line 48 | Right | 7 dashes |
| 4 | `local-path-leak` | mxn2020/99netlify-starter, `scripts/seed-blog-posts.sh` line 2 | Right | A home folder in a script header |
| 5 | `swallowed-promise` | heymegabyte/template.projectsites.dev, `public/sw.js` line 86 | Right | 5 cache errors dropped in one file |
| 6 | `placeholder-value` | ValkyrieIII/seiyuu-bot, `backend/bot/config.py` line 58 | **False alarm** | A list of bad passwords the app refuses to start with |
| 7 | `ascii-banner-comment` | ValkyrieIII/seiyuu-bot, `frontend/src/views/ImagesView.vue` line 156 | Right | 7 banners |
| 8 | `backup-file` | Ramadan82/bluvill-connect-hub, `package.json.bak` | Right | The backup sits next to `package.json` |
| 9 | `emdash-prose` | pipec80/iroko, `docs/modules/gdpr.md` line 1 | Right | 16 dashes |
| 10 | `local-path-leak` | BisoyJan/primehub-systems, `docs/guides/NGROK_GUIDE.md` line 31 | Right | A Windows user folder |
| 11 | `emdash-comment` | pimcore/studio-backend-bundle, `src/Mcp/Tool/ObjectParameterNormalizer.php` line 26 | Right | 3 comments |
| 12 | `emdash-comment` | jmassardo-test-org/ai-part-designer, `frontend/src/hooks/useComponentVisibility.ts` line 208 | Right | 6 comments |
| 13 | `phantom-import` | CGSOG-JumpStarts/JumpStart-AutoNav, `docs_site/src/pages/index.tsx` line 4 | **False alarm** | Docusaurus supplies this import itself |
| 14 | `bold-label-list` | vinzencor/pay-poilet, `PERFORMANCE_OPTIMIZATION_NO_ATTACHMENTS.md` line 71 | Right | 25 bullets |
| 15 | `prose-ai-phrases` | heymegabyte/template.projectsites.dev, `prompts/05-audit-slop.md` line 91 | **False alarm** | An example of slop, in a prompt for finding slop |
| 16 | `md-emoji-heading` | enoryq/Life-with-Purpose-app, `README.md` line 7 | Right | Emoji heading |
| 17 | `emdash-comment` | selfcreation0891-eng/Bridge-Builders-Collective, `src/stewardship/steward-operations-registry.ts` line 4 | Right | 5 comments |
| 18 | `stand-in-comment` | Roohullah26/prostate-severity, `deploy_clean/webapp/fastapi_server.py` line 94 | Right | The comment says a real app would return a signed token |
| 19 | `local-path-leak` | vinzencor/pay-poilet, `README_FIXES.md` line 48 | Right | A Windows user folder |
| 20 | `box-drawing-divider` | heymegabyte/template.projectsites.dev, `tests/e2e/nav-coverage.spec.ts` line 187 | Right | Drawn banner |
| 21 | `placeholder-value` | rodbv/floripatalks, `floripatalks/settings/development.py` line 53 | **False alarm** | A comment showing how to set a variable; the code reads the real value from the environment |
| 22 | `md-emoji-heading` | kevanbtc/eagle-eye69, `INFRASTRUCTURE_COMPLETE.md` line 83 | Right | Emoji heading |
| 23 | `ai-report-doc` | saivamshi4121/QRify, `docs/SEO_IMPLEMENTATION_COMPLETE.md` | Right | An agent's report on its own work |
| 24 | `committed-env-file` | withheld | Right | The file is in git |
| 25 | `md-emoji-heading` | lucciola85/danilo85, `IMPLEMENTATION_SUMMARY.md` line 426 | Right | Bullets that open with an emoji |
| 26 | `bold-label-list` | alexanderop/talk-structure-vue-prag-25, `theme/CHANGELOG.md` line 9 | **False alarm** | A changelog written by a release tool, where the bold word is the package |
| 27 | `phantom-import` | devloperSai/WorkDocumentaion2.0, `src_backup/store/useStore.ts` line 2 | Right | Imported, never declared |
| 28 | `prose-ai-phrases` | felixti/agentic-pipeline-ingestor, `shared/research-reports/advanced-rag-deepresearch-summary-2025.md` line 337 | Right | 7 stock phrases in one report |
| 29 | `emdash-comment` | junevm/splathash, `src/go/splathash.go` line 591 | Right | 5 comments |
| 30 | `agents-md-unread` | SailfinIO/sailfin, `AGENTS.md` | Right | `CLAUDE.md` never mentions it |
| 31 | `bold-label-list` | hibernate-pano/chrome-plugin-one-tab-pro, `memory-bank/techContext.md` line 7 | Right | 77 bullets |
| 32 | `ascii-banner-comment` | microsoft/trident, `tools/tailor/crates/tailor-exec/src/container/connection.rs` line 427 | Right | 7 banners |
| 33 | `placeholder-value` | microsoft/trident, `crates/installer/src/source.rs` line 780 | **False alarm** | A made-up URL in a test that checks passwords are hidden |
| 34 | `emdash-prose` | yosephoche/smart-residence, `DEPLOY.md` line 15 | Right | 23 dashes |
| 35 | `phantom-import` | vincanger/envelope-budgeting-test, `src/features/tasks/components/tasks-mutate-drawer.tsx` line 1 | Right | Imported, not declared; it arrives through another package |
| 36 | `placeholder-value` | dcurlewis/ai-context-system, `setup.sh` line 308 | **False alarm** | A setup script looking for the placeholder so it can fill it in |
| 37 | `ascii-banner-comment` | 3bube/Schetia, `app/notifications/index.tsx` line 189 | Right | 7 banners |
| 38 | `md-emoji-heading` | Roohullah26/prostate-severity, `TUMOR_SIZE_COMPLETE_GUIDE.md` line 11 | Right | Bullets that open with an emoji |
| 39 | `public-env-secret` | withheld | Right | An AI provider key read through a `VITE_` name |
| 40 | `bold-label-list` | dbgnvan2/meet2reqs, `CHANGELOG.md` line 62 | Right | 43 bullets |
| 41 | `done-heading` | Dhanikesh-Karunanithi/Sudar, `docs/archive/phase1-2/VIDEO_DISPLAY_FIX.md` line 5 | Right | Status line that says fixed |
| 42 | `md-emoji-heading` | SahilChawla3/shopnext, `README.md` line 131 | Right | Emoji heading |
| 43 | `py-undeclared-import` | jmassardo-test-org/ai-part-designer, `backend/app/seeds/large_scale.py` line 28 | Right | Imported, not declared; it arrives through a development package |
| 44 | `emoji-log` | AzureAD/microsoft-authentication-library-common-for-objc, `scripts/retag_untagged.py` line 120 | Right | Emoji in a script's output |
| 45 | `py-undeclared-import` | Wingman2025/Agente-digital-7, `app/main.py` line 5 | **False alarm** | Declared: the package is `openai-agents`, imported as `agents` |
| 46 | `emdash-comment` | Vikas17187/MediFill_FSD, `constants/theme.ts` line 1 | Right | 4 comments |
| 47 | `bold-label-list` | GeryonProxy/geryon, `security-report/verified-findings.md` line 24 | Right | 34 bullets |
| 48 | `md-emoji-heading` | akhil148656/learniverse-your-cosmic-classroom, `AI_FEATURES_SUMMARY.md` line 84 | Right | Emoji heading |
| 49 | `phantom-import` | microsoft/trident, `website/src/pages/index.js` line 3 | **False alarm** | Docusaurus supplies this import itself |
| 50 | `phantom-import` | NASA-PDS/atlas, `src/pages/Cart/Content/MobileDownloadBar/MobileDownloadBar.js` line 3 | Right | Imported, not declared; it arrives through another package |
