# How often a finding is right

<!-- tellsweep-ok-file chat-signoff prose-ai-phrases: this page describes what the rules caught -->

This page checks whether tellsweep's findings are true. Claude, an AI model, read random findings from AI-built repos
and gave each one a verdict. No person has reviewed the verdicts, so every one is listed for you to check.

| Version | Repos | Read | Right | Likely range |
|---|---|---|---|---|
| 0.42.0 | 200 new ones | 100 | **91 (91%)** | 84% to 95% |
| 0.40.0 | the 199 in [ai-sample.md](ai-sample.md) | 50 | 41 (82%) | 69% to 90% |

The ranges are 95% Wilson intervals. They overlap, and the repos are different, so this alone doesn't prove that 0.42.0
is better. The first set was used to tune 0.42.0 and the second wasn't, so the second is the fairer test.

## 0.42.0 on 200 new repos

| Level | Read | Right |
|---|---|---|
| P0 | 2 | 2 |
| P1 | 29 | 24 |
| P2 | 69 | 65 |

Version 0.43.0 fixes 8 of the 9 false alarms ([precision.md](precision.md)). The figures here are for 0.42.0 and stay as
they were.

### How it was done

- **The repos.** GitHub code search for the same marker files as the first set found 10,044 repos. 200 were picked at
  random after leaving out every owner in the first set, forks, repos over 60 MB and repos last pushed before 2024.
- **The release.** 0.42.0 from npm. No rule was changed before the figure was written down.
- **The draw.** The same as below: 100 of the 791 pairs of a repo and a tell rule that fired there, then one finding in
  each. The site and security rules were not part of it.
- **What counts as right.** The same as below, with one addition: a finding that stayed unclear after a closer look counts as
  a false alarm. That happened once (row 61). The rules for the draw and the verdicts were written before the repos were cloned.
- **Who read them.** Claude, which also works on tellsweep's code.

Seven of the 200 repos have what look like real keys in their files. Their names are withheld here and left out of
`bench/ai-fresh.json`, because the owners may not know yet. That hides the location of 12 rows. None of the keys was
tested. To repeat the rest, run this after `node bench/corpus.mjs`:

```sh
node bench/ai-sample.mjs --release 0.42.0 --list ai-fresh.json --draw 100
```

It prints the 88 rows that have a location below, and 12 others in place of the withheld ones.

### Every verdict

