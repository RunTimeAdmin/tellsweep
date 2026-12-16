// Trojan Source (CVE-2021-42574): a bidirectional control character inside source code. The compiler reads the
// characters in the order they are stored; an editor or a pull request shows them reordered, so a line can look like
// a comment while it runs, or close a string early to a reader and not to the parser. The nine controls the paper
// names are reported: the embeddings and overrides (U+202A to U+202E) and the isolates (U+2066 to U+2069).
// Direction marks (U+200E, U+200F) are not: they don't reorder text around them. A line with Hebrew, Arabic or
// another right-to-left script in it, whose controls are all closed on the same line, is left alone: that is how a
// translated string keeps its punctuation in place. The attack depends on a control left open. Agent instruction,
// hook and MCP files are hidden-instruction-char's, which reads more characters there.
// Boucher and Anderson, "Trojan Source: Invisible Vulnerabilities" (2021), https://trojansource.codes
import { CODE } from '../text.mjs';
import { HOOKS } from './hidden-instruction-char.mjs';

const BIDI = /[\u202a-\u202e\u2066-\u2069]/g, ONE = /[\u202a-\u202e\u2066-\u2069]/;
const RTL = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/;
const NAMES = {
  0x202a: 'left-to-right embedding', 0x202b: 'right-to-left embedding', 0x202c: 'pop directional formatting',
  0x202d: 'left-to-right override', 0x202e: 'right-to-left override', 0x2066: 'left-to-right isolate',
  0x2067: 'right-to-left isolate', 0x2068: 'first strong isolate', 0x2069: 'pop directional isolate',
};

/* every embedding or override is popped by U+202C and every isolate by U+2069, in order, on the line */
function balanced(line) {
  const stack = [];
  for (const c of line.match(BIDI) || []) {
    if (c === '\u202c') { if (stack.pop() !== 'e') return false; }
    else if (c === '\u2069') { if (stack.pop() !== 'i') return false; }
    else stack.push(c >= '\u2066' ? 'i' : 'e');
  }
  return stack.length === 0;
}

export default {
  id: 'bidi-control-in-code',
  severity: 'P1',
  category: 'code',
  since: '0.28.0',
  what: 'A bidirectional control character (right-to-left override, an embedding or an isolate) in source code: the Trojan Source attack (CVE-2021-42574). The code runs in one order and shows in the editor and the pull request in another.',
  fix: 'Find out how it got there before deleting it, and read the line with the characters made visible (git diff shows them escaped, or open it in an editor that marks them). If a translated string needs one, write it as an escape (\\u2067) so a reviewer can see it.',
  files: CODE,
  check(file) {
    if (HOOKS.test(file.path)) return [];
    const out = [];
    let start = 0;
    for (const line of file.text.split('\n')) {
      const at = line.search(ONE);
      if (at >= 0 && !(RTL.test(line) && balanced(line))) {
        const cps = [...new Set(line.match(BIDI))].map((c) => c.codePointAt(0));
        const shown = line.replace(BIDI, (c) => `<U+${c.codePointAt(0).toString(16).toUpperCase()}>`).trim().slice(0, 100);
        out.push({ at: start + at, snippet: `${cps.map((cp) => NAMES[cp]).join(', ')}: ${shown}` });
      }
      start += line.length + 1;
    }
    return out;
  },
};
