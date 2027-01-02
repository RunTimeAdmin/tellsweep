# App audit checklist

A list of what to audit in a web app goes around, and this sheet follows it, 16 items in all: exposed admin routes, IDOR, API keys in frontend code,
client-side price trust, negative quantities, unverified payment webhooks, coupon reuse, role escalation at signup,
missing rate limits on login and OTP, prompt injection, XSS in user fields, unsafe file uploads, exposed `.env` or
`.git`, SQL injection, AI routes a stranger can call on your bill, and a database left open to the browser.

```
npx tellsweep audit
```

runs the app security rules (`--preset security`, [security.md](security.md)) and then prints the list. Each item
shows the rules that cover it and whether they found anything, the question a person still has to answer, and the
files in the repository where the answer lives.

About half the list is a pattern a file shows: a key in the frontend, SQL glued from strings, `res.send()` with the
query string in it, a Stripe charge whose amount comes from `req.body`. Rules check those. The other half is
business logic. Whose order is `/orders/42`? Can a coupon be redeemed twice in the same second? What does the cart do
with a quantity of -3? A regex can't answer that without flooding a real repository with false alarms, so for those
items `tellsweep audit` lists files to read, not findings. A clean run means the patterns are absent, not that the app
is safe.

Most of the rules know the web stacks: JavaScript and TypeScript, Python, and some PHP and Ruby. When a repository
holds app code in a language they read less (Go, Rust, Java, C#), the sheet says so at the top, with how many of the
app security rules read it, and an item whose rules never read that language says "rules clean, but none of them read
Go" instead of "rules clean". Solidity gets the same note, because no rule here reads contracts. Run that language's own scanner too: gosec for Go, Slither for Solidity, Brakeman for Rails, SpotBugs with
find-sec-bugs for Java and Kotlin, or Semgrep, which covers most of them.

For a script, `tellsweep audit --json` has the same sheets as data: each target in the report gains an `audit` object with
`checklist`, and `compliance` and `readiness` when those flags are on. Every item has its `id`, `status`, the question to
check and the files to read. [tellsweep-report.schema.json](https://github.com/RunTimeAdmin/tellsweep/blob/main/tellsweep-report.schema.json)
describes them.

## The 16 items

| # | Item | tellsweep | Rules | Still yours to check |
|---|---|---|---|---|
| 1 | Exposed admin routes and cron jobs | Partly: an `/admin` route or `app/api/admin/` handler in a file with no session, token, role or guard anywhere, and no middleware covering `/admin`; Spring actuator endpoints on the web; routes `vercel.json` runs as cron jobs that check nothing about the caller | `admin-route-no-auth`, `debug-endpoint-exposed`, `vercel-cron-unauthenticated` | A check in the file does not mean the check is right. Request each admin route signed out and as a normal user |
| 2 | IDOR | Not checked: lists the routes that take a record id and look it up | | Does the query filter by the signed-in user? Try it with two accounts (Burp Suite's Autorize does this) |
| 3 | API keys in frontend code | Checked: live-looking keys, server-only keys named `VITE_` or `NEXT_PUBLIC_`, a Vite `define` or `next.config` `env` that inlines one, a `.env` in git, Supabase's service_role key read in browser code | `secret-in-code`, `public-env-secret`, `committed-env-file`, `supabase-service-role-client` | Rotate any key that shipped or sat in git; keys in old commits need a history scan (gitleaks, TruffleHog). If the source is private, check the live site serves no `.map` files |
| 4 | Client-side price trust | Partly: a Stripe, PayPal, Razorpay or similar charge whose amount or unit price is read from the request, directly or one or two steps on (`Math.round(amount * 100)`) | `client-price-trusted` | Totals, discounts and shipping computed elsewhere. Change the price in the request and see if the charge follows |
| 5 | Negative quantities | Not checked: lists the files that read a quantity from the request | | Is it a whole number above zero with a cap, on the server? Send -1, 0, 1.5 and 1000000 |
| 6 | Unverified payment webhooks | Checked for Stripe, GitHub, Clerk, Lemon Squeezy, Paddle, Razorpay, PayPal and Shopify: a handler acting on an event in a project that never verifies one, or a verify function that only returns true, or Stripe's check run on a parsed body | `webhook-unverified`, `stripe-webhook-parsed-body` | Replays: is an event id handled only once? |
| 7 | Coupon reuse | Not checked: lists the files that mention coupons, promo codes, vouchers, referrals or gift cards | | Is each redemption recorded per user, inside the same transaction? Redeem one twice, and twice at once |
| 8 | Role escalation at signup | Partly: a user created with `role` or `isAdmin` from the request (unless the file checks it against a list or is an admin screen), the whole body poured into a new user on sign-up, admin checks that read Supabase `user_metadata`, which every user can edit, and in Supabase SQL: a policy that lets users write their own credits, plan or role, a write policy open to anyone on a payments table, and a `security definer` function anyone can call through `/rest/v1/rpc` | `role-from-request`, `supabase-user-edits-billing`, `supabase-open-write-policy`, `supabase-definer-exposed` | Other fields that grant something (plan, credits, verified). Send them in the sign-up body |
| 9 | Missing rate limits on login and OTP | Partly: a login, OTP or password reset route the app handles itself, in a project with no rate limiter or failed-attempt counter anywhere. Routes that hand off to Supabase, Firebase, Clerk, Auth0 and similar pass | `login-no-rate-limit` | A limit at the host or WAF is invisible here: test the live endpoints, and waive the finding with that reason. Reset links should work once and expire within the hour, and sign-in and reset should answer the same whether or not the email has an account |
| 10 | Prompt injection | Partly: request text pasted into an LLM system prompt, and invisible characters in agent instruction files. A system prompt copied whole from the request (an LLM proxy) passes | `prompt-injection-system`, `hidden-instruction-char` | Text the model reads from pages, emails or files; what its tools may do. Red-team it (promptfoo, garak) |
| 11 | XSS in user fields | Partly: `dangerouslySetInnerHTML`, `v-html` and `{@html}` with no sanitizer in the file, `res.send()` or a Flask f-string with request input in the HTML, `innerHTML` fed `location.search` or `location.hash`, Django with autoescape off | `unsanitized-html` | Server templates with escaping turned off by hand (`|safe`, `<%-`). Save `<img src=x onerror=alert(1)>` in each field and view it as another user |
| 12 | Unsafe file uploads | Partly: upload middleware with no size limit, a file saved under the name the client sent (`file.filename` without `secure_filename`, `path.join(dir, file.name)`), public buckets | `upload-no-limit`, `upload-unsafe-name`, `public-bucket` | The type check (by content, not extension) and where files are served from: an SVG or HTML file on your own domain runs its scripts as your site |
| 13 | Exposed `.env` or `.git` | Checked as far as the repo shows: `.env` in git or not ignored, `express.static(__dirname)`, `StaticFiles(directory=".")`, a Dockerfile copying the whole repo into nginx's web root with no `.dockerignore` | `committed-env-file`, `env-not-ignored`, `static-serves-root`, `backup-file` | Request `/.env`, `/.git/config` and `/.git/HEAD` on the live site: all should be 404 |
| 14 | SQL injection | Checked: values pasted into SQL with template literals, f-strings, `+`, `%`, `.format` or `Sprintf`, and Prisma's `$queryRawUnsafe` | `sql-string-built` | Dynamic `ORDER BY` and column names, ORM escape hatches (`.raw()`, `extra()`, `text()`) |
| 15 | AI routes anyone can call | Partly: a Next.js, Supabase Edge Function, Express, Hono, Flask or FastAPI route that calls a paid model with no sign-in check in its file, in a project with no rate limiter, quota or credits. A call made in a helper file is not followed | `ai-route-no-auth` | Limits per user and per day, input size and output tokens capped on the server, a spending limit at the provider, nothing secret in the system prompt |
| 16 | A database open to the browser | Partly: Supabase tables with no row level security, `using (true)` on private columns or payments tables, Firebase rules in test mode or open to writes. When the code uses Supabase or Firebase and the repository holds no rules, the sheet says there was nothing to read | `supabase-no-rls`, `supabase-open-read-policy`, `supabase-open-write-policy`, `open-database-rules` | Rules set in the dashboard. Query a table with only the public key, signed out, then as two different users |

All of these rules are off unless asked for, like the rest of the security category: `tellsweep audit`,
`--preset security`, or a rule named in `.tellsweeprc.json`. They skip tests, fixtures, examples and docs folders.

## Compliance checklist

`tellsweep audit --compliance` adds three compliance rules to the security pass and prints a second sheet after the
16 items: six legal risks that keep turning up in web apps. It is engineering triage, not legal advice. Whether a law
applies turns on facts no repository shows (where the visitors are, who the site is for, what you send), so treat a
finding as a question for a lawyer, and a clean item as nothing more than clean code. For the three rules alone, in
CI, use `--preset compliance` (it fails on P2, since all three are P2).

| Item | How it is checked | What the law turns on |
|---|---|---|
| C1. Google Fonts loaded from Google (GDPR) | `google-fonts-remote`: a link, `@import`, preconnect or `WebFont.load` to Google's font servers. `next/font/google` and `@fontsource` self-host and pass | Each EU visitor's IP going to Google without consent. The Munich Regional Court awarded a visitor 100 euros for it in January 2022 (3 O 17493/20) |
| C2. Session replay recording inputs without consent (California CIPA) | `session-replay-unmasked`: masking turned off (`maskAllInputs: false`, Datadog `'allow'`, LogRocket with no `inputSanitizer`). Lead: every file that loads a replay or heatmap script | California wiretap claims (Penal Code 631) against replay that captures typing. Courts are split; masked inputs and consent first are the usual defense |
| C3. Marketing email without unsubscribe or postal address (CAN-SPAM) | `marketing-email-no-unsubscribe`: a newsletter, campaign, promo or digest template with no unsubscribe link, merge tag or shared footer. Lead: files that send email | Commercial email only; receipts and password resets are exempt. Gmail and Yahoo also require a one-click List-Unsubscribe header from bulk senders |
| C4. Renewal terms not next to the checkout button (California auto-renewal law) | Lead only: files that create subscriptions (Stripe `mode: 'subscription'`, recurring prices, Lemon Squeezy, Paddle), and pages with a priced subscribe or trial button and no renewal wording | Clear terms in visual proximity to the button: price, how often it bills, that it renews until cancelled, how to cancel. Amendments in force since July 2025 add express consent and online cancellation |
| C5. Age at signup (COPPA) | Lead only: sign-up routes | Sites aimed at children under 13, or with actual knowledge of one. A general-audience site has no duty to ask age |
| C6. DMCA agent for user uploads | Lead only: upload routes, and a note when none of the files mentions DMCA or a copyright agent | Safe harbor needs an agent designated with the US Copyright Office (renewed every 3 years) and named on the site. That filing is outside the code |

`subscription-terms-missing` was scoped as a rule but ships as the C4 lead: "next to the button" can only be
approximated as "in the same file", and it stays a lead until a sample shows it can be a rule without crying wolf.

How noisy the three rules are: on the 21 pre-2022 human releases in [precision.md](precision.md), `google-fonts-remote`
fires 3 times, all in Laravel's own error-page layouts, which do load fonts from Google, and the other two report
nothing. On 80 repositories of [the AI sample](ai-sample.md) it fires 22 times in 18, each a real load from Google's
servers (a stylesheet `@import`, a link or preconnect, or a script that adds one). On the 13 human-built apps that CI
also checks ([security.md](security.md#false-alarms-on-human-code)) it fires 4 times, in CTFd's and Kutt's themes, all
real loads. None of the samples has a replay tool with masking off or a marketing email template, so those two rules
are measured only by their tests so far.

## Readiness checklist

`tellsweep audit --readiness` prints a third sheet: the operations half of a launch review. The security and
compliance sheets ask whether the code does something dangerous; this one asks whether the things around the code
exist at all, and R13 to R23 ask it of the security work around the code. Each item is a presence check over the whole project, with the file that shows it, and comes back
`found`, `missing`, `by hand` (the answer lives in a dashboard, not the repository) or `n/a` (a library has no
account deletion to check). It reads dot folders the scan skips, since `.github/workflows` and `.github/dependabot.yml`
are where CI and dependency updates live. It adds no rules and changes no exit code.

| Item | Found when the files show | Missing means |
|---|---|---|
| R1. Unit and integration tests | Test files: `*.test.*`, `*_test.*`, `test_*.py`, `*_spec.rb`, `tests/` | No test code at all; a `package.json` still holding npm's placeholder test script is named |
| R2. End-to-end tests | A Playwright, Cypress or WebdriverIO config, an `e2e/` folder, `*.cy.*` files | A site with pages and no browser tests. `n/a` without pages |
| R3. CI pipeline | GitHub Actions, GitLab CI, CircleCI, Azure Pipelines, Jenkins, Bitbucket and others; whether a workflow runs a test command | No CI file. A workflow that only deploys is `found` with a note |
| R4. Dependency updates and scanning | Dependabot or Renovate config, or an audit step in CI (`npm audit`, osv-scanner, Snyk, pip-audit, Trivy and the like) | Neither. A `package.json` with no lockfile beside it is named either way |
| R5. Error tracking | An error tracker in a manifest (`@sentry/node`, `sentry-sdk`, Bugsnag, Rollbar, Honeybadger, Datadog, New Relic, OpenTelemetry) or its init call | An app with none. A name in a comment or a string does not count |
| R6. Health check | A `/health`, `/healthz` or `/status` route, or a health check in a Dockerfile, compose file, Kubernetes manifest, `fly.toml` or `render.yaml` | A server with neither. `n/a` for a static site |
| R7. Account deletion | A delete-account route or call (`auth.admin.deleteUser`, `deleteAccount`, `DELETE FROM users`, a "Delete my account" button) | Sign-up and nothing that deletes a user. Apple requires in-app deletion for apps with sign-up |
| R8. Database migrations and rollback | A migrations folder (Supabase, Prisma, Knex, Alembic, Rails, Laravel, Drizzle); how many have a down step | A SQL database client or `schema.prisma` with no migrations. MongoDB alone is `n/a` |
| R9. Indexes on foreign keys | Every foreign key in the SQL migrations and Prisma schema has an index, unique or primary key that starts with it | The keys without one, listed. Postgres does not index a foreign key on its own |
| R10. A second environment | `.env.staging`, a staging or preview deploy in CI, `vercel.json` or `netlify.toml` (preview deploys) | Never `missing`: a host's branch deploys often leave no file, so it is `by hand` |
| R11. Backups and disaster recovery | Never `found`: backup schedules live in the database provider's settings | Always `by hand` when there is a database |
| R12. Load testing | k6, Artillery, Locust or autocannon scripts | `by hand` |
| R13. Threat model | A file named for one, or a Markdown heading that names one | A server or smart contracts and neither. A page in a wiki counts, and doesn't show here |
| R14. Written invariants | Foundry `invariant_*` tests, Echidna, Medusa or Certora files, Hypothesis state machines, or a file or heading that names invariants | Smart contracts with none. `by hand` for other apps |
| R15. Fuzz and property tests | Foundry tests that take arguments, Echidna, Medusa, fast-check, Hypothesis, proptest, Go fuzz targets; says so when no CI file runs on pull requests | Smart contracts with none. `by hand` for other apps |
| R16. Automated review on pull requests | A CodeRabbit, Greptile, Ellipsis, PR-Agent, Bugbot or Gemini review config, or a pull request workflow that runs an AI reviewer or static analysis (CodeQL, Semgrep, Slither) | Never `missing`: a review bot installed as a GitHub App leaves no file, so it is `by hand` |
| R17. Incident response plan | A file named for incidents or on-call, or a heading for incident response. Contracts with a pause switch are listed | Never `missing`: many teams keep the plan private on purpose, so it is `by hand` |
| R18. Key list and rotation | Never `found`: the list doesn't belong in a repository | Always `by hand`, with the names (never the values) of the secrets that the code, CI and `.env` examples mention, to start the list from. `.env` itself is not opened |
| R19. Admin access and work laptops | Never `found` | Always `by hand`. Contracts that give an owner or role special powers are listed |
| R20. A wait before new package releases install | `min-release-age` (npm, days), `minimumReleaseAge` (pnpm, minutes; Bun, seconds) or `npmMinimalAgeGate` (Yarn) of a day or more | The setting is there and comes to less than a day, often a unit mistake. Not set is `by hand`: pnpm 11 and recent Yarn 4 wait a day by default, npm does not |
| R21. GitHub Actions pinned to a commit | Every action from another repository has a full commit SHA | Some run from a tag or branch, third-party ones named first |
| R22. Secret scanning before a commit lands | gitleaks, TruffleHog, GitGuardian, detect-secrets and the like in a hook, CI or their own config | Never `missing`: GitHub's push protection is a repository setting, so it is `by hand` |
| R23. A cap on AI spending | Never `found`: the limit lives in the provider's billing page | Always `by hand` when code calls a paid model, with those files and whether they set a token limit |

"found" means the files show it, not that it works: a test suite can be empty and an alert can go to nobody.

On the first 60 repositories of [the AI sample](ai-sample.md) (the account deletion, error tracking and index results checked by hand, the rest spot-checked): 34 have no test files, 38
no CI, 50 no dependency updates or audit step, 40 of 44 apps no error tracker, 11 of 15 apps with sign-up no way to
delete an account, 12 of 20 with a SQL database no migrations (4 of them Prisma with `db push`), and 11 of the 12 with
SQL migrations or a Prisma schema have foreign keys with no index (from 2 to 73). Tuning took out a service worker's
`register()` and a Blender add-on's taken as sign-ups, `connectedUsers.delete()` taken as account deletion, agent
spec folders and `__init__.py` taken as tests, `/health` in scripts, and trackers named only in a lockfile, a comment
or a scanner's own patterns.

R13 to R23 were run on the same 60 repositories, the 13 human-built apps in `bench/apps.json` and 11 smart contract
projects (Uniswap v4, Aave v3, Morpho Blue, OpenZeppelin, Solady, Solmate, Compound, Maker's dss, ENS, Scaffold-ETH 2 and a
Foundry template), and every `found` was read. Of 40 AI-built repositories with a server or contracts, 4 name a threat
model, 3 write down an invariant and 1 has an incident plan. None of the 13 human apps has any of the three, so a
`missing` here says the work isn't written down, not that an AI skipped it. Of the 11 contract projects, 7 test or
prove invariants and 8 fuzz. Tuning took out deploy runbooks taken as incident plans, workflows that only read
`github.event.pull_request`, contract addresses and timeouts taken as secrets (`X_TOKEN_ADDRESS`,
`AUTH_PASSWORD_TIMEOUT`), copies of OpenZeppelin listed as the project's own contracts, a mailer's `generateContent()`
taken as a Gemini call, and `api.openai.com` in a content security policy taken as one.

Pinned Actions are rare on both sides: 20 of the 22 AI-built repositories that use Actions run some from a tag or
branch, and so do all 9 of the human apps that do and 8 of the 10 contract projects.

### Which items matter for which project

The line under the sheet's title says what the files look like, and which items to start with. It is a guess, so no
item is hidden because of it; items that can't apply come back `n/a` as before.

| Kind | Seen from | Start with |
|---|---|---|
| A website with no backend | Pages, and no routes, server framework or database client | `--preset launch` and `--preset security` for the site; most of this sheet is for apps |
| An app with a backend | Routes, a server framework or a database client | R1, R5, R6, R11, R17, R20 to R23 |
| Holds keys or value | Smart contracts, or a wallet library beside a private key or seed phrase in the environment | R13 to R19 |

Checks of the live site stay outside, because tellsweep never goes online: the certificate and when it expires, a 200
from the deployed page, SPF, DKIM and DMARC on a domain that sends mail.

Two habits stay out because a pattern can't judge them: writing custom logic where a library would do, and rebuilding
code the project already has. A clone detector such as jscpd finds copies, and the agent skill below asks both.

## Hand it to a coding agent

The items marked "not checked" are where a coding agent earns its keep, because it can read the handlers the sheet
lists and follow the data. [skills/tellsweep-audit/SKILL.md](https://github.com/RunTimeAdmin/tellsweep/blob/main/skills/tellsweep-audit/SKILL.md) is a ready-made
skill for Claude Code (copy the folder into `.claude/skills/`) and works as a prompt for any other agent. It runs
`tellsweep audit`, then goes item by item through the listed files and reports each hole with the file, the line,
how to reproduce it and the fix, and says plainly which items it could not settle from the code.

An agent's review is a second pass, not a pen test. Anything with money or personal data behind it deserves a person
who tries the attacks on a running copy.

## How noisy the new rules are

0.18.0 adds `client-price-trusted`, `role-from-request`, `login-no-rate-limit`, `admin-route-no-auth`,
`static-serves-root`, `upload-unsafe-name` and `prompt-injection-system`, and widens `unsanitized-html` and
`webhook-unverified`. On the 21 pre-2022 human releases in [precision.md](precision.md) they report nothing. On the
200 repositories in [the AI sample](ai-sample.md) (mostly JavaScript front ends, few servers) they fire 17 times in
5 repositories, each read by hand:

| Rule | Findings | Repositories | What they were |
|---|---|---|---|
| `role-from-request` | 15 | 3 | Admin pages, API routes and middleware deciding who is an admin from Supabase `user_metadata.role` (14 in 2 apps, one of them a Postgres trigger copying the sign-up's `role` into `profiles`), and a sign-up that stores `role` from the body |
| `client-price-trusted` | 1 | 1 | A Supabase Edge Function that charges whatever `amount` the browser sends, with the Stripe secret key also taken from the request |
| `login-no-rate-limit` | 1 | 1 | An Express `/api/login` comparing plain-text passwords, with no limiter anywhere |
| `unsanitized-html`, `webhook-unverified` | 0 new | | The widened checks found nothing beyond the 0.16.0 findings |

Tuning on the sample took out an admin user-creation route guarded by a role check, a profile (not a user) created
from the request body, directory listings and database rows whose `.name` looked like an upload's, two LLM proxies
that pass the caller's system prompt through on purpose, and a template string read past its end.

The sample has almost no admin APIs, Dockerfiles or file uploads, so `admin-route-no-auth`, `static-serves-root` and
`upload-unsafe-name` have no hit rate to show yet; the test suite holds the cases they catch and the near misses they
leave alone.

0.44.0 adds `ai-route-no-auth` and `supabase-open-read-policy`. The table is from the 197 repositories of the AI sample
that could still be cloned and the 193 of [bench/ai-fresh.json](https://github.com/RunTimeAdmin/tellsweep/blob/main/bench/ai-fresh.json), each finding read by an AI agent, not a person:

| Rule | Findings | Repositories | What they were |
|---|---|---|---|
| `ai-route-no-auth` | 11 | 6 | Five Next.js and Express files and six Supabase Edge Functions that pass a request to OpenAI, Gemini, Groq or Lovable's gateway. None has a check in the code; whether each is deployed can't be told |
| `supabase-open-read-policy` | 6 | 2 | `profiles` with phone numbers, `app_users` with emails, and two boards whose posts carry a `password` column (each policy is in two migrations) |

Both were tuned on these repositories, so the numbers show what they catch, not how precise they are. The human sets
report nothing, which says little here: they are from before 2022 and hold no Supabase project and no model calls.

0.45.0 adds `supabase-service-role-client`, `stripe-webhook-parsed-body` and `vercel-cron-unauthenticated`. On those same
390 repositories, 34 larger open source apps and the two human sets they report nothing. To see them fire at all, we
searched GitHub for files that hold the words each rule looks for and cloned 460 of the repositories that came back.
Every finding was read by an AI agent, not a person:

| Rule | Findings | Right | The wrong ones |
|---|---|---|---|
| `vercel-cron-unauthenticated` | 21 | 19 | Two public endpoints that a cron job also calls to keep a cache warm |
| `stripe-webhook-parsed-body` | 12 | 11 | A test helper that rebuilds Stripe's exact bytes on purpose |
| `supabase-service-role-client` | 5 | 4 | A set-up page that only tests whether the key is there (in a browser it never is) |

The first run was noisier, and the rules changed because of it: scripts kept under `public/`, health checks and
keep-alive pings, code quoted in a string, and another vendor's `constructEvent` no longer count. So these are numbers
from the set the rules were tuned on, and the search picked repositories likely to have the problem. They don't say how
common it is. In the same run, `admin-route-no-auth` at P1 (a handler that changes data) fired once, on a route that
hands the request to another route's handler. That shape is P2 now, which leaves the P1 level with no real hit to show.
