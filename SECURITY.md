# Security

## Reporting a problem

Please don't open a public issue for a security problem. Use GitHub's private reporting instead:
**Security → Report a vulnerability** on this repository. You'll get a reply within a week.

Things worth reporting:

- tellsweep printing a secret it found instead of masking it
- a crafted file that makes tellsweep hang, crash or read outside the folder it was pointed at
- `--fix` changing or deleting something other than the debris it reports

## What tellsweep is not

tellsweep is a static linter. It reads files as they are now and sends nothing anywhere. It is not a secret
scanner for git history, a dependency auditor or a vulnerability scanner. For those, pair it with Gitleaks or
TruffleHog (history), OSV-Scanner or `npm audit` (dependencies), and Semgrep or CodeQL (code).

If tellsweep finds a live key in your project, treat the key as leaked: rotate it first, then remove it.
