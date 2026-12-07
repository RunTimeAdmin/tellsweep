// tellsweep-ok-file stand-in-comment: the header names the stand-in phrases on purpose, as examples
// A comment that admits the code beside it is a stand-in: "in a real app this would call the API", "in production
// you'd use a proper PDF parser", "this is a simplified version". The model wrote a demo and said so to the chat;
// the demo shipped. 25 of 139 AI-built repos we sampled had one; the only human hits were in next.js examples/,
// which this rule skips along with docs, tests and samples.
import { CODE, commentLines, hits } from '../text.mjs';

const STANDIN = new RegExp([
  String.raw`\bin (?:a )?(?:real|production|prod|real[- ]world|actual|live)(?:[ -](?:app|application|implementation|scenario|environment|system|project|setting|deployment|codebase|version|use))?\b,?[^\n]{0,50}?\b(?:you(?:'d| would)|this would|that would|it would|we(?:'d| would)|would (?:typically|normally|usually))\b[^\n]*`,
  String.raw`\b(?:this is )?a (?:simplified|simple|basic|naive|mock|fake) (?:version|implementation|check|approach|example|stand-?in)\b[^\n]{0,60}\b(?:real|production|proper|actual)\b[^\n]*`,
].join('|'), 'gi');
const SKIP = /(?:^|\/)(?:tests?|__tests__|spec|e2e|examples?|samples?|demos?|docs?|stories|__mocks__|mocks?)\/|[._-](?:test|spec|stories|example)\.[a-z]+$|(?:^|\/)test_[^/]+\.py$|_test\.(?:go|py|rs)$/i;

export default {
  id: 'stand-in-comment',
  severity: 'P1',
  category: 'code',
  since: '0.3.0',
  what: 'A comment that admits the code is a stand-in: "in a real app this would call the API", "in production you\'d use a proper parser", "this is a simplified version, a real one would...".',
  fix: 'Write the real thing, or say plainly what the code does and what it leaves out.',
  files: CODE,
  check: (file) => SKIP.test(file.path) ? [] : hits(commentLines(file.path, file.text), STANDIN),
};
