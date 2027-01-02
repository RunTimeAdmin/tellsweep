# App security

A "securitymaxxing your vibe-coded app" list goes around: 30 things to fix before strangers find them. Some of it
shows in the files in the repository: a key in the frontend, SQL built from strings, CORS open to every site, a
Firebase database left in test mode. That part is what `--preset security` runs:

```
npx tellsweep --preset security
```

The rest needs the running app, a person reading the code, or a provider's dashboard, and this page says which tool
or check covers it instead. tellsweep does not guess at those. A shorter 16-item list (IDOR, price trust, coupon reuse
and the like) has its own page and command: [audit.md](audit.md), `npx tellsweep audit`.

The security rules are off unless asked for. They look for holes in an app, not for signs that AI wrote it, so a plain
`npx tellsweep` and existing CI runs are unchanged. To keep one on all the time, name it in `.tellsweeprc.json`:

```json
{ "rules": { "sql-string-built": "P1", "supabase-no-rls": "P1" } }
```

They skip tests, fixtures, examples and docs folders, which show insecure code on purpose. tellsweep is a first pass,
not a security audit: a clean run means none of these patterns is in the files, not that the app is safe.

`--preset security` (and `tellsweep audit`) exits 1 on a P1 finding unless you set `--fail-on` or `failOn`
yourself. The security rules are all P1 or P2, so the P0 default that the other presets use would pass a run that
reports string-built SQL. `--fail-on P2` is stricter; `--fail-on P0` reports without failing on any of them.

## The checklist, item by item

Of the 30 items, tellsweep checks 6 as far as the files can show, checks 19 in part, and leaves 5 to other tools.

