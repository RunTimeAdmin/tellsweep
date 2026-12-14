# Security

## Reporting a problem

Please don't open a public issue for a security problem. Use GitHub's private reporting instead:
**Security → Report a vulnerability** on this repository. You'll get a reply within a week.

Things worth reporting:

- tellsweep printing a secret it found instead of masking it
- a crafted file that makes tellsweep hang, crash or read outside the folder it was pointed at
- `--fix` changing or deleting something other than the debris it reports

## Supported versions

Fixes go into the latest release only. tellsweep is 0.x, and a fix ships as a new minor or patch release rather
than a backport, so upgrading is the way to get one.

| Version | Security fixes |
|---|---|
| Latest 0.x release (see [npm](https://www.npmjs.com/package/tellsweep)) | Yes |
| Older releases | No: upgrade |

tellsweep runs on the Node.js release lines that still get security fixes from the Node.js project (22 and later
as of December 2026).

## What happens after you report

- A reply within a week saying whether it is confirmed.
- For a confirmed problem, a fix released within 30 days, sooner for anything that leaks a secret or writes outside
  the folder tellsweep was pointed at. If it needs longer, you'll hear why and when.
- The fix is published with a GitHub Security Advisory on this repository, and a CVE is requested through GitHub for
  anything a user would need to act on. The advisory credits you by the name you choose, or not at all if you'd
  rather.
- Please keep the details private until the fixed release is out, or 90 days after your report, whichever comes
  first.

## What tellsweep is not

tellsweep is a static linter. It reads files as they are now and sends nothing anywhere. It isn't a secret
scanner for git history, a dependency auditor or a vulnerability scanner. For those, pair it with Gitleaks or
TruffleHog (history), OSV-Scanner or `npm audit` (dependencies), and Semgrep or CodeQL (code).

If tellsweep finds a live key in your project, treat the key as leaked: rotate it first, then remove it.
