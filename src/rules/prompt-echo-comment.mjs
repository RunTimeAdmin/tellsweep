// tellsweep-ok-file prompt-echo-comment: the examples in this file
// A comment that answers the chat instead of explaining the code: "// added per your request", "# fixed the bug
// you mentioned". The reader of the code was never in that conversation. The plan and task references ("per the task",
// "step 3 of the plan") follow aislop's meta-comment check (heavykenny, MIT; see LICENSES/): the plan was the
// agent's, and it isn't in the repository.
import { CODE, commentLines, hits, dropLines, onlyCommentLine } from '../text.mjs';

const ECHO = /\b(?:as (?:you |the user )(?:requested|asked(?: for)?|wanted|suggested)|as requested by (?:the )?user|per (?:your|the user['’]?s?|user) (?:request|instructions?|feedback|requirements?)|(?:added|updated|changed|fixed|modified|removed|implemented|renamed|refactored) (?:as|per) (?:requested|request)|(?:the |that )?(?:issue|bug|error|problem) you (?:mentioned|reported|described|saw|ran into)|(?:the )?changes? you (?:asked for|requested)|per the (?:task(?! force)|plan)|as (?:specified|described|outlined|laid out) in the (?:task|prompt|plan)|step \d+ of the plan)\b/gi;

export default {
  id: 'prompt-echo-comment',
  severity: 'P1',
  category: 'chat',
  since: '0.1.0',
  what: 'A comment written to the person in the chat ("// added per your request", "# fixes the bug you mentioned").',
  fix: 'Delete it, or say why the code is the way it is.',
  files: CODE,
  // a to-do that points at the task ("# TODO: finish this manifest per the task") is an exercise for a reader, not
  // the agent narrating its own plan
  check: (file) => hits(commentLines(file.path, file.text).filter((c) => !/\bTODO\b[^\n]*\bper the task\b/i.test(c.text)), ECHO),
  // --fix drops the comment when it has a line to itself; one sharing a line with code is left for a person
  remove(file, keep) {
    const at = this.check(file).map((h) => h.at).filter((x) => !keep(x) && onlyCommentLine(file.text, x));
    return dropLines(file.text, [...new Set(at)]);
  },
};
