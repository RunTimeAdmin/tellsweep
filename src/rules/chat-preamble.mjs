// A chatbot's opening line pasted in with the answer. The first form is near-certain anywhere; the second
// ("Here is the updated README:") only counts in the first three lines, where a pasted reply starts.
import { PROSE, CODE, proseOf, commentLines, hits, dropLines, onlyCommentLine } from '../text.mjs';

const OPENER = /^[ \t>*-]*(?:Certainly|Sure|Absolutely|Of course|Great question|Good question|Got it)[!,.] *(?:Here(?:'s|’s| is| are)|Below (?:is|are)|I(?:'ve|’ve| have| will|'ll|’ll))\b[^\n]*/gim;
const HERE_IS = /^[ \t]*Here(?:'s|’s| is| are) (?:the|an?|your) (?:updated|revised|rewritten|improved|refactored|complete|full|corrected|modified|polished|cleaned-up)\b[^\n]{0,80}:[ \t]*$/gim;

// the openers --fix may delete: the ones that announce what follows ("Sure! Here is...", "Certainly! Below is...").
// "Sure, I will walk you through it" is reported, but a person can write that too, so a person decides
const ANNOUNCES = /^[ \t>*-]*(?:[A-Za-z ]+[!,.] *)?(?:Here(?:'s|’s| is| are)|Below (?:is|are))\b/i;

export default {
  id: 'chat-preamble',
  severity: 'P0',
  category: 'chat',
  since: '0.1.0',
  what: 'A chatbot reply pasted in as it came ("Certainly! Here is...", "Here\'s the updated version:").',
  fix: 'Delete the preamble and keep the content.',
  files: new RegExp(`${PROSE.source}|${CODE.source}`, 'i'),
  check(file) {
    if (CODE.test(file.path)) return hits(commentLines(file.path, file.text), OPENER);
    const prose = proseOf(file.text), top = prose.split('\n').slice(0, 3).join('\n');
    return [...hits([{ at: 0, text: prose }], OPENER), ...hits([{ at: 0, text: top }], HERE_IS)];
  },
  // debris: the whole line goes. In code, only when the comment is the only thing on its line: not a block comment's
  // last line with code after its */ ("* Certainly! Here is the init */ init();"), which would take the code too
  remove(file, keep) {
    const found = this.check(file).filter((h) => ANNOUNCES.test(h.snippet)).map((h) => h.at).filter((at) => !keep(at));
    const lines = found.filter((at) => {
      if (!CODE.test(file.path)) return true;
      const start = file.text.lastIndexOf('\n', at - 1) + 1;
      return /^\s*(?:\/\/+|#+|\*|--)\s*$/.test(file.text.slice(start, at)) && onlyCommentLine(file.text, at);
    });
    return dropLines(file.text, lines);
  },
};
