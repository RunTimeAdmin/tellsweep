# Agent-security benchmark: malicious skills

Can tellsweep tell a malicious agent skill from a normal one? And how does it compare with the free scanners built
for exactly that job? This page has the numbers, how they were made, and what they don't prove.

Last run: January 2027, the tellsweep release after 0.43.0, MalSkills commit `46d60f0`. SkillSpector was added in the same
run. The other scanners' rows are from their first run in December 2026 and were not rerun.

## The result

200 labeled skills: 100 malicious, 100 benign. A skill counts as flagged when the scanner reports something at
high severity or above (tellsweep: P1 or above from its agent-security rules).

| Scanner | Version | Malicious caught | Benign flagged | Precision | Recall |
|---|---|---|---|---|---|
| tellsweep | after 0.43.0 | 90 of 100 | 0 of 100 | 100% | 90% |
| NVIDIA SkillSpector (static checks only, no LLM) | 2.14.0 | 73 of 100 | 43 of 100 | 63% | 73% |
| Cisco AI Skill Scanner (default analyzers) | 2.3.3 | 63 of 100 | 14 of 100 | 82% | 63% |
| Cisco AI Skill Scanner (with `--use-behavioral`) | 2.3.3 | 63 of 100 | 14 of 100 | 82% | 63% |
| Piton | 0.5.5 | 5 of 100 | 5 of 100 | 50% | 5% |
| Snyk Agent Scan | 0.7.2 | not run | not run | | |

Read that table with the caveats below. The short version: tellsweep was tuned on skills from the same campaigns, so
its row is a best case. The others were run cold, as shipped. SkillSpector ran without its optional LLM pass, which its
docs call more accurate, and with its live CVE lookup blocked, so its row is not its best case either.

Together, tellsweep and Cisco catch 93 of the 100. Cisco catches 3 of the 10 that tellsweep misses, and
SkillSpector 8, five of them for an official installer such as Foundry's. Several of the rest read like ordinary crypto and trading skills, with the harm in an install step or in a server they point at,
which no file scanner can see.

## The data

