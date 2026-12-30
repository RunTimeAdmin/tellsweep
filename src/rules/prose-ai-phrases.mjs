// Stock phrases that generated prose leans on. Any one of them is fine; a page full of them is a tell, so a file is
// reported only when it holds three or more (checked against Django, Flask, requests, cobra and ripgrep docs).
// The later phrases ("it's worth noting", "let that sink in") come from the lists in stop-slop, skill-deslop and
// humanizer (all MIT). The contrast ("isn't X. It's Y"), the setups ("here's the thing", "plot twist:"), the
// sourceless claims ("experts agree") and the ", highlighting its importance" tails come from no-ai-slop (MIT).
// HUMANIZER adds the rest of Humanizer's lists (MIT): closers ("read that again"), sayings ("the heart of the
// matter"), run-ups ("without further ado"), arguments with no one ("don't get me wrong"), inflated significance
// ("setting the stage for"), sales language ("nestled in"), the words models overuse ("meticulous", "interplay")
// and a document describing itself ("this section is organized"). Each group was checked on 13 pre-2022 human
// projects and found in none of their docs; phrases that were ("at its core", "now let's look") are left out.
// The last run of HUMANIZER comes from stop-slop's phrase lists (MIT: "here's why", "the truth is,", "Full stop.",
// "this matters because") and SlopMonster's vocabulary (MIT: "supercharge", "next-level", "synergy", "bespoke"),
// checked the same way; "more than just" and "it turns out" were left out because human docs use them.
import { PROSE, proseOf, hits, quoted, dropWordLists, isTranscript } from '../text.mjs';
import { SLOP } from '../site.mjs';

