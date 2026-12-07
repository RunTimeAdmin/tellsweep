// The model talking about itself: nobody writes this about themselves by hand. Cutoff wording partly from
// soundshuman's cutoff-disclaimer pattern (MIT); the "last training update" cutoff and the "not documented in available
// sources" guess come from Humanizer's knowledge-limit list (MIT).
import { PROSE, CODE, wordsOf, hits } from '../text.mjs';

const SELF = /\bAs an AI(?: language model\b| assistant\b| model\b| developed by\b|(?=[,.;:]))|\bas a large language model\b|\bI (?:don't|do not|cannot|can't) (?:browse|access|search) the (?:internet|web)\b|\bmy (?:knowledge|training)(?: data)? cut-?off\b|\bI (?:don't|do not) have (?:access to )?real-time (?:data|information|access)\b|\bas of my last (?:knowledge |training )?update\b|\bwhile specific details (?:are|remain) (?:limited|scarce)\b|\bI (?:cannot|can't|am unable to) (?:provide|access|verify) (?:real-time|current|up-to-date|live)\b|\bup to my last (?:training|knowledge) (?:update|cut-?off)\b|\bbased on (?:the )?information available to me\b|\bnot (?:extensively|widely) documented in (?:readily )?available sources\b/gi;

export default {
  id: 'ai-self-reference',
  severity: 'P0',
  category: 'chat',
  since: '0.1.0',
  what: 'The model talking about itself ("As an AI language model", "my knowledge cutoff").',
  fix: 'Delete the sentence. If the text is about AI and quotes this on purpose, mark it with tellsweep-ok.',
  files: new RegExp(`${PROSE.source}|${CODE.source}`, 'i'),
  check: (file) => hits(wordsOf(file), SELF),
};
