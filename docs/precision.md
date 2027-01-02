# How often each rule is wrong

<!-- tellsweep-ok-file chat-signoff prose-ai-phrases: this page quotes the false alarms on purpose -->

A rule that fires on code nobody generated is a false alarm. To count those, `bench/corpus.mjs` runs tellsweep over
21 releases tagged before 2022, before AI coding tools were common. Every finding there was earned by human code.

For how often each rule fires on AI-built code, see [ai-sample.md](ai-sample.md).

This page has the count for each tell rule, what each finding turned out to be, and the false alarms we know about
and kept. It covers the 48 tell rules (code, docs, repos, agent files). The site rules check HTML and CSS quality and
are covered in [ai-sample.md](ai-sample.md).

Last run: December 2026, tellsweep 0.40.0, 13,900 files. `bench/corpus-results.json` records the version that
wrote it, and `node bench/corpus.mjs --check` says when that is not the version being tested.

## The corpus

| Language | Releases |
|---|---|
| Python | Django 3.2, Flask 2.0.1, Requests 2.26.0 |
| JavaScript | Express 4.17.1, Vue 2.6.14, Commander.js 8.0.0, Bootstrap 4.6.0 |
| Go | Cobra 1.2.1 |
| Rust | ripgrep 13.0.0 |
| PHP | Laravel 8.40.0 |
| Ruby | Rails 6.1.4, Sinatra 2.1.0 |
| C# | Newtonsoft.Json 13.0.1 |
| Kotlin and Java | OkHttp 4.9.1, Gson 2.8.9 |
| Swift | Alamofire 5.4.4 |
| Scala | scopt 4.0.1 |
| Elixir | Phoenix 1.5.9 |
| Lua | LuaRocks 3.7.0 |
| Dart | http 0.13.3 |
| C | jq 1.6 |

The full list, with commits, is in `bench/corpus.json`. The baseline the CI check holds us to is
`bench/corpus-results.json`.

## Per rule

"Real" means the finding is true about the file: the import really is undeclared, the path really is someone's home
folder. It still isn't AI debris. A rule flags the mistake whoever made it. "False alarm" means the pattern matched
but the thing it stands for isn't there.

| Rule | Level | Findings | Real | False alarms | What they were |
|---|---|---|---|---|---|
| `local-path-leak` | P2 | 58 | 58 | 0 | Real home folders: Alamofire's generated docset (50, `/Users/<name>/Desktop/Code/...`), Rails guides (5), Django docs (3) |
| `section-label-comment` | P2 | 11 | 0 | 11 | Bootstrap's hand-drawn `* Constants` banners, one per plugin in `js/src` |
| `prose-ai-phrases` | P2 | 8 | 0 | 8 | "seamlessly" in the Rails 3.0 release notes (3); "leverage" and "It's important to remember" in Alamofire's usage guide (5) |
| `md-emoji-heading` | P2 | 5 | 0 | 5 | OkHttp's "works with OkHttp" list, which uses ⬜️ as a checkbox |
| `emdash-prose` | P2 | 3 | 0 | 3 | Bootstrap docs (2) and a Phoenix guide (1) |
| `title-case-heading` | P2 | 2 | 0 | 2 | Two Rails guide headings ("Creating a Bug Report") |
| `bold-label-list` | P2 | 2 | 0 | 2 | OkHttp's TLS history and upgrade guide |
| `py-undeclared-import` | P2 | 2 | 2 | 0 | `sphinx` in Django's docs extension, `pygments` in the Requests docs theme |
| `chat-signoff` | P1 | 2 | 0 | 2 | Sinatra: "I hope that helps you use `Sinatra::Namespace` in every way imaginable!"; Phoenix guide: "That's a great question!" |
| `phantom-import` | P1 | 1 | 1 | 0 | `memory-fs` in one Vue test, not in Vue's package.json |
| every other tell rule | | 0 | | | |

94 findings in all: 61 real, 33 false alarms. None is P0. Two P1 findings are false alarms, both `chat-signoff`.

Thirty-eight rules found nothing at all. For some that means more than for others. The rules that look for files a
human project doesn't have (`ai-tool-file`, `ai-report-doc`, `agent-permission-bypass`, the `mcp-*` rules) can only
score zero here, so the corpus says little about them. Their evidence is the AI-side sampling in the README. The
rules that read every comment and every doc (`elided-code`, `stub-comment`, `placeholder-value`, `emoji-log`,
`chat-preamble`, `ai-self-reference`) read all 13,900 files, so their zero means something.

