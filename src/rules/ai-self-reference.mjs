// The model talking about itself: nobody writes this about themselves by hand.
import { PROSE, CODE, wordsOf, hits } from '../text.mjs';

const SELF = /\bAs an AI(?: language model\b| assistant\b| model\b| developed by\b|(?=[,.;:]))|\bas a large language model\b|\bI (?:don't|do not|cannot|can't) (?:browse|access|search) the (?:internet|web)\b|\bmy (?:knowledge|training)(?: data)? cut-?off\b|\bI (?:don't|do not) have (?:access to )?real-time (?:data|information|access)\b|\bas of my last (?:knowledge |training )?update\b/gi;

export default {
  id: 'ai-self-reference',
  severity: 'P0',
  what: 'The model talking about itself ("As an AI language model", "my knowledge cutoff").',
  fix: 'Delete the sentence. If the text is about AI and quotes this on purpose, mark it with tellsweep-ok.',
  files: new RegExp(`${PROSE.source}|${CODE.source}`, 'i'),
  check: (file) => hits(wordsOf(file), SELF),
};
