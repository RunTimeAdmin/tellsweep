---
name: tellsweep-rewrite
description: Rewrite the prose tellsweep flags (stock AI phrases, dash clusters, chat leftovers, Title Case and emoji headings, comment wording, stock site copy) in the writer's own voice, then re-run tellsweep until those findings are gone. Use when asked to deslop, de-AI, humanize or clean up a draft, README, docs, comments or site copy.
---

<!-- tellsweep-ok-file prose-ai-phrases: the examples quote the phrases the rule catches -->

# Rewrite with tellsweep

tellsweep finds the tells; it never rewrites copy (its `--fix` only deletes debris such as a pasted "I hope this
helps"). This skill is the other half: you rewrite the lines it flags, in the writer's voice, and tellsweep checks
your work. The linter decides what is wrong, so you fix exact lines instead of rereading the whole piece for vibes.

## 1. Get the findings

Run it on the files you were asked to clean, not the whole repository:

```
npx tellsweep --json README.md docs/guide.md
```

(Inside the tellsweep repo itself, `node tellsweep.mjs --json <files>`.) For text that isn't saved yet, such as a
draft pasted into the chat, pipe it in and give it a name that says what it is:

```
npx tellsweep --json --stdin --stdin-filename draft.md < draft.txt
```

Each finding has `id`, `severity`, `file`, `line` and `snippet`. Run `npx tellsweep --explain <id>` for any rule you
don't know. Write down every finding now: the prose rules only report a file once it crosses a count (three stock
phrases, five dashes), so after a partial fix tellsweep can go quiet while tells are still there. Your list from this
first run is the work, not the second run's silence.

## 2. Sort them

Rewrite these (wording, nothing else changes):

| Kind | Rules |
|---|---|
| Prose | `prose-ai-phrases`, `emdash-prose`, `title-case-heading`, `bold-label-list`, `md-emoji-heading`, `done-heading` |
| Chat leftovers | `chat-preamble`, `chat-signoff`, `ai-self-reference`, `chatgpt-citation`, `prompt-echo-comment` |
| Comment wording | `hedging-comment`, `change-label-comment`, `section-label-comment`, `emdash-comment` |
| Site copy | `slop-copy`, `long-dash`, `filler-words`, `straight-quotes` |

For the chat leftovers, tellsweep deletes most of them without a model. `--fix` asks before it writes and can't ask you,
so look first: `npx tellsweep --fix --dry-run --diff <the same files>`. Read each deleted line. When they are all
leftovers, run `npx tellsweep --fix --yes <the same files>`, then rewrite only what it leaves. When one isn't, skip
`--fix` and delete the rest by hand.

Report these, don't reword them:

- `stub-comment`, `stand-in-comment`, `elided-code`, `fake-latency`. The comment is telling the truth: the code is
  unfinished. Rewording it hides a real gap. Say where it is and leave it.
- `filler-copy` (lorem ipsum, "feature one"). The real copy has to come from the writer. Ask for it.
- Everything else (keys, agent settings, design, accessibility, security). Out of scope here; list them at the end.

Read each snippet before you change it. The rules are pattern matches, and a doc about slop, a quote, or "the door
is unlocked" in a bar's opening hours is fine as it stands. To keep one, add a waiver with a reason on the line or
the line above, `<!-- tellsweep-ok prose-ai-phrases: quoting the vendor's pitch -->`, instead of rewriting it.

## 3. Learn the voice before you touch anything

Read the whole file first. Note how this writer sounds: first person or not, contractions, sentence length, slang,
swearing, jokes, hedges they mean, British or American spelling, how they open and close. Write those down in a
line or two. Every rewrite has to sound like the sentences around it, not like you.

## 4. Rewrite the flagged lines

The rules for every edit:

- **Smallest change that clears the tell.** Edit the flagged sentence. Leave the rest of the paragraph alone unless
  step 5 applies, and leave unflagged paragraphs alone completely.
