// A placeholder comment where the logic should be. Only a bare stub counts: a TODO that says what to build is fine.
import { CODE, commentLines, hits } from '../text.mjs';

const STUB = /^(?:TODO|FIXME)?:?\s*(?:implement(?: (?:this|me|it|here|the logic|logic|functionality|this function|this method))?|(?:add |insert |put )?your (?:code|logic|implementation)(?: goes)?(?: here)?|(?:add|insert|write) (?:your |the )?(?:code|logic|implementation) here|(?:the )?(?:actual |real )?(?:logic|implementation|code) goes here|replace (?:this )?with (?:the )?(?:actual|real|your(?: own)?) (?:implementation|logic|code|data|api(?: call)?|values?)|(?:placeholder|dummy|mock) (?:implementation|logic|data|response)(?: for now)?)[.!]?\s*$/gim;

export default {
  id: 'stub-comment',
  severity: 'P1',
  what: 'A placeholder where the logic should be ("// Your code here", "# TODO: implement", "Replace with actual API call").',
  fix: 'Write the code, or say in the comment what is missing and why.',
  files: CODE,
  check: (file) => hits(commentLines(file.path, file.text), STUB),
};
