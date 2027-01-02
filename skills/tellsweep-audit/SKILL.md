---
name: tellsweep-audit
description: Audit a web app's code for 16 common holes (admin routes, IDOR, frontend keys, price trust, negative quantities, webhooks, coupons, signup roles, login and OTP limits, prompt injection, XSS, uploads, exposed .env or .git, SQL injection, open AI routes, open databases). Use when asked to security-review or audit an app before launch.
---

# App audit with tellsweep

You are reviewing this repository for the 16 holes below. tellsweep finds the ones a pattern shows; you settle the
rest by reading the code it points you to. Report what you can prove from the code, and say plainly what you can't.

## 1. Run the sheet

```
npx tellsweep audit
```

(Inside the tellsweep repo itself, `node tellsweep.mjs audit <app folder>`.) It prints the findings of the app security
rules, then the 16 items. Each item has the rules that cover it, a "check" line, and a "read" line listing files.

## 2. Confirm every finding

For each finding, open the file and decide: real, or a false alarm (say why). A real one goes in the report.

## 3. Work the 16 items

For each item, read the files on its "read" line (and anything they call) and answer its "check" question:

1. Exposed admin routes and cron jobs: every admin page and API checks the session and the admin role on the server, not only in the UI. Every route a scheduler calls checks a secret.
2. IDOR: every lookup by an id from the URL or body also filters by the signed-in user, or checks ownership after.
3. API keys in frontend code: no secret reaches the browser bundle; anything that did needs rotating.
4. Client-side price trust: the server computes prices, discounts, shipping and totals from ids; it never charges an amount the client sent.
5. Negative quantities: quantities and amounts are validated on the server as whole numbers, above zero, with a cap.
6. Unverified payment webhooks: each webhook verifies the signature on the raw body (never a parsed one) before acting, and handles an event id once.
7. Coupon reuse: each redemption is recorded per user and checked in the same transaction that applies it (no race).
8. Role escalation at signup: sign-up and profile updates cannot set role, admin flags, plan or credits; roles never come from user-editable metadata.
9. Missing rate limits on login and OTP: these routes are limited per IP and per account, and OTP codes die after a few wrong tries. Reset links work once and expire, and no answer tells a stranger which emails have accounts.
10. Prompt injection: user text (and pages, emails, files the model reads) stays out of system prompts, and the model's tools can do no more than the user may.
11. XSS in user fields: user-written fields render as text, or are sanitized after Markdown becomes HTML.
12. Unsafe file uploads: size limit, type checked by content, server-chosen name, stored outside the web root, served as an attachment (an SVG or HTML file on the app's own domain runs scripts).
13. Exposed .env or .git: the web server serves only a build or public folder; .git and .env never reach it.
14. SQL injection: every query is parameterized, including raw ORM queries and dynamic ORDER BY or column names.
15. AI routes anyone can call: every route that calls a model requires sign-in, limits each user, and caps input size and output tokens on the server.
16. A database open to the browser: with only the public key, a signed-out visitor reads and writes nothing private, and a signed-in user reaches only their own rows.

## 3b. Legal-risk items (only when asked)

If the person asks about compliance or legal risk, run `npx tellsweep audit --compliance` instead. After the 16 items it
prints C1 to C6: Google Fonts from Google (GDPR), session replay recording inputs (CIPA), marketing email without an
unsubscribe link or postal address (CAN-SPAM), renewal terms next to the subscribe button (California auto-renewal
law), age at signup (COPPA) and a DMCA agent for uploads. Read the listed files the same way, but report what the code
shows and what it can't (who the site is for, a Copyright Office filing, a dashboard setting), and say that it is
engineering triage, not legal advice.

## 3c. Launch readiness (only when asked)

If the person asks whether the app is ready to launch, add `--readiness` (`npx tellsweep audit --readiness`, with
`--compliance` too if they want the legal items). After the other sheets it prints R1 to R23: tests, e2e, CI,
dependency updates, error tracking, a health check, account deletion, migrations, foreign-key indexes, staging,
backups, load tests, a threat model, written invariants, fuzz tests, automated review on pull requests, an incident
plan, a key list, admin access, a package install delay, pinned Actions, secret scanning and an AI spending cap, each found, missing, by hand or not applicable, with the file that shows it. Copy that
evidence into the report rather than working it out again. For "found", check it does the job (the tests cover
sign-up and payments, the workflow runs them); for "by hand", say what to open (the database provider's backup
settings, the uptime monitor) instead of guessing. R18 lists the names of the secrets the files mention: use it to start
the person's key list, never print a value, and tell them to keep the finished list out of the repository. The line under the title says what
kind of project it looks like and which items matter first; correct it if the guess is wrong. Then answer
two things no pattern can: does the app hand-write something its framework or a well-known library already does (auth,
sessions, crypto, payments, token standards), and is the same helper written twice? Name the files.

## 4. Report

One section per item, in order. For each hole: file and line, what an attacker does (a request they could send), the
fix, and how sure you are. For each item with nothing found, one line saying what you read. End with the items you
could not settle from the code (a limit set at the host, a policy in a provider's dashboard) and the test on the
running app that would settle them. Don't change code unless asked.
