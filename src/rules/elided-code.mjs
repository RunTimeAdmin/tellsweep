// A comment standing in for code the model left out ("// ... existing code ..."), so the file is missing real code.
import { CODE, commentLines, hits } from '../text.mjs';

const ELIDED = /^(?:\.\.\.|…)\s*(?:keep(?:ing)?\s+)?(?:the\s+)?(?:rest|existing|remaining|previous|other|same|unchanged|more|omitted|original)\s+(?:of\s+(?:the\s+)?)?(?:code|file|function|class|component|implementation|methods?|logic|imports?|properties|config(?:uration)?|styles?|tests?|handlers?)\b[^\n]*|^(?:\.\.\.|…)\s*(?:unchanged|same as before|omitted)\b[^\n]*|^(?:\.\.\.\s*)?(?:the\s+)?(?:rest of (?:the |your )?(?:code|file|function|class|component|implementation|methods?|logic)|(?:existing|previous|other|original) (?:code|implementation|logic|methods?))\b[^\n]{0,40}?\b(?:remains?|stays?|unchanged|(?:is |are )?the same|goes here|here|as before|omitted)\b[^\n]*|^(?:\.\.\.\s*)?(?:same as before|unchanged from (?:before|above)|code omitted for brevity|(?:omitted|truncated) for brevity)\b[^\n]*/gi;

// Wider forms adapted from KarpeSlop's elided_code_comment patterns (MIT): "other methods remain the same",
// "implementation omitted for brevity", "handle the remaining cases similarly". Each must be the whole comment.
const THINGS = '(?:code|logic|implementation|methods?|functions?|fields?|props|properties|handlers?|cases|routes|actions|imports|config|options|steps|styles?|components?|endpoints)';
const WIDE = new RegExp([
  `^(?:\\.\\.\\.|…)?\\s*[\\[(]?\\s*(?:\\w+\\s+)?(?:existing|previous|original|other|remaining)\\s+(?:\\w+\\s+){0,2}?${THINGS}(?:\\s+\\w+){0,2}?\\s+(?:remains?(?:\\s+(?:unchanged|the\\s+same))?|stays?(?:\\s+the\\s+same)?|unchanged|(?:are\\s+|is\\s+)?the\\s+same|as\\s+before|omitted|go(?:es)?\\s+here)\\s*(?:\\.\\.\\.|…)?\\s*[\\])]?\\.?$`,
  `^(?:add|insert|implement|handle|repeat)\\s+(?:the\\s+)?(?:other|remaining|more)\\s+\\w+(?:\\s+\\w+)?\\s+(?:here|similarly|the\\s+same\\s+way|as\\s+needed)\\.?$`,
  `^(?!.*\\b(?:is|are|was|were|be|been)\\b)(?:\\.\\.\\.|…)?\\s*[\\[(]?\\s*(?:\\w+\\s+){0,3}(?:omitted|truncated|elided|skipped)\\s+for\\s+brevity\\s*(?:\\.\\.\\.|…)?\\s*[\\])]?\\.?$`,
].join('|'), 'gi');

// "Add more cases as needed" is a note the model left for whoever edits next. Code may be missing or not, so it is P2,
// not the P0 of a comment that says code was left out.
const NOTE = /^(?:add|insert)\b.*\bas\s+needed\.?$/i;

export default {
  id: 'elided-code',
  severity: 'P0',
  category: 'code',
  since: '0.1.0',
  what: 'A comment where code was left out ("// ... existing code ...", "# rest of the function remains the same").',
  fix: 'Put the real code back from the earlier version, or delete the comment if nothing is missing.',
  files: CODE,
  check: (file) => {
    const lines = commentLines(file.path, file.text);
    const found = hits(lines, ELIDED);
    const seen = new Set(found.map((f) => f.at));
    return [...found, ...hits(lines, WIDE).filter((f) => !seen.has(f.at)).map((f) => (NOTE.test(f.snippet) ? { ...f, severity: 'P2' } : f))];
  },
};
