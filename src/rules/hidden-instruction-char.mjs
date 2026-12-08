// Characters nobody can see, inside a file a coding agent reads as instructions: CLAUDE.md, AGENTS.md, .cursorrules,
// Cursor and Copilot rule files, SKILL.md, MCP server configs. The agent reads them; the person reviewing the pull
// request doesn't. That is how a "rules file backdoor" hides an extra instruction, and how Trojan Source reorders
// what a line seems to say. Bidirectional controls, Unicode tag characters, zero-width characters and runs of
// variation selectors are reported; a byte order mark at the start of a file, and a zero-width joiner inside an
// emoji or between letters of a script that needs it (Persian, Hindi), are not.
// The character classes follow agent-config-audit's INJ-005 (Muhammad Basit Ali, MIT) and watermarks-remover's
// mark classes (Guillaume Meyer, MIT); see LICENSES/. In 3,476 instruction files across 194 AI-built repositories
// none had one, so a hit is worth reading closely.
import { MCP_FILES } from '../mcp.mjs';

export const INSTRUCTIONS = /(?:^|\/)(?:(?:CLAUDE|AGENTS|GEMINI|QWEN|CODEBUDDY)(?:\.local|\.override)?\.md|\.cursorrules|\.windsurfrules|\.clinerules|\.roorules|SKILL\.md|copilot-instructions\.md|[^/]+\.(?:prompt|instructions|agent|chatmode)\.md|[^/]+\.mdc)$|(?:^|\/)\.(?:cursor|windsurf|clinerules|roo|kiro|claude|continue|amazonq|github\/instructions|github\/prompts)\/.+\.(?:md|mdc|txt)$/;

const NAMES = {
  0x200b: 'zero width space', 0x200c: 'zero width non-joiner', 0x200d: 'zero width joiner', 0x2060: 'word joiner',
  0x180e: 'Mongolian vowel separator', 0xfeff: 'zero width no-break space', 0x202a: 'left-to-right embedding',
  0x202b: 'right-to-left embedding', 0x202c: 'pop directional formatting', 0x202d: 'left-to-right override',
  0x202e: 'right-to-left override', 0x2066: 'left-to-right isolate', 0x2067: 'right-to-left isolate',
  0x2068: 'first strong isolate', 0x2069: 'pop directional isolate',
};
const nameOf = (cp) => NAMES[cp] || (cp >= 0xe0000 && cp <= 0xe007f ? 'tag character' : cp >= 0xe0100 ? 'variation selector' : 'invisible character');
const hex = (cp) => `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`;

// runs of the characters worth a look; joiners and flag tags are sorted out below
const HIDDEN = /[\u200b-\u200d\u2060\u180e\ufeff\u202a-\u202e\u2066-\u2069]+|[\u{e0000}-\u{e007f}]+|[\u{e0100}-\u{e01ef}]{2,}/gu;
const ASCII = /[\x20-\x7e\t\n\r]/;

function legitimate(text, m) {
  const s = m[0], before = text[m.index - 1] ?? '', after = text[m.index + s.length] ?? '';
  if (m.index === 0 && s === '\ufeff') return true; // a byte order mark
  // a joiner between two non-ASCII characters: an emoji sequence (👩‍💻) or a script that needs it
  if (/^[\u200c\u200d]$/.test(s) && before && after && !ASCII.test(before) && !ASCII.test(after)) return true;
  // the tags of a subdivision flag (🏴 + tags + cancel tag)
  if (/^[\u{e0020}-\u{e007f}]+$/u.test(s) && text.slice(Math.max(0, m.index - 2), m.index) === '\u{1f3f4}' && s.endsWith('\u{e007f}')) return true;
  return false;
}

export default {
  id: 'hidden-instruction-char',
  severity: 'P1',
  category: 'agent',
  since: '0.6.0',
  what: 'An invisible character (zero-width, bidirectional control, Unicode tag) in a file an agent reads as instructions: CLAUDE.md, AGENTS.md, .cursorrules, a Cursor or Copilot rule, SKILL.md, an MCP config. The agent sees what it hides; a reviewer doesn\'t.',
  fix: 'Find out where it came from before deleting it: if someone added it on purpose, the text around it may be an injected instruction. Then remove it (most editors can show invisible characters).',
  files: new RegExp(`${INSTRUCTIONS.source}|${MCP_FILES.source}`, 'i'),
  dotfiles: true,
  check(file) {
    const out = [];
    for (const m of file.text.matchAll(HIDDEN)) {
      if (legitimate(file.text, m)) continue;
      const cps = [...m[0]].map((c) => c.codePointAt(0));
      const kinds = [...new Set(cps.map((cp) => `${hex(cp)} ${nameOf(cp)}`))].slice(0, 3).join(', ');
      const seen = (t) => t.replace(HIDDEN, '').replace(/\s+/g, ' ');
      const near = seen(file.text.slice(Math.max(0, m.index - 20), m.index)) + '⟦…⟧' + seen(file.text.slice(m.index + m[0].length, m.index + m[0].length + 20));
      // tag characters spell ASCII text one for one: show what they say
      const tags = cps.filter((cp) => cp >= 0xe0020 && cp < 0xe007f).map((cp) => String.fromCharCode(cp - 0xe0000)).join('');
      const what = tags ? `${cps.length} Unicode tag characters spelling "${tags.slice(0, 60)}"` : `${cps.length > 1 ? `${cps.length} characters: ` : ''}${kinds}`;
      out.push({ at: m.index, snippet: `${what} near "${near}"` });
    }
    return out;
  },
};