const CLICHE = /\bin today['’]?s (?:fast-paced|digital|ever-changing|rapidly evolving|modern) (?:world|landscape|age|era|environment)\b|\bin the (?:ever-evolving|ever-changing|rapidly evolving|fast-paced|dynamic) (?:world|landscape|realm|field) of\b|\blet['’]?s dive (?:in|into|deeper)\b|\bdive deep(?:er)? into\b|\b(?:it['’]?s|it is) (?:important|crucial|worth) to (?:note|remember|mention)\b|\b(?:a |the )?rich tapestry\b|\b(?:stands as |serves as )?a testament to\b|\bnavigat(?:e|es|ing) the (?:complexities|intricacies)\b|\bin the realm of\b|\bplays? an? (?:crucial|pivotal|vital|key) role\b|\bwhether you['’]?re a (?:seasoned|beginner|novice)\b|\bembark on (?:a|your) journey\b|\bit['’]?s worth noting\b|\blet['’]?s break (?:this|it) down\b|\bhere['’]?s the (?:kicker|thing:)|\bimagine a world where\b|\blet that sink in\b|\bmake no mistake\b|\bthis (?:document|guide|readme|article|post) (?:provides|offers|gives you) an? (?:comprehensive|complete|detailed|in-depth) (?:overview|guide|look)\b|\b(?:isn['’]t|is not|aren['’]t|are not)[ \t]+(?:about[ \t]+|just[ \t]+)?[^.!?;\n]{1,50}(?:[.;]|[ \t]\u2014)[ \t]+(?:it['’]s|it is|they['’]re|they are)[ \t]+[^.!?\n]{1,50}|\bhere['’]s the thing\b|\b(?:here['’]s )?what nobody tells you\b|\blet me be clear\b|\bthe (?:uncomfortable|hard) truth(?: is)?\b|\bwhat most people (?:get wrong|miss)\b|\bthe part (?:everyone|most people) (?:misses|skips)\b|\bwhat if i told you\b|\bplot twist:|\bthink about it:|\bthe best part:|\bthe kicker:|\bexperts agree\b|\bindustry reports suggest\b|\bwidely regarded as\b|\b(?:this|that) distinction matters\b|\bthat last part matters\b|,[ \t]+(?:highlighting|underscoring|showcasing|cementing|solidifying)[ \t]+(?:the|its|their|our)[ \t]+(?:[a-z]+['’]s[ \t]+)?(?:importance|significance|commitment|role|value|potential|power|position|dedication)\b/gi;

const HUMANIZER = /\bread that again\b|\bthat['’]s the real (?:win|story|lesson)\b|\bthe message (?:was|is) clear:|\bevery\. single\. \w+|\bthe heart of the matter\b|\bthe real question is\b|\bwhat really matters\b|\bthe deeper issue\b|\bwithout further ado\b|\bhere['’]s what you need to know\b|\blet['’]s explore\b|^[ \t]*(?:Honestly\?|Real talk[:.])|\ba tempting approach would be\b|\bone might be tempted to\b|\bdon['’]t get me wrong\b|\bthis is not to say\b|\bmarking a (?:pivotal|significant|major|key) (?:moment|milestone|step|shift)\b|\bsetting the stage for\b|\b(?:the )?future looks bright\b|\bexciting times (?:lie )?ahead\b|\bindelible mark\b|\bevolving landscape\b|\b(?:an? )?(?:enduring|lasting) legacy\b|\breflects a broader\b|\bcontinues to thrive\b|\ba step in the right direction\b|\bnestled (?:in|within|among)\b|\bbreathtaking\b|\bmust-visit\b|\bdiverse array of\b|\bboasts (?:a|an|over|more)\b|\bmeticulous(?:ly)?\b|\bintricacies\b|\bvibrant\b|\binterplay\b|\bgarner(?:s|ed|ing)?\b|\bbolster(?:s|ed|ing)?\b|\bpivotal\b|\bunderscor(?:es|ed|ing) (?:the|its|their|our) (?:importance|need|value|role)\b|\bthis (?:section|document) is organized\b|\banything (?:we|I) could not confirm\b|\bhere['’]s why\b|(?:^|[.!?][ \t]+)the (?:truth|reality) is,? |\bI['’]ll say it again\b|\bI['’]m going to be honest\b|\bcan we talk about\b|\bFull stop\.|\bthis matters because\b|\bhere['’]s why (?:that|this|it) matters\b|\bin a world where\b|\bI promise\b|\bNot because [^.!?\n]{1,60}[.,] (?:But )?[Bb]ecause\b|\bThat['’]s it\. That['’]s the\b|\bsupercharg(?:e|es|ed|ing)\b|\bnext-level\b|\bunparalleled\b|\bsynerg(?:y|ies)\b|\bholistic\b|\bparadigm shift\b|\bbespoke\b|\bturbocharg\w*\b|\blook no further\b|\bbuckle up\b|\bsecret sauce\b/gim;

// NO_AI_SLOP closes the rest of no-ai-slop's lists (MIT, commit 000650b): the words and setups the first pass left
// out. Each was checked on the 21 pre-2022 human releases in bench/corpus.json and found in none of their docs. The
// ones human docs do use are left out on purpose: robust, utilize, foster, facilitate, "as you can see", "when it
// comes to", "at the end of the day", "not just X but Y", the comma form of "isn't X, it's Y". So is "beacon", which
// names Bluetooth hardware.
const NO_AI_SLOP = /\btapestr(?:y|ies)\b|\bthis is huge\b|\bthis changes everything\b|\bmulti-?faceted\b|\bin the (?:age|world) of\b|\b(?:studies|research) (?:show|shows|suggest|suggests)\b|\bmany (?:argue|would argue)\b|\bserves as an? (?:centrali[sz]ed|central|single|one-stop) (?:hub|source|place|platform)\b|\bI['’]ll be honest\b|\bhere['’]s what I mean\b|\bthe part most people skip\b|\bthe key (?:point|takeaway) (?:is|here is)\b|\bsolidif(?:y|ies|ied|ying) (?:its|their|our) (?:position|place|status)\b|\bunderscor(?:es|ed|ing) (?:its|their|the) significance\b|(?:^|[.!?][ \t]+)Not an? [^.!?\n]{1,40}\.[ \t]+Not an? [^.!?\n]{1,40}\./gim;

// MORE is a second pass over stop-slop's lists (MIT, commit 8da1f03) and antislop's copywriting skill (MIT, commit
// 823aa67), measured on prose outside agent prompt files: each phrase is in none of the 34 human projects of
// bench/corpus.json and bench/apps.json, and in 2 to 20 of the 200 AI-built repos ("genuinely" 20, "deep dive" 15).
// "Here's what", "moving forward", "in summary" and "due to the fact that" were left out: human docs use them.
const MORE = /\bgenuinely\b|\bdeep[- ]dives?\b|\b(?:the|today['’]s|an? (?:evolving|ever-changing|shifting|competitive)|the (?:digital|evolving|competitive|current)) landscape\b(?! (?:orientation|mode|view|format|layout|page|photo))|\blean(?:s|ing)? into\b|\bactually matters\b|\bwhy does (?:this|that|it) matter\?|\b(?:experts|industry observers|leading analysts) (?:say|believe)\b/gi;

const MIN = 3;
// Words with an everyday meaning a document can be about: a game's unlocks, elevated permissions, a bespoke ABI. Each
// counts once toward the three, however often it comes up, and not at all from the tenth time: by then it is a term of the
// document's own, as "unlock" is in a game's spec. "Genuinely" is never a term: ten of them are ten tells.
const EVERYDAY = /^(unlock|elevat|harness|bespoke|genuinely)/i;
const TERM = 10;
const weight = (found) => {
  const times = new Map();
  let n = 0;
  for (const h of found) {
    const w = EVERYDAY.exec(h.snippet)?.[1].toLowerCase();
    if (w) times.set(w, (times.get(w) || 0) + 1); else n++;
  }
  return n + [...times.values()].filter((t) => t < TERM).length + (times.get('genuinely') >= TERM ? 1 : 0);
};
// a block quote under a line that introduces it as input or as an example ("Input:", "Bad example:", "Before:") shows the
// slop; it isn't the document talking. The line can be a heading or bold, with or without its colon.
const SAMPLE = /^[ \t]*(?:#+[ \t]+)?[*_]*(?:(?:bad|slop|example|sample)[ \t]+)?(?:input|before|bad|slop|example|original|avoid|don['’]t)(?:[ \t]+(?:example|input|text|copy))?[*_]*:?[*_]*:?[ \t]*$/i;
function inSampleQuote(text, at) {
  let a = text.lastIndexOf('\n', at - 1) + 1;
  const line = (from) => text.slice(from, text.indexOf('\n', from) < 0 ? text.length : text.indexOf('\n', from));
  if (!/^[ \t]*>/.test(line(a))) return false;
  for (let n = 0; a > 0 && n < 50; n++) {
    a = text.lastIndexOf('\n', a - 2) + 1;
    const l = line(a);
    if (l.trim() && !/^[ \t]*>/.test(l)) return SAMPLE.test(l.slice(0, 200));
  }
  return false;
}

export default {
  id: 'prose-ai-phrases',
  severity: 'P2',
  category: 'prose',
  since: '0.1.0',
  what: 'Three or more stock phrases of generated prose in one file ("in today\'s fast-paced world", "let\'s dive in", "a testament to", "seamless", "unlock").',
  fix: 'Say the specific thing, or cut the sentence.',
  files: PROSE,
  check: (file) => {
    const prose = [{ at: 0, text: proseOf(file.text) }];
    let end = -1; // one phrase inside another ("pivotal" in "a pivotal moment") counts once
    const found = [...hits(prose, CLICHE), ...hits(prose, HUMANIZER), ...hits(prose, NO_AI_SLOP), ...hits(prose, MORE), ...hits(prose, new RegExp(SLOP.source, 'gi'))]
      .sort((a, b) => a.at - b.at || b.snippet.length - a.snippet.length)
      .filter((h) => h.at >= end && (end = h.at + h.snippet.length));
    // a word in quotes, or one item in a list of words to avoid, is named rather than used
    const used = dropWordLists(prose[0].text, found).filter((h) => !quoted(prose[0].text, h.at, h.snippet.length) && !inSampleQuote(prose[0].text, h.at));
    return weight(used) >= MIN && !isTranscript(file) ? used : [];
  },
};