The three rules added in 0.28.0 are among the zeros. `bidi-control-in-code` reads every source file in the corpus.
`go-undeclared-import` and `rust-undeclared-crate` have only Cobra and ripgrep here, so they were also run once
(not in CI) over eleven more Go and Rust projects tagged in 2020 and 2021: Hugo, Caddy, Prometheus, Gin and Consul;
tokio, serde, Alacritty, bat, actix-web and Cargo. The first run reported 72, all false alarms, and all from four
causes the rules now handle: Rust code inside string literals (69: Cargo's tests hold whole crates as strings, and
ripgrep has help text that starts a line with "use"), a package whose code name differs from its Cargo name (`sha-1`
is `sha1`), a module brought in with `use serde::de::{self, ...}`, and a Go generator's template
(an import path built from a template variable, `.PkgName` followed by `/cmd`). After those fixes all thirteen report nothing. That was tuning on those projects, so the number to
watch is the next set.

## False alarms found and fixed

Widening the corpus from 8 releases to 21 first turned up 168 findings, 15 of them P0. The fixes below took that to
97 with no P0. Each fix was checked against code-search samples of the same pattern so that it didn't cost hits on
AI-built code. Each has a test with the human case and the AI case side by side.

| Rule | What fired | Fix | Cost on AI-side samples |
|---|---|---|---|
| `secret-in-code` | 15 private-key headers in OkHttp: test fixtures, Markdown docs, KDoc examples, and code that writes a PEM header | A private key in a test file, in Markdown, or in a doc comment is taken as a sample, and a header needs a key body after it. API keys get no such pass. Chat logs under `.specstory/` still count | none measured: the samples had no private keys in those places |
| `placeholder-value` | 5 `username:password@host` lines in OkHttp's KDoc tables | Values inside a doc comment (` * ...`, `/// ...`) are skipped. Since 0.42.0, so is every other comment | 0 of 65 repos lost (100 files with `"YOUR_API_KEY"`) |
| `phantom-import` | 8 imports in Phoenix's project generator templates | Files under a `templates/` folder are skipped | none measured |
| `stub-comment` | 4 lines in Rails where a sentence wraps onto "implement this method." | A comment line that finishes a long sentence from the line above is skipped | 2 of 9 Ruby repos lost, both carrying that same Rails comment |
| `section-label-comment` | 34 labels in Bootstrap's built bundles, 1 in Rails ("constants." ending a sentence), 1 in jq's generated parser (`case 72: /* Imports */`) | Built bundles (`dist/`, `build/`, `*.min.js`, `*.bundle.js`), notes after code on the same line, and the tail of a wrapped sentence are skipped | 2 of 124 TypeScript repos lost (`export {...} // helper functions`) |
| `local-path-leak` | `/Users/myusername/` in OkHttp's Android test notes | `myusername` joins the stand-in names | none |

### After reading 50 findings on AI-built repos

[accuracy.md](accuracy.md) lists 9 false alarms in 0.40.0. Version 0.42.0 fixes all nine, and the ones like them
in the same 199 repos and in the 13 human apps. Claude, an AI model, read the 63 findings
`placeholder-value` dropped there; none was a value someone still had to fill in.