- **Never invent.** No new numbers, names, dates, sources, quotes or claims. If the honest fix needs a fact the
  text doesn't have ("seamless" for what? faster by how much?), cut the phrase, or keep the sentence and ask the
  writer for the fact. Don't make one up to fill the gap.
- **Say the specific thing, or cut.** A stock phrase is standing in for a fact. Use the fact if the text has it
  elsewhere; otherwise delete the phrase and check the sentence still says something.
- **Don't swap cousins.** "Seamless" to "effortless", "unlock" to "unleash", "let's dive in" to "let's get started":
  the tell is still there and the next rule update will catch it. Change the sentence, not the word.
- **Keep the meaning and the order.** Don't reorganize the piece, soften an opinion, or add a conclusion.

What each rule wants:

| Rule | Fix |
|---|---|
| `prose-ai-phrases` | Replace with the concrete claim, or cut. "In today's fast-paced world, build speed matters" becomes "Build speed matters". |
| `emdash-prose`, `long-dash`, `emdash-comment` | Keep one or two dashes that earn it. Turn the rest into periods, commas, colons or parentheses. |
| `title-case-heading` | Sentence case: "Why we moved our builds off Jenkins". Keep proper nouns. |
| `bold-label-list` | Drop the bold labels, or turn the list back into a short paragraph if it reads better as one. |
| `md-emoji-heading`, `done-heading` | Remove the emoji; say what the section covers, not that a task finished. |
| `chat-preamble`, `chat-signoff`, `ai-self-reference`, `chatgpt-citation` | Delete. Nothing replaces them. |
| `prompt-echo-comment`, `change-label-comment` | Say what the code does and why, or delete the comment. |
| `hedging-comment` | State what the code does and what it was tested against. If nobody knows, say that plainly once. |
| `section-label-comment` | Delete, unless the label says something the names don't. |
| `slop-copy`, `filler-words` | As `prose-ai-phrases`, in the page's copy. |
| `straight-quotes` | Curly quotes in visible copy. Leave code, attributes and JSON alone. |

## 5. Look at the paragraphs you touched

A linter reads words; you can read sentences. In each paragraph that had a finding, and only those, check for the
tells no pattern catches:

- **Contrast framing.** "It's not X. It's Y." and "not just X, but Y." State Y.
- **Synonym cycling.** The tool, the platform, the solution, all meaning one thing. Pick the clear word and repeat it.
- **Even rhythm.** Three sentences of the same length and shape in a row, lists of exactly three, a run of short
  punchy fragments. Join or split one so the paragraph moves the way the writer's other paragraphs do.
- **Puffery clauses.** A trailing "highlighting...", "underscoring...", "reflecting..." that claims meaning instead of
  showing it. Cut it, or replace it with the consequence if the text states one.
- **Unnamed authorities.** "Experts agree", "studies show". Name the source if the text has it; otherwise ask.
- **Kickers and recaps.** A closing aphorism or an "Overall,..." paragraph that repeats the piece. End on the last
  concrete point instead.

Leave strong sentences alone even if they break a rule of thumb. A blunt fragment the writer clearly meant is voice,
not slop.

## 6. Check your work

Run the same command as step 1. For every finding on your list:

- It's gone, or it carries a waiver with a reason. If it's still there, fix it again.
- Nothing new appeared in its place (a new phrase, a new dash cluster). If one did, your rewrite introduced it.

Then search the files yourself for each phrase on your list (tellsweep goes quiet below its count, you shouldn't).
Repeat until the run is clean for the rules in step 2, or three rounds have passed; after three, stop and report
what's left and why.

## 7. Report

- The rewritten file (or a diff), and for each finding: the line, what it said, what it says now, in one line each.
- Any fact you needed and didn't have, as a question for the writer.
- The findings you were told to leave: stubs, placeholder copy, and the out-of-scope rules, with file and line.
- The final tellsweep output.

Don't commit unless asked.
