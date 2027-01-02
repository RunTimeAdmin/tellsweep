// The grade card (--card, --card-svg): one run as a letter, the counts and the three worst findings, made to be shown
// to other people. So it holds less than the report: the folder's own name and never the path to it, each finding's
// place inside the project, and no quote from the code. Only pasted chat and prose are quoted, with keys masked and
// home folders cut; anything else shows its rule id. The grade comes from the counts and nothing else. It says how
// much there is to fix, not how likely it is that AI wrote the project.
import { lstatSync } from 'node:fs';
import { basename, isAbsolute, relative, resolve, sep } from 'node:path';
import { behindLink, isLink } from './links.mjs';
import { maskSecrets } from './rules/secret-in-code.mjs';
import { printable, xml } from './report-formats.mjs';

const LEVELS = ['P0', 'P1', 'P2'];
export const countsOf = (findings) => Object.fromEntries(LEVELS.map((s) => [s, findings.filter((f) => f.severity === s).length]));

/* The grade, worst level first. docs/usage.md has the same table:
     F   3 or more P0
     D   1 or 2 P0
     C   no P0, more than 5 P1
     B   no P0, 1 to 5 P1, or more than 10 P2
     A   no P0 or P1, 1 to 10 P2
     A+  nothing found */
export function gradeOf({ P0, P1, P2 }) {
  if (P0) return P0 > 2 ? 'F' : 'D';
  if (P1 > 5) return 'C';
  if (P1 || P2 > 10) return 'B';
  return P2 ? 'A' : 'A+';
}

// the last line, by what the worst finding is about; the order breaks ties between findings of one level
const VERDICT = {
  secrets: 'Rotate the keys first.',
  agent: 'Someone should read the agent settings.',
  mcp: 'Someone should read the MCP setup.',
  security: 'There are holes to close.',
  chat: 'Part of the chat got committed.',
  code: 'The model left gaps in the code.',
  compliance: 'Privacy and email rules need a look.',
  site: 'The site needs another pass.',
  'tool-files': 'The AI tools left their things behind.',
  prose: 'The writing needs an editor.',
  waivers: 'Some waivers need another look.',
  local: 'Your own rules found something.',
};
const ORDER = Object.keys(VERDICT);

const graphemes = new Intl.Segmenter('en', { granularity: 'grapheme' });
const WIDE = /\p{Emoji_Presentation}|\ufe0f|[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60\uffe0-\uffe6]|[\u{20000}-\u{3fffd}]/u;
const ZERO = /^[\p{Mn}\p{Me}\p{Cf}]+$/u;
const cells = (g) => (WIDE.test(g) ? 2 : ZERO.test(g) ? 0 : 1);
/* columns a text takes in a terminal: two for CJK and emoji */
export const widthOf = (s) => { let n = 0; for (const { segment } of graphemes.segment(s)) n += cells(segment); return n; };
const DOTS = '...';
function clipTo(s, max) {
  if (widthOf(s) <= max) return s;
  let out = '', n = DOTS.length;
  for (const { segment } of graphemes.segment(s)) { if ((n += cells(segment)) > max) break; out += segment; }
  return out.trimEnd() + DOTS;
}
/* the end of a place says more than its start: .../orders/route.ts:12 */
function clipStart(s, max) {
  const parts = [...graphemes.segment(s)].map((x) => x.segment);
  if (widthOf(s) <= max) return s;
  let out = '', n = DOTS.length;
  for (const g of parts.reverse()) { if ((n += cells(g)) > max) break; out = g + out; }
  return DOTS + out;
}

