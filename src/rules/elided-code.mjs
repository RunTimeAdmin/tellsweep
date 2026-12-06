// A comment standing in for code the model left out ("// ... existing code ..."), so the file is missing real code.
import { CODE, commentLines, hits } from '../text.mjs';

const ELIDED = /^(?:\.\.\.|…)\s*(?:keep(?:ing)?\s+)?(?:the\s+)?(?:rest|existing|remaining|previous|other|same|unchanged|more|omitted|original)\s+(?:of\s+(?:the\s+)?)?(?:code|file|function|class|component|implementation|methods?|logic|imports?|properties|config(?:uration)?|styles?|tests?|handlers?)\b[^\n]*|^(?:\.\.\.|…)\s*(?:unchanged|same as before|omitted)\b[^\n]*|^(?:\.\.\.\s*)?(?:the\s+)?(?:rest of (?:the |your )?(?:code|file|function|class|component|implementation|methods?|logic)|(?:existing|previous|other|original) (?:code|implementation|logic|methods?))\b[^\n]{0,40}?\b(?:remains?|stays?|unchanged|(?:is |are )?the same|goes here|here|as before|omitted)\b[^\n]*|^(?:\.\.\.\s*)?(?:same as before|unchanged from (?:before|above)|code omitted for brevity|(?:omitted|truncated) for brevity)\b[^\n]*/gi;

export default {
  id: 'elided-code',
  severity: 'P0',
  what: 'A comment where code was left out ("// ... existing code ...", "# rest of the function remains the same").',
  fix: 'Put the real code back from the earlier version, or delete the comment if nothing is missing.',
  files: CODE,
  check: (file) => hits(commentLines(file.path, file.text), ELIDED),
};