| # | Rule | Where | Verdict | Why |
|---|---|---|---|---|
| 1 | `prose-ai-phrases` | MwauraBryan/PharmChain, `venv/lib/python3.12/site-packages/passlib/_data/wordsets/eff_long.txt` line 2156 | **False alarm** | The English word "elevating" in a password word list, inside a committed Python `venv` |
| 2 | `bold-label-list` | A7med7777/music-player-app, `specs/001-music-player-app/spec.md` line 180 | Right | 65 bullets |
| 3 | `emoji-log` | raye-deng/open-code-review, `scripts/push.sh` line 13 | Right | Emoji in a script's output |
| 4 | `chat-signoff` | coyvalyss1/model-matchmaker, `skills/share-analytics/SKILL.md` line 178 | **False alarm** | A skill's script for what the agent should say to the user |
| 5 | `box-drawing-divider` | mrabdussalam/zakat-calculator, `src/app/api/search/stocks/route.ts` line 115 | Right | Drawn banner |
| 6 | `bold-label-list` | withheld | Right | 25 bullets |
| 7 | `placeholder-value` | OGP-reference/GSP-Agent-Linux, `EHCP/config.php` line 20 | Right | A default password that the comment says to change |
| 8 | `ascii-banner-comment` | zhuakexi/hic_basic, `hic_basic/wet/adtools.py` line 297 | Right | 68 banners |
| 9 | `secret-in-code` | withheld | Right | A key in a report |
| 10 | `phantom-import` | niklasramo/dragdoll, `eslint.config.mjs` line 2 | Right | Imported, not declared; it arrives as another package's peer |
| 11 | `emdash-prose` | function1st/PhoneZero, `docs/PERSONAS.md` line 3 | Right | 5 or more dashes |
| 12 | `md-emoji-heading` | ogerly/PetalSwarm, `README.md` line 27 | Right | Emoji heading |
| 13 | `emdash-prose` | surajkumarnavodya/executive-portfolio-template, `CLAUDE.md` line 1 | Right | 279 dashes |
| 14 | `bold-label-list` | co-cddo/cloudmaturity, `src/assessment/cost/How does your organisation allocate capacity for production workloads in the cloud.md` line 131 | Right | 108 bullets |
| 15 | `emdash-prose` | radicalloop/myroots, `README.md` line 5 | Right | 11 dashes |
| 16 | `change-label-comment` | withheld | Right | A comment about code that was removed |
| 17 | `bold-label-list` | PrestaShop/hummingbird, `CONTEXT.md` line 29 | Right | 28 bullets |
| 18 | `md-emoji-heading` | phanthienquoc/stock-arch, `order-core/docs/MIGRATION.md` line 127 | Right | Emoji heading |
| 19 | `emoji-log` | willy92wins/DayZ-Modding-Knowledge-Pack, `skills/dayz-mixamo-retarget/scripts/retargeting.py` line 198 | Right | Emoji in a script's output |
| 20 | `bold-label-list` | withheld | Right | 43 bullets |
| 21 | `bold-label-list` | MartinKuhne/personal-productivity-ai, `src/Tools.md` line 62 | Right | 120 bullets |
| 22 | `box-drawing-divider` | withheld | Right | Drawn banner |
| 23 | `emdash-prose` | PrestaShop/hummingbird, `PRODUCT.md` line 1 | Right | 17 dashes |
| 24 | `chat-signoff` | withheld | Right | The chatbot's own question, left in a progress report |
| 25 | `md-emoji-heading` | ultrafastwork/secure_qr_scanner, `README.md` line 16 | Right | Bullets that open with an emoji |
| 26 | `phantom-import` | vandriesh/bo-sb-websockets, `eslint.config.js` line 1 | Right | Imported, not declared; it arrives through `eslint` |
| 27 | `local-path-leak` | SHEYICROWN01/ggtl_lms, `laravel-backend-code/MIGRATION_SUMMARY.md` line 291 | Right | A Mac home folder |
| 28 | `builder-readme` | Hdkerr1/MagicAudio, `README.md` line 1 | Right | The builder's starter README |
| 29 | `md-emoji-heading` | 9vantage/skills-for-fabric-clone, `plugins/fabric-skills/common/EVENTSTREAM-AUTHORING-CORE.md` line 488 | Right | Bullets that open with an emoji |
| 30 | `stand-in-comment` | mike5tew/humanOS, `backend/internal/utils/keywords.go` line 10 | Right | The comment says it is a naive version |
| 31 | `emoji-log` | doughnut923/aws-TodayWinPoBig, `frontend/src/devUtils.ts` line 38 | Right | Emoji in the console |
| 32 | `ascii-banner-comment` | jaccen/AIRoute, `open-sse/mcp-server/schemas/tools.ts` line 733 | Right | 81 banners |
| 33 | `prompt-echo-comment` | Abiodun12/Realism_Voice, `QuickAgent.py` line 610 | Right | The comment quotes the person's request |
| 34 | `ascii-banner-comment` | DeveloperSarim/FlowForge, `marketing/video/audio/make_soundtrack.py` line 65 | Right | 9 banners |
| 35 | `bold-label-list` | abdulbaquee/sentinel-ai-releases, `releases/v1.0.6/RELEASE_NOTES.md` line 8 | Right | 47 bullets |
| 36 | `done-heading` | Engineer-s-Edge/enginedge-datalake, `docs/implementation-guides/PIPELINE_COMPLETE.md` line 379 | Right | Heading with a check mark |
| 37 | `md-emoji-heading` | ygsgdbd/TypeSwitch, `CHANGELOG.md` line 29 | Right | A flag emoji in a heading |
| 38 | `emdash-prose` | gratitude234/Jabumarket, `AGENTS.md` line 39 | Right | 16 dashes |
| 39 | `done-heading` | withheld | Right | Status line that says it now works |
| 40 | `elided-code` | withheld | Right | The file starts with the elision comment |
| 41 | `ascii-banner-comment` | yeiner1234/KRISTELLDENT, `supabase/migrations/20261124000200_oferta_sede_datos.sql` line 213 | Right | 19 banners |
| 42 | `stub-comment` | zhuakexi/hic_basic, `hic_basic/plot/utils.py` line 322 | **False alarm** | Filler values that only draw a color bar; no logic is missing |
| 43 | `done-heading` | Layba-khan01/Hybrid-Cryptography-System, `DELIVERABLES.md` line 511 | Right | Heading that says ready for production |
| 44 | `ai-report-doc` | smaruf/go-lang-study, `src/embedded-os/tiny/sr71sim/IMPLEMENTATION_SUMMARY.md` | Right | An agent's report on its own work |
| 45 | `stand-in-comment` | doughnut923/aws-TodayWinPoBig, `frontend/src/screens/HomeScreen.js` line 12 | Right | The comment says a real app would call an API |
| 46 | `section-label-comment` | sonic-net/sonic-swss, `orchagent/drop_monitor.lua` line 13 | Right | Says only "Helper functions" |
| 47 | `placeholder-value` | M-Atif-Latif/freetoolz, `scripts/submitToIndexNow.ts` line 44 | Right | The key was never filled in; the script stops until it is |
| 48 | `emoji-log` | meme-rock/meme-rock, `client/src/ad/hooks/useAdsgram.ts` line 42 | Right | Emoji in a console error |
| 49 | `ascii-banner-comment` | Shannon-Whitlock/VeraCite, `tests/test_veracite.py` line 4041 | Right | 16 banners |
| 50 | `ascii-banner-comment` | radicalloop/myroots, `frontend/src/utils/download-tree-pdf.ts` line 117 | Right | 6 banners |
| 51 | `public-env-secret` | withheld | Right | An AI provider key under a `VITE_` name |
| 52 | `md-emoji-heading` | MBTQ-dev/DeafAUTH, `api-server/README.md` line 110 | Right | Emoji heading |
| 53 | `ai-report-doc` | Abhinav200519/HrEye, `IMPLEMENTATION_SUMMARY.md` | Right | An agent's report on its own work |
| 54 | `ascii-banner-comment` | piper-plumber/spotube-plugin-jiosaavn, `spotube_plugin_jiosaavn/src/commonMain/kotlin/io/github/piper_plumber/spotube_plugin_jiosaavn/core/model/JiosaavnModels.kt` line 1704 | Right | 11 banners |
| 55 | `bold-label-list` | mrabdussalam/zakat-calculator, `CLAUDE.md` line 249 | Right | 53 bullets |
| 56 | `mcp-unpinned-server` | komireddychandureddy/Speakoo, `.vscode/mcp.json` line 169 | Right | Runs `@latest` |
| 57 | `py-undeclared-import` | kimneche0419-rgb/dimension_fight, `extract_frames.py` line 1 | Right | Imported, not declared |
| 58 | `bold-label-list` | kimneche0419-rgb/dimension_fight, `CLAUDE.md` line 48 | Right | 32 bullets |
| 59 | `emdash-prose` | MateoLesni/app_de_cajas, `CLAUDE.md` line 1 | Right | 11 dashes |
| 60 | `bold-label-list` | MBTQ-dev/DeafAUTH, `archive/Mbtq-technical-implementation.md` line 35 | Right | 38 bullets |
| 61 | `section-label-comment` | raye-deng/open-code-review, `packages/core/src/registry/builtins/go-builtins.ts` line 21 | **False alarm** | One label in a grouped list of Go packages. Unclear, so counted as wrong |
| 62 | `bold-label-list` | R1KASAN/Agentic-AI-System-for-Class-Climate-Collaboration, `specs/PHASE_2_COMPLETE_PACKAGE.md` line 12 | Right | 35 bullets |
| 63 | `ascii-banner-comment` | MartinKuhne/personal-productivity-ai, `src/agent/tools/registry/builtin/strings.rs` line 140 | Right | Banners all through the file |
| 64 | `backup-file` | SHEYICROWN01/ggtl_lms, `src/pages/Index.backup.tsx` | Right | The backup sits next to `Index.tsx` |
| 65 | `ai-report-doc` | SHEYICROWN01/ggtl_lms, `laravel-backend-code/MIGRATION_SUMMARY.md` | Right | An agent's report on its own work |
| 66 | `emoji-log` | RusheelD/BubblGum, `build.sh` line 20 | Right | Emoji in a build script's output |
| 67 | `md-emoji-heading` | kimneche0419-rgb/dimension_fight, `JOB_LIST.md` line 17 | Right | Emoji heading |
| 68 | `py-undeclared-import` | Engineer-s-Edge/enginedge-datalake, `airflow/dags/lineage_examples/data_quality_with_lineage.py` line 22 | Right | Imported, not declared |
| 69 | `local-path-leak` | R1KASAN/Agentic-AI-System-for-Class-Climate-Collaboration, `scripts/generate-presentation.js` line 6 | Right | A Mac home folder in a script |
| 70 | `placeholder-value` | meme-rock/meme-rock, `server/src/app.module.ts` line 38 | **False alarm** | An error message that shows what a database address should look like |
| 71 | `done-heading` | MwauraBryan/PharmChain, `IMPLEMENTATION_SUMMARY.md` line 102 | Right | Heading with a check mark |
| 72 | `title-case-heading` | MartinKuhne/personal-productivity-ai, `src/app/SPEC.md` line 20 | Right | All 4 long headings |
| 73 | `md-emoji-heading` | ssengur01/GYM-APPOINTMENT-SMART-SYSTEM, `client/src/components/Holidays/VISUAL_EXAMPLES.md` line 232 | Right | Bullets that open with an emoji |
| 74 | `box-drawing-divider` | coyvalyss1/model-matchmaker, `test-cc.sh` line 159 | Right | Drawn banner |
| 75 | `stand-in-comment` | zhuakexi/hic_basic, `pr/gp_interp_dev/visualize_gp_interp.py` line 212 | Right | The comment says real use would run something else |
| 76 | `bold-label-list` | abdallah1002003/Bizify-Backend, `docs/DATABASE_SCHEMA.md` line 9 | Right | 48 bullets |
| 77 | `phantom-import` | VihaShomikha/Kizuna, `projects/Kizuna-frontend/src/pages/TrackPage.tsx` line 8 | **False alarm** | Declared, but `package.json` was committed with merge conflict markers in it, so it doesn't parse |
| 78 | `bold-label-list` | Choclo1400/data-up, `docs/SYSTEM_CLEANUP_PLAN.md` line 14 | Right | 40 bullets |
| 79 | `ai-report-doc` | withheld | Right | An agent's report on its own work |
| 80 | `emdash-prose` | pranavatank/app, `README.md` line 23 | Right | 8 dashes |
| 81 | `ascii-banner-comment` | miskaone/customer-management-app, `event_handlers.py` line 579 | Right | Section banner |
| 82 | `local-path-leak` | involvex/skills, `skills/systematic-debugging/root-cause-tracing.md` line 38 | Right | A Mac home folder in an example |
| 83 | `phantom-import` | mrabdussalam/zakat-calculator, `src/components/distribution/ZakatDistributionPlanner/DistributionVisualization.tsx` line 144 | **False alarm** | The import is inside a block of commented-out code |
| 84 | `prose-ai-phrases` | williamzujkowski/daemon-zero, `docs/UI-SPEC.md` line 908 | **False alarm** | A game's spec, where unlock, elevated and harnessed are names of game mechanics |
| 85 | `mcp-unpinned-server` | Wendowski/stmts-platform, `web/.vscode/mcp.json` line 4 | **False alarm** | `@angular/cli` is a dependency of the same folder, so `npx` runs the locked copy |
| 86 | `ai-report-doc` | involvex/skills, `skills/cloudflare/references/zaraz/IMPLEMENTATION_SUMMARY.md` | Right | An agent's report on its own work |
| 87 | `title-case-heading` | thehamsti/miraclemeter, `FEATURE_IDEAS.md` line 14 | Right | All 4 long headings |
| 88 | `section-label-comment` | andy-sheng/EChartsSwift, `rust/crates/echarts/src/component/dataZoom/SliderZoomView.rs` line 36 | Right | Says only "Constants" |
| 89 | `agents-md-unread` | sahithyandev/go-cli-template, `AGENTS.md` | Right | `CLAUDE.md` never mentions it |
| 90 | `local-path-leak` | MartinKuhne/personal-productivity-ai, `doc/planning/user-command-bus.md` line 456 | Right | A Windows user folder |
| 91 | `local-path-leak` | raye-deng/open-code-review, `docs/demo-reports/v4-l2/self-scan.json` line 3 | Right | A Mac home folder in a saved scan report |
| 92 | `ascii-banner-comment` | jlrickert/dotfiles, `javascript/hooks/install-javascript.sh` line 47 | Right | 4 banners |
| 93 | `section-label-comment` | st-VALVe/mcp-unity, `Editor/UnityBridge/McpUnitySettings.cs` line 15 | Right | Says only "Constants" |
| 94 | `ascii-banner-comment` | pranavatank/app, `engines/taxdocs/merge.py` line 219 | Right | 13 banners |
| 95 | `builder-readme` | marciolins2020/cavaco-chords-audio, `README.md` line 65 | Right | The builder's starter README |
| 96 | `ascii-banner-comment` | Menta1ik/requirements-mind, `tests/test_trace.py` line 67 | Right | 4 banners |
| 97 | `ascii-banner-comment` | withheld | Right | Banners all through the file |
| 98 | `bold-label-list` | A7medzx/immersion-studio, `ARCHITECTURE.md` line 23 | Right | 44 bullets |
| 99 | `section-label-comment` | bmsull560/sales-tool, `src/components/persona/StakeholderCard.tsx` line 89 | Right | Says only "Helper functions" |
| 100 | `md-emoji-heading` | withheld | Right | Bullets that open with an emoji |

## 0.40.0 on the first 199 repos

[ai-sample.md](ai-sample.md) counts how often each rule fires on these repos. 50 of the findings were drawn at random.

**41 of 50 were right (82%). 9 were false alarms.** With a sample of 50, the true figure is likely between 69% and
90% (a 95% Wilson interval).

| Level | Read | Right |
|---|---|---|
| P1 | 17 | 11 |
| P2 | 33 | 30 |

Version 0.42.0 fixes all 9 false alarms ([precision.md](precision.md)). The figures here are for 0.40.0 and
stay as they were.

No P0 finding came up in the draw. The samples per rule are too small to rate a rule, with one warning sign: all four
`placeholder-value` findings were false alarms.

### How it was done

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

### Every verdict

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