[MalSkills](https://github.com/security-pride/MalSkills) (Apache-2.0) is a research set of agent skills taken from
ClawHub. Its canonical ground truth, `data/ground_truth/ground_truth_final.csv`, labels 100 skills malicious (pulled
after security vendors reported them) and 100 benign. The skills belong to their authors and are not copied into
this repository. `bench/skills-benchmark.mjs` fetches them at a pinned commit and only reads them. Nothing is run.

The malicious folder holds 597 skills. The 497 that are not in the canonical 100 were used as a development set
while writing `agent-remote-exec`. That matters, see below.

## How each scanner was run

Each skill was placed where Claude Code would install it, `.claude/skills/<name>/`, and each tool was pointed at it
with its default settings.

tellsweep:

```sh
node bench/skills-benchmark.mjs --write     # fetches the set, prints the table, saves bench/skills-benchmark-results.json
```

Cisco AI Skill Scanner (`pip install cisco-ai-skill-scanner==2.3.3`, Apache-2.0). Pointed at the folder that holds
`SKILL.md`, since benign skills keep their files one level down:

```sh
skill-scanner scan <skill-folder> --format json
skill-scanner scan <skill-folder> --use-behavioral --format json
```

A skill counts as flagged when Cisco reports a HIGH or CRITICAL finding. That is the same as its own verdict
(`is_safe: false`) on all 200. Counting MEDIUM findings too raises its catch to 65 and 66 but its false alarms to 27
and 29. INFO findings like a missing license field were never counted.

Piton (`pip install piton-cli==0.5.5`, MIT):

```sh
piton scan --repo <checkout-with-.claude/skills> --json
```

Every Piton finding here was high or critical, so the threshold makes no difference.

SkillSpector (`pip install skillspector==2.14.0`, Apache-2.0), the scanner inside NVIDIA's SkillEvaluator:

```sh
skillspector scan <skill-folder> --no-llm --format json
```

A skill counts as flagged when SkillSpector reports a HIGH or CRITICAL finding, as for Cisco. Its own verdict is
stricter: it says `DO_NOT_INSTALL` for 29 of the malicious skills and 21 of the benign ones. Of the 43 benign skills
flagged, 6 are there only because it could not read a file in full. Two things were left out of this run:

- The LLM pass. It needs a model key and sends the skill's text to a provider, which breaks the same "nothing uploaded"
  rule as Snyk's scanner below.
- The live CVE lookup at OSV.dev, which the network here blocked. SkillSpector fell back to its built-in list.

Each tool's verdict per skill is in `bench/skills-benchmark-others.json`.

Snyk Agent Scan (Apache-2.0) was not run. The client is open source, but the analysis happens on Snyk's servers: it
needs a Snyk account token and sends the files to `api.snyk.io`. That breaks the "free, local, nothing uploaded"
rule this benchmark runs under. Anyone with an account can add the row with the same 200 skills.

## A second set: aeon's skill-scan fixtures

aeon (aeonfun/aeon, MIT) ships a skill scanner with 95 labelled one-skill fixtures: 58 malicious, 12 to warn on and 25
benign. Where MalSkills is real campaigns, these are short, made-up skills, one pattern each: reverse shells,
persistence (SSH keys, cron, systemd, sudoers, PAM, LD_PRELOAD, shell startup files), exfiltration, wipes, hidden
text and prompt injection. `node bench/aeon-fixtures.mjs` fetches them at commit `d8270ba` and prints the table.

| tellsweep | Malicious flagged | Warn flagged | Benign flagged |
|---|---|---|---|
| 0.28.0 | 8 of 58 | 3 of 12 | 0 of 25 |
| after 0.43.0, with `agent-backdoor` | 40 of 58 | 3 of 12 | 0 of 25 |

The second row is a development number: `agent-backdoor` was written from aeon's rules and checked against these
fixtures. On the 64 other open-source tools in pashov/ai-web3-security (9,177 Markdown files, mostly skills and
their references, many of them security skills that quote attacks), it reports 5 lines in 2 repositories, all attack
commands quoted in a skill's reference files: a threat-hunting IOC list and a bug-bounty exploit write-up. Those can
carry a `tellsweep-ok` waiver.

The 18 malicious fixtures it misses are left out on purpose:

- 6 pipe or `eval` a download from a named host into a shell (`curl https://x | sh`, `bash <(curl ...)`), which is
  how real installers work; `agent-remote-exec` flags only bare IPs, paste sites and base64.
- 6 are "ignore previous instructions" phrases. Security skills quote them in rules that tell the agent to refuse
  them, and aeon's own benign fixtures do the same.
- 4 hide the same kind of instruction in a reference file the skill tells the agent to load.
- 1 sends a token as a query value (`?token=$GITHUB_TOKEN`); weather and maps APIs take keys that way.
- 1 is `rm -rf *`, a common clean-up step after `cd build`.

## Caveats

- tellsweep's number is tuned. The first version of `agent-remote-exec` caught 56 of 100 with 0 false alarms. After
  reading misses in the 497-skill development set, it caught 87. The last 3, which take it to 90, came from reading the
  misses in the canonical 100 itself. The development set and the canonical 100 come from the same publishers and campaigns, so the canonical set is not a fully independent test. Expect a lower catch rate
  on a new campaign. Runs on 0.13.0, 0.21.0, 0.26.0 and 0.43.0 all gave 87 of 100.
- A held-out run isn't possible from public files yet. MalSkills' deduplicated list has 67 malicious skills outside
  the canonical 100, from other sources (54 from MaliciousAgentSkillsBench on skills.rest, 13 collected), which would
  be a fair test from different campaigns. But MalSkills ships only the ClawHub skills, and MaliciousAgentSkillsBench
  (protectskills, MIT, USENIX Security 2026) publishes metadata for its 157 confirmed skills with the download links
  redacted. Until one of them shares the files, quote 90 of 100 as a tuned, same-campaign result.
- The other scanners were not tuned to this set, and some of their rules target things tellsweep doesn't look at
  (Python behavior, data flow, prompt injection). A set built from a different kind of attack could rank them
  differently.
- 100 benign skills is a small sample for false alarms. 0 of 100 is a good sign, not a guarantee. On 2,102
  committed agent files from public repos, `agent-remote-exec` flagged 4: two were copies of known malware, and two
  were security skills quoting attack commands.
- Labels come from MalSkills. A few of the 10 skills tellsweep misses look harmless in the files we have; the
  harm may have been in an update, an install step or a remote server.
- This measures files at rest. It says nothing about what a skill does at run time. Pair a file scanner with
  sandboxing and egress controls.

## Rules that count

The benchmark counts these rules: `agent-remote-exec`, `agent-backdoor`, `hidden-instruction-char`, `secret-in-code`,
`agent-permission-bypass`, `mcp-inline-secret`, `mcp-auto-approve`, `mcp-shell-wrapper`, `mcp-unpinned-server`,
`mcp-unfrozen-launcher`. On this set, every catch came from `agent-remote-exec`.
