// Text that went through the wrong encoding and was saved that way: â€™ for ’, Ã© for é, â•â•â• for a box-drawing
// line, ðŸš€ for 🚀. AI tools that write files from PowerShell on Windows (Set-Content and Out-File in PowerShell 5
// read and write the system code page) leave whole documents like this, and a model asked to "fix the file" copies
// the garbage forward. In an agent's instruction file the C1 controls mojibake makes (U+0090 from ═) are also why
// hidden-instruction-char used to fire on it. Three or more sequences in a file, reported once, so a page that
// quotes one example of mojibake passes; code blocks and inline code are not read.
import { PROSE, proseOf } from '../text.mjs';
import { INSTRUCTIONS } from './hidden-instruction-char.mjs';
import { MOJIBAKE } from '../mojibake.mjs';

const MIN = 3;

export default {
  id: 'mojibake-text',
  severity: 'P2',
  category: 'prose',
  since: '0.29.0',
  what: 'Three or more pieces of mojibake in a document (â€™ for ’, Ã© for é, â•â• for ══, ðŸš€ for 🚀): UTF-8 text read as Windows-1252 and saved again. Reported once a file.',
  fix: 'Re-decode the file rather than retyping it: in Python, text.encode("cp1252", errors="ignore").decode("utf-8") (or ftfy.fix_text), then save as UTF-8. On Windows, write files with Set-Content -Encoding utf8 or PowerShell 7.',
  files: new RegExp(`${PROSE.source}|${INSTRUCTIONS.source}`, 'i'),
  dotfiles: true,
  check(file) {
    const text = proseOf(file.text);
    const found = [...text.matchAll(MOJIBAKE)];
    if (found.length < MIN) return [];
    return [{ at: found[0].index, snippet: `${found.length} sequences, first: ${found.slice(0, 3).map((m) => m[0]).join(' ')}` }];
  },
};
