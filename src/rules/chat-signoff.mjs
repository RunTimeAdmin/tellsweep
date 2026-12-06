// The chatbot's closing line: an offer of more help, or a question back to the person who asked.
import { PROSE, CODE, wordsOf, hits } from '../text.mjs';

const SIGNOFF = /\b(?:I hope this helps|Hope this helps|I hope that helps|Let me know if you(?:'d| would)? (?:have any (?:other |more |further )?questions|need (?:any )?(?:more|further|anything|help)|want me to|would like (?:me to|any))|Would you like me to|Shall I (?:also|go ahead|continue)|Is there anything else (?:I can|you(?:'d| would) like))\b[^\n]{0,60}/gi;

export default {
  id: 'chat-signoff',
  severity: 'P1',
  what: 'A chatbot\'s sign-off left in the text ("I hope this helps", "Would you like me to...").',
  fix: 'Delete it.',
  files: new RegExp(`${PROSE.source}|${CODE.source}`, 'i'),
  check: (file) => hits(wordsOf(file), SIGNOFF),
};
