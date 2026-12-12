# App audit checklist

A 14-item list of what to audit in a web app goes around: exposed admin routes, IDOR, API keys in frontend code,
client-side price trust, negative quantities, unverified payment webhooks, coupon reuse, role escalation at signup,
missing rate limits on login and OTP, prompt injection, XSS in user fields, unsafe file uploads, exposed `.env` or
`.git`, and SQL injection.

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
Go" instead of "rules clean". Run that language's own scanner too: gosec for Go, Brakeman for Rails, SpotBugs with
find-sec-bugs for Java and Kotlin, or Semgrep, which covers most of them.

## The 14 items

| # | Item | tellsweep | Rules | Still yours to check |
|---|---|---|---|---|
| 1 | Exposed admin routes | Partly: an `/admin` route or `app/api/admin/` handler in a file with no session, token, role or guard anywhere, and no middleware covering `/admin`; Spring actuator endpoints on the web | `admin-route-no-auth`, `debug-endpoint-exposed` | A check in the file does not mean the check is right. Request each admin route signed out and as a normal user |
| 2 | IDOR | Not checked: lists the routes that take a record id and look it up | | Does the query filter by the signed-in user? Try it with two accounts (Burp Suite's Autorize does this) |
| 3 | API keys in frontend code | Checked: live-looking keys, server-only keys named `VITE_` or `NEXT_PUBLIC_`, a Vite `define` that inlines one, a `.env` in git | `secret-in-code`, `public-env-secret`, `committed-env-file` | Rotate any key that shipped or sat in git; keys in old commits need a history scan (gitleaks, TruffleHog) |
| 4 | Client-side price trust | Partly: a Stripe, PayPal, Razorpay or similar charge whose amount or unit price is read from the request, directly or one or two steps on (`Math.round(amount * 100)`) | `client-price-trusted` | Totals, discounts and shipping computed elsewhere. Change the price in the request and see if the charge follows |
| 5 | Negative quantities | Not checked: lists the files that read a quantity from the request | | Is it a whole number above zero with a cap, on the server? Send -1, 0, 1.5 and 1000000 |
| 6 | Unverified payment webhooks | Checked for Stripe, GitHub, Clerk, Lemon Squeezy, Paddle, Razorpay, PayPal and Shopify: a handler acting on an event in a project that never verifies one, or a verify function that only returns true | `webhook-unverified` | Replays: is an event id handled only once? |
| 7 | Coupon reuse | Not checked: lists the files that mention coupons, promo codes, vouchers, referrals or gift cards | | Is each redemption recorded per user, inside the same transaction? Redeem one twice, and twice at once |
| 8 | Role escalation at signup | Partly: a user created with `role` or `isAdmin` from the request (unless the file checks it against a list or is an admin screen), the whole body poured into a new user on sign-up, admin checks that read Supabase `user_metadata`, which every user can edit, and in Supabase SQL: a policy that lets users write their own credits, plan or role, a write policy open to anyone on a payments table, and a `security definer` function anyone can call through `/rest/v1/rpc` | `role-from-request`, `supabase-user-edits-billing`, `supabase-open-write-policy`, `supabase-definer-exposed` | Other fields that grant something (plan, credits, verified). Send them in the sign-up body |
| 9 | Missing rate limits on login and OTP | Partly: a login, OTP or password reset route the app handles itself, in a project with no rate limiter or failed-attempt counter anywhere. Routes that hand off to Supabase, Firebase, Clerk, Auth0 and similar pass | `login-no-rate-limit` | A limit at the host or WAF is invisible here: test the live endpoints, and waive the finding with that reason |
| 10 | Prompt injection | Partly: request text pasted into an LLM system prompt, and invisible characters in agent instruction files. A system prompt copied whole from the request (an LLM proxy) passes | `prompt-injection-system`, `hidden-instruction-char` | Text the model reads from pages, emails or files; what its tools may do. Red-team it (promptfoo, garak) |
| 11 | XSS in user fields | Partly: `dangerouslySetInnerHTML`, `v-html` and `{@html}` with no sanitizer in the file, `res.send()` or a Flask f-string with request input in the HTML, `innerHTML` fed `location.search` or `location.hash`, Django with autoescape off | `unsanitized-html` | Server templates with escaping turned off by hand (`|safe`, `<%-`). Save `<img src=x onerror=alert(1)>` in each field and view it as another user |
| 12 | Unsafe file uploads | Partly: upload middleware with no size limit, a file saved under the name the client sent (`file.filename` without `secure_filename`, `path.join(dir, file.name)`), public buckets | `upload-no-limit`, `upload-unsafe-name`, `public-bucket` | The type check (by content, not extension) and where files are served from |
| 13 | Exposed `.env` or `.git` | Checked as far as the repo shows: `.env` in git or not ignored, `express.static(__dirname)`, `StaticFiles(directory=".")`, a Dockerfile copying the whole repo into nginx's web root with no `.dockerignore` | `committed-env-file`, `env-not-ignored`, `static-serves-root`, `backup-file` | Request `/.env`, `/.git/config` and `/.git/HEAD` on the live site: all should be 404 |
| 14 | SQL injection | Checked: values pasted into SQL with template literals, f-strings, `+`, `%`, `.format` or `Sprintf`, and Prisma's `$queryRawUnsafe` | `sql-string-built` | Dynamic `ORDER BY` and column names, ORM escape hatches (`.raw()`, `extra()`, `text()`) |

All of these rules are off unless asked for, like the rest of the security category: `tellsweep audit`,
`--preset security`, or a rule named in `.tellsweeprc.json`. They skip tests, fixtures, examples and docs folders.

## Hand it to a coding agent

The items marked "not checked" are where a coding agent earns its keep, because it can read the handlers the sheet
lists and follow the data. [skills/tellsweep-audit/SKILL.md](../skills/tellsweep-audit/SKILL.md) is a ready-made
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