// one safe line: keys masked, line breaks gone, control and bidi characters spelled out
const line = (s) => printable(maskSecrets(String(s).slice(0, 2000)).replace(/\s+/g, ' ').trim());
const HOME = /(?:\b[A-Za-z]:)?[\\/]{1,2}(?:Users|home)[\\/]{1,2}[^\s"'`<>]+/g;
const nameOf = (target) => line(basename(resolve(target))) || 'project';

/* the worst findings: by level, and within a level one of each rule before a second of any */
function worst(findings, rules, top) {
  const nth = new Map();
  return findings.map((f) => {
    const k = f.severity + f.id, n = nth.get(k) || 0;
    nth.set(k, n + 1);
    const about = ORDER.indexOf(rules[f.id]?.category);
    return { f, n, about: about < 0 ? ORDER.length : about };
  }).sort((a, b) => LEVELS.indexOf(a.f.severity) - LEVELS.indexOf(b.f.severity) || a.n - b.n || a.about - b.about).slice(0, top).map((x) => x.f);
}

/* what either card shows, from the run's scans ([{ target, files, findings }]) and the rules by id. scope says what
   the run left out ("lines changed since main"): an A+ for three changed lines isn't one for the project */
function cardOf(scans, { rules = {}, scope = [], top = 3 } = {}) {
  const findings = scans.flatMap((s) => s.findings.map((f) => ({ ...f, from: s.target })));
  const files = scans.reduce((n, s) => n + s.files, 0), counts = countsOf(findings), first = worst(findings, rules, top);
  const names = [...new Set(scans.map((s) => nameOf(s.target)))];
  const graded = files > 0 || findings.length > 0;
  const verdict = !graded ? 'There was nothing here to check.'
    : !findings.length ? 'Nothing to fix.'
      : counts.P0 || counts.P1 ? `${VERDICT[rules[first[0].id]?.category] ?? 'There is something to fix.'}${counts.P0 ? ` Fix the P0${counts.P0 === 1 ? '' : 's'} before you ship.` : ''}`
        : 'Small stuff. Fix it while you\'re in there.';
  return {
    name: names.slice(0, 3).join(', ') + (names.length > 3 ? ` and ${names.length - 3} more` : ''),
    grade: graded ? gradeOf(counts) : 'n/a', counts, verdict,
    scope: [`${files} file${files === 1 ? '' : 's'} checked`, ...scope].map(line).join(', '),
    findings: first.map((f) => {
      // with several folders, a place starts with its folder's name; a file named on its own is its own place
      const at = f.file ? `${scans.length > 1 && f.file !== basename(f.from) ? `${nameOf(f.from)}/` : ''}${f.file}` : null;
      return {
        level: f.severity, id: line(f.id), where: at ? line(at) + (f.line ? `:${f.line}` : '') : '(whole project)',
        quote: ['chat', 'prose'].includes(rules[f.id]?.category) ? line(String(f.snippet ?? '').replace(HOME, '~/...')) : '',
      };
    }),
    more: findings.length - first.length,
  };
}

const FOOTER = 'npx tellsweep · github.com/RunTimeAdmin/tellsweep';
const countLine = (c) => LEVELS.map((s) => `${s} ${c[s]}`).join('   ');
const moreLine = (n) => `and ${n} more finding${n === 1 ? '' : 's'}`;

/* the card as text, in a box 72 columns wide */
export function renderTerminalCard(scans, options) {
  const c = cardOf(scans, options), inner = 68, out = [];
  const row = (s = '') => { const t = clipTo(s, inner); out.push(`│ ${t}${' '.repeat(inner - widthOf(t))} │`); };
  const rule = (l, r) => out.push(l + '─'.repeat(inner + 2) + r);
  rule('┌', '┐');
  row(c.name);
  row(c.scope);
  row();
  row(`Grade ${c.grade}      ${countLine(c.counts)}`);
  if (c.findings.length) row();
  for (const f of c.findings) {
    const id = clipTo(f.id, 30);
    row(`${f.level}  ${id}  ${clipStart(f.where, inner - 6 - widthOf(id))}`);
    if (f.quote) row(`    "${clipTo(f.quote, inner - 6)}"`);
  }
  if (c.more) row(`    ${moreLine(c.more)}`);
  row();
  row(c.verdict);
  rule('├', '┤');
  row(FOOTER);
  rule('└', '┘');
  return out.join('\n');
}

const INK = { 'A+': '#1a7f37', A: '#1a7f37', B: '#4d6b00', C: '#8a5a00', D: '#b54200', F: '#b3261e', 'n/a': '#57606a' };

/* the card as an SVG file that loads nothing: no fonts, images, links, styles or scripts. Every text goes through
   t(), which escapes it: a file name is the scanned repository's to choose, and it can hold <script> */
export function renderSvgCard(scans, options) {
  const c = cardOf(scans, options), color = INK[c.grade], W = 720, out = [];
  const t = (x, y, size, fill, s, more = '') => out.push(`  <text x="${x}" y="${y}" font-size="${size}" fill="${fill}"${more}>${xml(s)}</text>`);
  const bold = ' font-weight="700"', ink = '#1f2328', soft = '#57606a';
  t(168, 54, 22, ink, clipTo(c.name, 38), bold);
  t(168, 78, 13, soft, clipTo(c.scope, 66));
  t(168, 112, 16, ink, countLine(c.counts), `${bold} xml:space="preserve"`);
  let y = 162;
  for (const f of c.findings) {
    const id = clipTo(f.id, 30);
    t(32, y, 14, color, f.level, bold);
    t(62, y, 14, ink, id, bold);
    t(62 + Math.ceil((widthOf(id) + 2) * 8.6), y, 14, soft, clipStart(f.where, 70 - widthOf(id)));
    if (f.quote) t(62, (y += 20), 13, soft, `"${clipTo(f.quote, 74)}"`);
    y += 28;
  }
  if (c.more) { t(62, y, 13, soft, moreLine(c.more)); y += 28; }
  t(32, (y += 6), 15, ink, clipTo(c.verdict, 72), bold);
  const H = y + 56;
  t(32, H - 18, 12, soft, FOOTER);
  const label = `tellsweep grade for ${c.name}: ${c.grade}. ${countLine(c.counts).replace(/ {3}/g, ', ')}.`;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${xml(label)}" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, 'DejaVu Sans Mono', monospace">`,
    `  <title>${xml(label)}</title>`,
    `  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="6" fill="#ffffff" stroke="#d0d7de"/>`,
    `  <rect x="32" y="28" width="112" height="92" rx="4" fill="${color}"/>`,
    `  <text x="88" y="${c.grade === 'n/a' ? 86 : 94}" font-size="${c.grade === 'n/a' ? 34 : 56}" font-weight="700" fill="#ffffff" text-anchor="middle">${c.grade}</text>`,
    ...out.slice(0, -1),
    `  <line x1="0" y1="${H - 40}" x2="${W}" y2="${H - 40}" stroke="#d0d7de"/>`,
    out.at(-1),
    '</svg>',
  ].join('\n') + '\n';
}

/* why --card-svg can't write to this path, or null. The file often sits in the repository being checked, which could
   hold a link there that leads anywhere; and .svg only, so a slip (--card-svg README.md) can't cost a file */
export function cardFileProblem(path) {
  if (!path || !/\.svg$/i.test(path)) return `--card-svg needs a file name ending in .svg${path ? `, not ${path}` : ''}`;
  const rel = relative(process.cwd(), resolve(path)), inside = rel !== '..' && !rel.startsWith('..' + sep) && !isAbsolute(rel);
  if (inside ? behindLink(process.cwd(), rel) : isLink(path)) return `--card-svg ${path} is a link or behind one, and tellsweep doesn't write through links`;
  try { if (!lstatSync(path).isFile()) return `--card-svg ${path} is there already and isn't a file`; } catch { /* not there yet: the usual case */ }
  return null;
}