| # | Item | tellsweep | Rules |
|---|---|---|---|
| 1 | Move every API key out of your frontend | Checked: live-looking keys anywhere, server-only keys named `VITE_` or `NEXT_PUBLIC_`, a Vite `define` or `next.config` `env` that inlines a key, Supabase's service_role key read in browser code | `secret-in-code`, `public-env-secret`, `supabase-service-role-client` |
| 2 | Add .env to .gitignore before your first commit | Checked: a `.env.example` whose `.gitignore` doesn't cover `.env`, a `.env` or `.env.backup` already in git, a server or Dockerfile that serves the project folder (and with it `.env` and `.git`) | `env-not-ignored`, `committed-env-file`, `backup-file`, `static-serves-root` |
| 3 | Rotate any key that ever touched GitHub | Partly: keys in the files today. Keys in old commits need a history scan ([gitleaks](https://github.com/gitleaks/gitleaks) `git` or [TruffleHog](https://github.com/trufflesecurity/trufflehog)); rotating is done in each provider's dashboard. A Django, Flask or Rails session signing key written into the code counts too | `secret-in-code`, `committed-env-file`, `signing-key-in-code` |
| 4 | Turn on Row Level Security for every table | Partly: Supabase tables created in SQL files with RLS never enabled, policies that let users write their own credits or role or let anyone write a payments table or read private columns, `security definer` functions that skip RLS for anyone, and Firebase rules in test mode or open to writes. Tables made in the dashboard: run Supabase's Security Advisor | `supabase-no-rls`, `supabase-open-read-policy`, `supabase-user-edits-billing`, `supabase-open-write-policy`, `supabase-definer-exposed`, `open-database-rules` |
| 5 | Never trust the client. Validate on the server | Partly: a payment charged at an amount read from the request, a role or admin flag taken from the sign-up body. The rest needs a person (or a reviewer such as Semgrep) to read each handler; `tellsweep audit` lists where | `client-price-trusted`, `role-from-request` |
| 6 | Check auth on every API route, not just the UI | Partly: `/admin` routes in a file with no session, token or role check anywhere and no middleware covering them, and routes `vercel.json` runs as cron jobs with no check on the caller. Which other routes are meant to be public is a judgment call | `admin-route-no-auth`, `vercel-cron-unauthenticated` |
| 7 | Check ownership: can user A read user B's data? | Not checked: test it on the running app with two accounts (Burp Suite's Autorize does this) | |
| 8 | Rate limit login, signup and password reset | Partly: login, OTP and reset routes the app handles itself, in a project with no rate limiter anywhere. A limit at the host is invisible: test the live endpoints | `login-no-rate-limit` |
| 9 | Rate limit your AI endpoints | Partly: a route that calls a paid model with no sign-in check in its file, in a project with no rate limiter, quota or credits anywhere. A signed-in user with no limit is not reported | `ai-route-no-auth` |
| 10 | Set hard spending caps on OpenAI, Anthropic and your cloud | Not checked: caps live in each provider's billing settings | |
| 11 | Use parameterized queries. No string-built SQL | Checked: values pasted into SQL with template literals, f-strings, `+`, `%`, `.format` or `Sprintf` | `sql-string-built` |
| 12 | Sanitize user input before rendering it (XSS) | Partly: values rendered as raw HTML (`dangerouslySetInnerHTML`, `v-html`, `{@html}`) with no sanitizer, and Django templates with `'autoescape': False`, server responses with request input in the HTML, `innerHTML` fed the page URL. Other `innerHTML` and server templates with escaping turned off by hand are not read | `unsanitized-html` |
| 13 | Lock CORS to your own domains, never "*" | Checked: `cors()` with no options, `origin: '*'`, a `*` header in code or host config, Python and Go equivalents, any origin with credentials | `cors-wildcard` |
| 14 | Use HTTPS everywhere with HSTS on | Partly: pages loading files over `http://`, certificate checks turned off in code or in a cloudflared tunnel, no HSTS header anywhere. The redirect to HTTPS lives on the host: check the live site | `mixed-content`, `tls-verify-off`, `no-security-headers` |
| 15 | Set secure, httpOnly, sameSite cookies | Partly: login cookies without `httpOnly`, `secure: false`, tokens in `document.cookie`. A missing `sameSite` is not reported (browsers default to Lax) | `insecure-cookie` |
| 16 | Use passkeys or a real auth provider; argon2 or bcrypt only | Partly: passwords through MD5 or SHA, or base64. Whether to use a provider is a design choice | `weak-password-hash` |
| 17 | Expire sessions and tokens | Partly: JWTs signed with no expiry. Session lifetimes in an auth provider's settings are not visible | `jwt-no-expiry` |
| 18 | Add CSRF protection on state-changing requests | Not checked: what is needed depends on the framework and how cookies are set. Most frameworks have it built in; check it is on | |
| 19 | Validate file uploads by type and size; store them outside your app server | Partly: upload middleware with no size limit, files saved under the name the client sent. The type check and where files land need a person | `upload-no-limit`, `upload-unsafe-name` |
| 20 | Make storage buckets private by default | Partly: buckets made public in code, SQL or Terraform (Supabase, S3, GCS). Buckets made in a dashboard are not visible | `public-bucket` |
| 21 | Verify webhook signatures | Checked for Stripe, GitHub, Clerk, Lemon Squeezy, Paddle, Razorpay, PayPal and Shopify: a handler acting on an event in a project that never verifies one, and a Stripe check run on a parsed body, which refuses every real event | `webhook-unverified`, `stripe-webhook-parsed-body` |
| 22 | Never return stack traces or raw errors to users | Partly: stack traces in responses, Flask and Django debug mode left on, Rails' full error pages in production, Spring Boot's `include-stacktrace=always`. `err.message` passed through is not reported, since many are meant for the user | `stack-trace-response`, `debug-mode-on` |
| 23 | Strip secrets and PII from your logs | Partly: passwords, tokens and keys passed to a logger by name. Personal data (emails, addresses) is too common in logs to report without a person | `secret-in-log` |
| 24 | Run npm audit and update vulnerable packages | Not checked: run `npm audit`, [osv-scanner](https://github.com/google/osv-scanner) or turn on Dependabot. tellsweep never goes online | |
| 25 | Check that the packages your AI suggested actually exist | Partly: imports no manifest declares, often a made-up name. Whether a declared package is real and safe needs the registry: `npm view <name>`, or Socket | `phantom-import`, `py-undeclared-import`, `go-undeclared-import`, `rust-undeclared-crate` |
| 26 | Guard LLM features against prompt injection, including hidden text | Partly: invisible characters hidden in agent instruction files, skills and MCP configs (and Trojan Source controls in any source file), and request text pasted into a system prompt. The rest of your app's LLM features need design review and testing (promptfoo's red team, for one) | `hidden-instruction-char`, `bidi-control-in-code`, `prompt-injection-system` |
| 27 | Never give your coding agent prod keys or let it run tools without approval | Checked as far as the repo shows: permission prompts turned off, MCP tools approved in advance, filesystem servers given the whole disk or home folder, keys written into MCP configs. Keys in someone's shell are not visible | `agent-permission-bypass`, `mcp-auto-approve`, `mcp-inline-secret`, `mcp-broad-filesystem` |
| 28 | Audit every MCP server and agent skill before you install it | Partly: unpinned and shell-wrapped MCP servers, skills and hooks that fetch and run remote code, hidden text. Reading the server's own code is still yours. [agent-benchmark.md](agent-benchmark.md) has the skill benchmark | `mcp-unpinned-server`, `mcp-unfrozen-launcher`, `mcp-shell-wrapper`, `agent-remote-exec`, `hidden-instruction-char` |
| 29 | Add security headers (CSP with frame-ancestors, HSTS, nosniff) | Partly: a server or host config that sets none of them. Whether the policy is strict enough needs the live site: [securityheaders.com](https://securityheaders.com) or Mozilla Observatory | `no-security-headers` |
| 30 | Ask your AI to attack your app before someone else does | Not checked: that is the next step after this one. Claude Code's `/security-review`, Semgrep, or an OWASP ZAP baseline scan of the live site | |

The preset also runs the rest of the `secrets`, `mcp` and `agent` categories.

## How often AI-built apps trip these

Run over the 199 repositories still online in [the AI sample](ai-sample.md) (tellsweep 0.40.0, December 2026), the 31 app
security rules fire in 73, with P1 findings in 12. As findings and the number of repositories they are in (the
other nine rules found nothing):

| Rule | Findings | Repositories |
|---|---|---|
| `cors-wildcard` | 108 | 34 |
| `no-security-headers` | 33 | 33 |
| `unsanitized-html` | 14 | 8 |
| `env-not-ignored` | 7 | 6 |
| `supabase-definer-exposed` | 9 | 5 |
| `public-bucket` | 9 | 5 |
| `secret-in-log` | 6 | 5 |
| `supabase-no-rls` | 84 | 3 |
| `role-from-request` | 15 | 3 |
| `stack-trace-response` | 10 | 3 |
| `supabase-user-edits-billing` | 6 | 3 |
| `insecure-cookie` | 4 | 3 |
| `tls-verify-off` | 4 | 3 |
| `debug-mode-on` | 2 | 2 |
| `sql-string-built` | 4 | 1 |
| `weak-password-hash` | 3 | 1 |
| `supabase-open-write-policy` | 3 | 1 |
| `upload-no-limit` | 1 | 1 |
| `open-database-rules` | 1 | 1 |
| `webhook-unverified` | 1 | 1 |
| `client-price-trusted` | 1 | 1 |
| `login-no-rate-limit` | 1 | 1 |

Most `cors-wildcard` findings are the `corsHeaders` object from Supabase's Edge Function template. With sign-in by an
`Authorization` header rather than a cookie that is a smaller risk than it sounds, so it stays P2: lock it down when
the function returns anything private. The public buckets are mostly avatars and gallery photos, which can be public
on purpose. The one `webhook-unverified` finding is a payment webhook whose `verifyWebhookSignature()` logs "not
implemented" and returns true; the sample's other two Stripe handlers call `constructEvent`.

## False alarms on human code

Two sets of human code, both from before 2022, and both checked in CI: `node bench/corpus.mjs --check` fails a pull
request when any security or compliance rule fires more often there than `bench/corpus-results.json` records, or
when one that fired goes silent. Until 0.28.0 only the tell rules had that gate.

**The 21 releases in [precision.md](precision.md)** (Django, Rails, Laravel, Express and the rest) are libraries and
frameworks, which hold few of the holes these rules look for. The security rules report 2 findings there, both
`weak-password-hash` in Django's `hashers.py`: the legacy MD5 and SHA-1 hashers Django keeps on purpose for old
databases. Libraries implement these patterns; apps should not. `google-fonts-remote` adds 3 in Laravel's error
pages, which do load fonts from Google.

**13 human-built apps** ([bench/apps.json](https://github.com/RunTimeAdmin/tellsweep/blob/main/bench/apps.json)) are where the rules can actually be wrong: web apps
with sign-in, uploads, admin pages and APIs. NodeBB, Ghost, Outline, Kutt, Uptime Kuma and Etherpad on Node;
CTFd, Redash, Baby Buddy, Paperless-ng and Mealie on Python; Monica and Firefly III on Laravel. 14,640 files, each
tagged between December 2020 and October 2021. None of them had been used to tune a rule before.

The first run over them reported 69 findings. 23 came from three rule bugs, fixed in 0.28.0 with tests:
`admin-route-no-auth` didn't know CTFd's `@admins_only` decorator (17), `weak-password-hash` took NodeBB's SHA-512
pre-hash in front of bcrypt for storage (2), and `upload-no-limit` flagged formidable, which caps a file at 200 MB
by default (4). Fixing rules on the set they are measured on is the same trap as tuning on the AI sample, so the
remaining 46 are reported as they stand, read one by one:

| Rule | Findings | Real | False alarm | Can't tell | What they were |
|---|---|---|---|---|---|
| `cors-wildcard` | 11 | 0 | 11 | 0 | Public APIs open to every site on purpose (Ghost's Content API, Kutt's and Etherpad's HTTP APIs) and Outline's static files |
| `unsanitized-html` | 13 | 2 | 9 | 2 | Real: Mealie renders recipe names with `v-html`. False: HTML the app builds from its own strings, translations and server templates. Can't tell: two Firefly III messages whose text comes from elsewhere |
| `insecure-cookie` | 7 | 2 | 5 | 0 | Real: Outline's `accessToken` cookie readable by scripts. False: a cookie set in the browser (it can't be `httpOnly`), and cookies holding a team list, a sign-in hint and OAuth state |
| `google-fonts-remote` | 4 | 4 | 0 | 0 | CTFd's and Kutt's themes load fonts from Google |
| `jwt-no-expiry` | 3 | 3 | 0 | 0 | Outline's and Uptime Kuma's session tokens, and Redash's token for the Uptycs API |
| `tls-verify-off` | 2 | 2 | 0 | 0 | Outline's database connection, Redash's release script |
| `sql-string-built` | 2 | 0 | 2 | 0 | Outline migrations building SQL from their own query results, with no request input |
| `upload-no-limit` | 1 | 1 | 0 | 0 | Ghost's upload middleware, `multer` with no `limits` |
| `no-security-headers` | 1 | 1 | 0 | 0 | Uptime Kuma 1.0.0 sets no security headers |
| `secret-in-log` | 1 | 0 | 1 | 0 | NodeBB's setup prints the admin password it just generated, for the person installing it |
| `debug-mode-on` | 1 | 0 | 1 | 0 | CTFd's `serve.py`, its development server |

46 findings: 15 real, 29 false alarms, 2 that need the rest of the app to judge. Baby Buddy and Paperless-ng have
none. All are P2 except Outline's two migrations (P1, both false alarms). One in three is real, and the table says
where the noise is: `cors-wildcard` can't tell an API meant to be public from one opened by accident, and `v-html`
is often fed the app's own strings. Read a P2 from those two rules as "look at this", not "this is a hole". The
other P1 security rules (open database rules, unverified webhooks, prices and roles taken from the request, signing
keys in code) report nothing on these apps after the fixes, so this set can't yet say how often they are wrong.

The tuning on the AI sample took out `{_COLUMNS}`-style constants, table and column names pasted into SQL, a list
of `?` placeholders, React components that set a CORS header on their own fetch, cookie options built by a helper,
and `token` on its own in logs (AI apps stream text tokens). Those numbers are on the same sample the rules were
tuned on; the 13 apps are the check that wasn't. The next batch of apps should be added untouched, as a new
held-out set, before any rule is changed because of it.

## Framework and server defaults

Some holes are a framework's setting, not a line of code. Cloudflare's
[security-audit-skill](https://github.com/cloudflare/security-audit-skill) keeps a list of them for its reviewers
(`FRAMEWORK-DEFAULTS.md`, commit 0af7d42). The ones a file can settle on its own are rules here:

| Rule | Catches |
|---|---|
| `signing-key-in-code` | Django's `SECRET_KEY`, Flask's `secret_key` or Rails' production `secret_key_base` written into the code. Anyone with the repository can sign a session as any user |
| `allowed-hosts-wildcard` | Django's `ALLOWED_HOSTS = ['*']`: the password-reset email links to whatever host the attacker sends |
| `debug-endpoint-exposed` | Spring Boot actuator `*`, `heapdump`, `jolokia` or `shutdown` on the web, the H2 console open to other machines |
| `nginx-alias-traversal` | `location /static { alias /srv/static/; }`: `/static../` reads the folder above |

The rest of that list (CSRF exemptions, proxy headers trusted, Caddy's directive order, Envoy's path handling,
Cloudflare Access policies and Workers routes) depends on what sits in front of the app or on the version in the
lockfile, so it stays with a person or with that skill.

Development, local and test settings pass, and so does a base settings file (`settings/base.py`, `common.py`) when
the same folder has production settings to replace it. On the 21 human releases in [precision.md](precision.md), and
on 19 more human-built apps tagged before 2022 that do use these frameworks (Mastodon, Discourse, GitLab, Chatwoot and
Spree on Rails; Zulip, NetBox, Saleor, Sentry, PostHog, Wagtail, Taiga, Open edX and Healthchecks on Django; JHipster,
ThingsBoard, Keycloak and mall on Spring), the new rules and checks report nothing. Tuning took out a `SECRET_KEY`
line in a docstring, Taiga's and one AI app's base settings, and JHipster's actuator list (`env`, `configprops`,
`loggers` behind an admin role). The AI sample is mostly JavaScript (one Django app, one Spring app, nine nginx
configs, no Rails), and after that tuning it has no findings either, so these rules have no hit rate to show yet.

