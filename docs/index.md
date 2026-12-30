---
layout: home
title: tellsweep
---

Finds AI slop in your code, docs and website. Also checks agent settings, app security and launch readiness. It's a
free, open source command-line linter and GitHub Action with no dependencies, and it sends nothing over the network.

```
npx tellsweep
```

![tellsweep finding 15 AI tells in a sample project, then --fix removing the debris and leaving 8 for a person](demo.gif)

## What it catches

- Committed AI tool files (`.claude/settings.local.json`, `.aider.chat.history.md`), pasted chat replies, ChatGPT
  citation markers, `// ... existing code ...`, `YOUR_API_KEY` placeholders, live-looking keys and imports of
  packages nothing declares.
- Stock AI prose in docs, and the generated look and copy in HTML, CSS, Tailwind classes and React components.
- Shared Claude Code, Codex, VS Code and Cursor settings that turn off permission prompts for everyone who clones the
  repo, MCP configs with inline keys or unpinned servers, skills and hooks that download and run hidden code, and
  invisible characters in `CLAUDE.md` and rule files.
- Opt-in presets for a site's launch checklist (`--preset launch`) and a first security pass over an app
  (`--preset security`).

`--fix` removes debris only, and shows you each change and asks before it makes any. It never rewrites your copy or
your code.

## Does it cry wolf?

Over 13,900 files from 21 projects released before 2022 (Django, Rails, Laravel, OkHttp, Phoenix and more), the repo
and prose rules report 94 findings, none must-fix. 61 are real mistakes a person made. Every false alarm is listed in
[precision.md](precision.md), and CI fails if any rule fires more often.

## Use it

- On your machine: `npx tellsweep`, or `npx tellsweep init` to add the config and a GitHub Actions workflow.
- In CI: the [GitHub Action](https://github.com/RunTimeAdmin/tellsweep#run-it), with annotations on the changed
  lines and a baseline for old repos.
- In Claude Code: `/plugin install tellsweep --marketplace runtimeadmin/tellsweep` adds a skill that rewrites the
  prose it flags and one that audits an app before launch.

## Read more

- [Usage and settings](usage.md)
- [Every rule](rules.md) and [what each one catches](what-it-catches.md)
- [App security preset](security.md), [audit sheet](audit.md) and [launch checks](launch.md)
- [Agent skill benchmark](agent-benchmark.md) and [evidence](evidence.md)
- [How often a finding is right](accuracy.md)
- [Source, issues and releases on GitHub](https://github.com/RunTimeAdmin/tellsweep)
- [npm package](https://www.npmjs.com/package/tellsweep)
