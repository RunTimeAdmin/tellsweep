// The chatbot's closing line: an offer of more help, or a question back to the person who asked, and its
// "Great question!" opener. Phrases partly from soundshuman's chatbot-artifact pattern (MIT).
// tellsweep-ok-file chat-signoff: the pattern names the phrases on purpose
import { PROSE, CODE, wordsOf, hits, dropLines } from '../text.mjs';

// a sentence that is a sign-off from its first word
const LEAD = /(?:I hope this helps|Hope this helps|I hope that helps|Let me know if you|Would you like me to|Shall I (?:also|go ahead|continue)|Is there anything else|(?:That['’]s an? )?(?:Great|Excellent|Good) (?:question|point)[!.]|Happy coding[!.])/;
const SIGNOFF = /\b(?:I hope this helps|Hope this helps|I hope that helps|Let me know if you(?:'d| would)? (?:have any (?:other |more |further )?questions|need (?:any )?(?:more|further|anything|help)|want me to|would like (?:me to|any))|Would you like me to|Shall I (?:also|go ahead|continue)|Is there anything else (?:I can|you(?:'d| would) like)|(?:That['’]s an? )?(?:Great|Excellent|Good) (?:question|point)(?=[!.]))\b[^\n]{0,60}/gi;

export default {
  id: 'chat-signoff',
  severity: 'P1',
  what: 'A chatbot\'s sign-off or flattery left in the text ("I hope this helps", "Would you like me to...", "Great question!").',
  fix: 'Delete it.',
  files: new RegExp(`${PROSE.source}|${CODE.source}`, 'i'),
  check: (file) => hits(wordsOf(file), SIGNOFF),
  // debris: a line that holds nothing but sign-off sentences goes. A sign-off inside a real sentence or paragraph
  // is only reported, since cutting it could take something a person wrote.
  remove(file, keep) {
    const lines = [];
    for (const h of this.check(file)) {
      if (keep(h.at)) continue;
      const a = file.text.lastIndexOf('\n', h.at - 1) + 1, e = file.text.indexOf('\n', h.at), b = e < 0 ? file.text.length : e;
      const body = file.text.slice(a, b).replace(/^\s*(?:\/\/+|#+|\*|--|>)?\s*/, '');
      const sentences = body.split(/(?<=[.!?])\s+/).filter(Boolean);
      if (sentences.length && sentences.every((x) => new RegExp(`^${LEAD.source}`, 'i').test(x))) lines.push(h.at);
    }
    return dropLines(file.text, [...new Set(lines)]);
  },
};
