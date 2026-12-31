// A placeholder comment where the logic should be. Only a bare stub counts: a TODO that says what to build is fine.
// In Rust, a todo!() or unimplemented!() call outside tests counts too: it panics when reached. A line that only
// finishes a wrapped sentence (Rails: "Subclasses MAY\n# implement this method.") is left alone.
import { CODE, commentLines, hits, wrapsFromAbove } from '../text.mjs';

const STUB = /^(?:TODO|FIXME)?:?\s*(?:implement(?: (?:this|me|it|here|the logic|logic|functionality|this function|this method))?|(?:add |insert |put )?your (?:code|logic|implementation)(?: goes)?(?: here)?|(?:add|insert|write) (?:your |the )?(?:code|logic|implementation) here|(?:the )?(?:actual |real )?(?:logic|implementation|code) goes here|replace (?:this )?with (?:the )?(?:actual|real|your(?: own)?) (?:implementation|logic|code|data|api(?: call)?|values?)|(?:placeholder|dummy|mock) (?:implementation|logic|data|response)(?: for now)?)[.!]?\s*$/gim;

const RUST_TEST = /(?:^|\/)(?:tests|benches|examples)\/|_test\.rs$/;
const RUST_STUB = /^[^"'\n]*?\b((?:todo|unimplemented)!\s*\([^)\n]*\)?)/gm;

// Stops at #[cfg(test)], where a crate's unit tests usually start.
function rustStubs(file) {
  if (!file.path.endsWith('.rs') || RUST_TEST.test(file.path)) return [];
  const end = file.text.search(/#\[cfg\(test\)\]/);
  const text = end < 0 ? file.text : file.text.slice(0, end);
  return [...text.matchAll(RUST_STUB)]
    .filter((m) => !/^\s*\/\//.test(m[0]))
    .map((m) => ({ at: m.index + m[0].length - m[1].length, snippet: m[1] }));
}

// made-up data belongs in a Storybook story, a test and a mocks/ folder
const MADE_UP = /^(?:dummy|mock) (?:data|response)/i;
const MOCKS = /\.(?:stories|story|test|spec)\.[cm]?[jt]sx?$|(?:^|\/)(?:__mocks__|mocks?|__tests__|tests?|fixtures?|stories)\//i;

export default {
  id: 'stub-comment',
  severity: 'P1',
  category: 'code',
  since: '0.1.0',
  what: 'A placeholder where the logic should be ("// Your code here", "# TODO: implement", "Replace with actual API call", Rust todo!()).',
  fix: 'Write the code, or say in the comment what is missing and why.',
  files: CODE,
  check: (file) => [
    ...hits(commentLines(file.path, file.text), STUB).filter((h) => !wrapsFromAbove(file.text, h.at) && !(MADE_UP.test(h.snippet.trim()) && MOCKS.test(file.path))),
    ...rustStubs(file),
  ],
};