| Rule | What fired | Fix | Findings on the 199 repos |
|---|---|---|---|
| `placeholder-value` | Code that refuses, compares, replaces or shows a placeholder; comments and docstrings; tests; login URLs on `example.com` | The code around the value decides. A fallback such as `process.env.KEY \|\| "your-secret-key"` still counts | 124 to 61 |
| `phantom-import` | `@docusaurus/Link`, `server-only`, `@jest/globals`, names from a Deno import map, Browserify bundles | A name passes when the framework that supplies it is declared | 406 to 279 |
| `py-undeclared-import` | `agents` from `openai-agents`, `starlette` under FastAPI, Blender's `bpy` | More import names; what a framework is built on | 65 to 48 |
| `prose-ai-phrases` | One everyday word repeated ("unlock" in a game's guide), a quoted sample of slop, meeting transcripts | Four such words count once a file; samples and transcripts are skipped | 431 to 281 |
| `chat-signoff` | "Good question" said by a person in a transcript | Transcripts are skipped, unless a speaker is an assistant | 20 to 4 |
| `bold-label-list` | Commit scopes in a changelog a release tool wrote | One lowercase word in a changelog isn't a label | 367 to 364 |
| `elided-code` | "Add more categories as needed" at P0 | Still reported, as P2 | 6, 4 of them now P2 |

These fixes were made on the same repos they're measured on, so the counts say what was removed there. They aren't a new
accuracy figure.

### After reading 100 findings on 200 new repos

[accuracy.md](accuracy.md) lists 9 false alarms in 0.42.0. Version 0.43.0 fixes 8, and the ones like them in the same
repos. The findings are counted on those 200 repos.

| Rule | What fired | Fix | Findings on the 200 repos |
|---|---|---|---|
| `phantom-import` | Every package of a project whose `package.json` was committed with merge conflict markers in it; imports in a commented-out block | A `package.json` that doesn't parse still counts for the names in it; a block comment that opens a line is skipped | 185 to 135 |
| `prose-ai-phrases` | "unlock", "elevate" and "harness" as the names of a game's mechanics; a word list in a committed Python `venv` | Those words stop counting once one comes up 10 times, since it is then a term of the document's own | 570 to 466 |
| `placeholder-value` | An example address in an error message or after "such as" and "e.g."; PowerShell and Java code that compares against a placeholder; `sample.env` | The code or the sentence around the value decides | 59 to 46 |
| `chat-signoff` | A skill's script for what the agent should say, in a long quotation | Quotations of up to 400 characters are read as quotations | 7 to 5 |
| `mcp-unpinned-server` | `npx` for a package the project already declares, where `npx` runs the installed copy | A bare name declared in a `package.json` next to the config or above it is skipped; `@latest` still counts | 15 to 14 |
| `section-label-comment` | A label over a group of items in a list | Skipped when the next line starts with a list item in quotes | 134 to 72, nearly all in the `venv` |
| `stub-comment` | "Mock data" in a Storybook story or a test | Those files are skipped for made-up data only | 9 to 8 |
| all | 107 findings in the packages of a committed Python `venv` | `site-packages` folders are not read, like `node_modules` | 107 to 0 |

One is left: `stub-comment` on "Dummy data" beside values that only draw a color bar. Nothing in the line sets it apart from
a real stand-in.

## Known false alarms we kept

Each of these could be silenced with a narrower pattern, but every narrower pattern we tried also lost real hits.

- `prose-ai-phrases`: "seamlessly", "leverage" and "It's important to" are the words models overuse, and people use
  them too. It's P2 for that reason. Look at how many fire in one file, not at one hit.
- `section-label-comment`: some people write `// Constants` by hand, and Bootstrap draws them in banners. We tried
  skipping labels inside a banner of dashes, and it lost about a third of the TypeScript repos in the sample (33
  banner labels), because `// ==== Helper Functions ====` is a common AI layout.
- `md-emoji-heading`: a list that uses an emoji as a checkbox (⬜️, ✅) looks the same as an emoji-decorated list.
- `chat-signoff`: "I hope that helps" and "That's a great question!" are things a chatbot says, and things a friendly
  doc writer says. A hit in a chat log or a README written in one go is far more likely to be pasted.
- `emdash-prose`, `title-case-heading`, `bold-label-list`: house style for some human writers. Each needs several in
  one file before it fires, and stays P2.

- `supabase-service-role-client`: a `'use client'` set-up page that only tests whether the key is set gets a finding. The
  test can't work there, since the browser never sees the variable, but no key is at risk.
- `vercel-cron-unauthenticated`: a public endpoint that a cron job also calls, to keep a cache warm, looks the same as a
  job left open.

If one of these fires on your code and you meant it, keep it with a waiver that says why:
`tellsweep-ok section-label-comment: Bootstrap-style banners`. Or turn the rule off or down in `.tellsweeprc.json`.

## Which languages the comment rules read

The rules that read comments (`elided-code`, `stub-comment`, `emoji-log`, `section-label-comment`, `emdash-comment`,
`hedging-comment` and the rest) know the comment syntax of: JavaScript and TypeScript (`.js`, `.cjs`, `.mjs`, `.jsx`,
`.ts`, `.tsx`), Vue, Svelte, Astro, Python, Ruby, Go, Rust, Java, Kotlin, Swift, C, C++, C#, PHP, shell (`.sh`,
`.bash`, `.zsh`), PowerShell, SQL, Lua, Dart, Scala, R and Elixir. Other files are read as prose if they're Markdown,
text, reStructuredText or AsciiDoc, and skipped by those rules otherwise.

## Run it yourself

```sh
node bench/corpus.mjs           # print the report
node bench/corpus.mjs --check   # exit 1 if any tell rule fires more often than the baseline
```

The first run makes shallow clones of about 270 MB. Set `TELLSWEEP_BENCH_CACHE` to keep them somewhere else. Adding a
release is a pull request to `bench/corpus.json` plus a new baseline from `node bench/corpus.mjs --write`; say in the
pull request what each new finding was.
