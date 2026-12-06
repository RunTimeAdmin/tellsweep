// Stock phrases that generated prose leans on. Any one of them is fine; a page full of them is a tell, so a file is
// reported only when it holds three or more (checked against Django, Flask, requests, cobra and ripgrep docs).
import { PROSE, proseOf, hits } from '../text.mjs';
import { SLOP } from '../site.mjs';

const CLICHE = /\bin today['’]?s (?:fast-paced|digital|ever-changing|rapidly evolving|modern) (?:world|landscape|age|era|environment)\b|\bin the (?:ever-evolving|ever-changing|rapidly evolving|fast-paced|dynamic) (?:world|landscape|realm|field) of\b|\blet['’]?s dive (?:in|into|deeper)\b|\bdive deep(?:er)? into\b|\b(?:it['’]?s|it is) (?:important|crucial|worth) to (?:note|remember|mention)\b|\b(?:a |the )?rich tapestry\b|\b(?:stands as |serves as )?a testament to\b|\bnavigat(?:e|es|ing) the (?:complexities|intricacies)\b|\bin the realm of\b|\bplays? an? (?:crucial|pivotal|vital|key) role\b|\bwhether you['’]?re a (?:seasoned|beginner|novice)\b|\bembark on (?:a|your) journey\b/gi;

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
