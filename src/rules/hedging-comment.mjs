// A comment that hopes the code works instead of saying what it does: "this should work now", "hopefully this
// fixes it", "not sure if this is right". The model writes them while it guesses, and they stay after the guess
// was checked (or wasn't). Comments only; tests are skipped. Adapted from KarpeSlop's HEDGING_COMMENT (MIT), kept
// narrow: a person's "this may not work if your names have dashes" documents a limit and is left alone.
// tellsweep-ok-file hedging-comment: the examples above name hedges on purpose
import { CODE, XCODE_TEST, commentLines, hits } from '../text.mjs';

const HEDGE = new RegExp([
  String.raw`\b(?:this|that|it|which|now it|this change) should (?:now )?(?:hopefully )?(?:work|fix (?:it|this|that|the (?:issue|bug|problem|error)))(?: now| fine| correctly| properly| as expected)?\s*[.!]*\s*$`,
  String.raw`\bshould (?:hopefully )?work now\b`,
  String.raw`\bhopefully (?:this|that|it|the (?:fix|change)) (?:works|fixes|will work|will fix|helps|does the trick|solves)\b`,
  String.raw`\b(?:this|that|it) (?:might|may) work\b(?! (?:only|if|when|for|with|on|in|unless|but))`,
  String.raw`\bseems to work (?:now|for now|fine now)\b`,
  String.raw`\bnot (?:100% |entirely |completely |totally )?sure (?:if|whether) (?:this|that|it) (?:works|is right|is correct|will work|is needed|is the right)`,
  String.raw`\bfingers crossed\b`,
  String.raw`\bshould (?:handle|cover|catch) (?:most|all|every) (?:of the )?(?:edge )?cases\b`,
  String.raw`\byou (?:may|might) need to (?:adjust|tweak|modify|update) (?:this|these|the (?:logic|code|values?|path|regex|settings?))\b`,
].join('|'), 'gim');
const TEST = /(?:^|\/)(?:tests?|__tests__|spec|e2e|testing)\/|[._-](?:test|spec)\.[a-z]+$|(?:^|\/)test_[^/]+\.py$|_test\.(?:go|py|rs)$/i;

export default {
  id: 'hedging-comment',
  severity: 'P2',
  category: 'code',
  since: '0.2.0',
  what: 'A comment that hopes instead of explains: "this should work now", "hopefully this fixes it", "not sure if this is right", "you may need to adjust this".',
  fix: 'Find out whether it works (a test), then say what the code does, or delete the comment.',
  files: CODE,
  check: (file) => TEST.test(file.path) || XCODE_TEST.test(file.path) ? [] : hits(commentLines(file.path, file.text), HEDGE),
};
