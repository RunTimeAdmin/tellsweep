// Stock phrases that generated prose leans on. Any one of them is fine; a page full of them is a tell, so a file is
// reported only when it holds three or more (checked against Django, Flask, requests, cobra and ripgrep docs).
// The later phrases ("it's worth noting", "let that sink in") come from the lists in stop-slop, skill-deslop and
// humanizer (all MIT). The contrast ("isn't X. It's Y"), the setups ("here's the thing", "plot twist:"), the
// sourceless claims ("experts agree") and the ", highlighting its importance" tails come from no-ai-slop (MIT).
import { PROSE, proseOf, hits } from '../text.mjs';
import { SLOP } from '../site.mjs';

const CLICHE = /\bin today['’]?s (?:fast-paced|digital|ever-changing|rapidly evolving|modern) (?:world|landscape|age|era|environment)\b|\bin the (?:ever-evolving|ever-changing|rapidly evolving|fast-paced|dynamic) (?:world|landscape|realm|field) of\b|\blet['’]?s dive (?:in|into|deeper)\b|\bdive deep(?:er)? into\b|\b(?:it['’]?s|it is) (?:important|crucial|worth) to (?:note|remember|mention)\b|\b(?:a |the )?rich tapestry\b|\b(?:stands as |serves as )?a testament to\b|\bnavigat(?:e|es|ing) the (?:complexities|intricacies)\b|\bin the realm of\b|\bplays? an? (?:crucial|pivotal|vital|key) role\b|\bwhether you['’]?re a (?:seasoned|beginner|novice)\b|\bembark on (?:a|your) journey\b|\bit['’]?s worth noting\b|\blet['’]?s break (?:this|it) down\b|\bhere['’]?s the (?:kicker|thing:)|\bimagine a world where\b|\blet that sink in\b|\bmake no mistake\b|\bthis (?:document|guide|readme|article|post) (?:provides|offers|gives you) an? (?:comprehensive|complete|detailed|in-depth) (?:overview|guide|look)\b|\b(?:isn['’]t|is not|aren['’]t|are not)[ \t]+(?:about[ \t]+|just[ \t]+)?[^.!?;\n]{1,50}(?:[.;]|[ \t]\u2014)[ \t]+(?:it['’]s|it is|they['’]re|they are)[ \t]+[^.!?\n]{1,50}|\bhere['’]s the thing\b|\b(?:here['’]s )?what nobody tells you\b|\blet me be clear\b|\bthe (?:uncomfortable|hard) truth(?: is)?\b|\bwhat most people (?:get wrong|miss)\b|\bthe part (?:everyone|most people) (?:misses|skips)\b|\bwhat if i told you\b|\bplot twist:|\bthink about it:|\bthe best part:|\bthe kicker:|\bexperts agree\b|\bindustry reports suggest\b|\bwidely regarded as\b|\b(?:this|that) distinction matters\b|\bthat last part matters\b|,[ \t]+(?:highlighting|underscoring|showcasing|cementing|solidifying)[ \t]+(?:the|its|their|our)[ \t]+(?:importance|significance|commitment|role|value|potential|power|position|dedication)\b/gi;

const MIN = 3;

export default {
  id: 'prose-ai-phrases',
  severity: 'P2',
  what: 'Three or more stock phrases of generated prose in one file ("in today\'s fast-paced world", "let\'s dive in", "a testament to", "seamless", "unlock").',
  fix: 'Say the specific thing, or cut the sentence.',
  files: PROSE,
  check: (file) => {
    const prose = [{ at: 0, text: proseOf(file.text) }];
    const found = [...hits(prose, CLICHE), ...hits(prose, new RegExp(SLOP.source, 'gi'))].sort((a, b) => a.at - b.at);
    return found.length >= MIN ? found : [];
  },
};
