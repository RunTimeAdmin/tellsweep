#!/usr/bin/env node
// deslop: checks a static site's HTML and CSS for the look and wording of generated sites.
// The rules come from David's de-slop and Text guidelines (global CLAUDE.md, sections 9 and Text) plus checks
// adapted from OpenDesign's lint-artifact.ts (Apache-2.0, see LICENSES/). It is greppy on purpose: no dependencies,
// quick, and every finding carries a snippet so a person can judge it. It reads .html, .htm and .css files only,
// so copy that a script writes into the page is not checked.
//
//   node deslop.mjs <site folder or file>... [--json]
//
// Exit code 1 when anything must be fixed (P0), 0 otherwise.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, basename } from 'node:path';
import { pathToFileURL } from 'node:url';

// id: [severity, what it is, what to do]
export const RULES = {
  'purple-gradient': ['P0', 'Violet or indigo gradient, the stock AI palette.', 'Use a flat surface or one brand color.'],
  'trust-gradient': ['P0', 'Two-stop blue to cyan "trust" gradient.', 'Use a flat surface or one brand color.'],
  'ai-default-indigo': ['P0', 'Default Tailwind indigo or violet used as a color.', 'Pick the brand accent on purpose.'],
  'emoji-icon': ['P0', 'Emoji used as an icon in a heading, button, list item or icon element.', 'Use a small SVG icon, or none.'],
  'left-accent-card': ['P0', 'Rounded box with a colored left border, the stock AI card.', 'Drop the radius or the left border.'],
  'invented-metric': ['P0', 'Stock startup claim such as "10x faster" or "99.9% uptime".', 'Use a sourced number or cut it.'],
  'filler-copy': ['P0', 'Placeholder copy (lorem ipsum, "feature one").', 'Write the real copy.'],
  'instrument-serif-italic': ['P0', 'Italic Instrument Serif, the loudest current tell.', 'Emphasize another way, or not at all.'],
  'single-typeface': ['P1', 'The whole site is set in one typeface.', 'Pair a display face for headlines with a body face.'],
  'stock-display-font': ['P1', 'Headlines set in a stock generated-site face (Inter, Geist, Poppins and the like).', 'Use a display face, or set this one by hand.'],
  'tight-headline-tracking': ['P1', 'Large headline with tight negative tracking (-0.02em or tighter).', 'Use the display optical size and set tracking by hand.'],
  'gradient-text': ['P1', 'Gradient clipped onto text.', 'Drop it unless it earns its place.'],
  'caps-tracking': ['P1', 'ALL CAPS text with less than 0.06em letter-spacing.', 'Give it 0.06em or more.'],
  'long-dash': ['P1', 'Em-dash or spaced en-dash in the copy.', 'Use a comma, a period or parentheses.'],
  'slop-copy': ['P1', 'Stock AI wording (seamless, unlock, elevate, delve, "it\'s not just X, it\'s Y").', 'Say the specific thing.'],
  'placeholder-image': ['P1', 'Image from a placeholder service (Unsplash, picsum and the like).', 'Use the real image, kept with the site.'],
  'few-weights': ['P2', 'Three font weights or fewer across the site.', 'Use a wider or more distinctive range of weights.'],
  'filler-words': ['P2', 'Filler or hedging (basically, essentially, of course).', 'Cut it.'],
};

// Colors and patterns below are adapted from OpenDesign's lint-artifact.ts (Apache-2.0).
const PURPLE = ['#a855f7', '#9333ea', '#7c3aed', '#6d28d9', '#581c87', '#8b5cf6', '#a78bfa', '#c4b5fd', '#ddd6fe', '#ede9fe',
  '#6366f1', '#4f46e5', '#4338ca', '#3730a3', '#312e81', '#818cf8', '#a5b4fc', '#c7d2fe', '#e0e7ff', '#eef2ff'];
const INDIGO = ['#6366f1', '#4f46e5', '#4338ca', '#3730a3', '#8b5cf6', '#7c3aed', '#a855f7'];
const BLUE = ['#3b82f6', '#2563eb', '#1d4ed8', '#1e40af', '#1e3a8a', '#60a5fa', '#93c5fd', '#bfdbfe', '#0ea5e9', '#0284c7', '#0369a1', '#38bdf8', '#7dd3fc'];
const CYAN = ['#06b6d4', '#0891b2', '#0e7490', '#155e75', '#164e63', '#22d3ee', '#67e8f9', '#a5f3fc'];
const EMOJI = ['✨', '🚀', '🎯', '⚡', '🔥', '💡', '📈', '🎨', '🛡', '🌟', '💪', '🎉', '👋', '🙌', '✅', '⭐', '🏆'];
const METRIC = /\b\d+(?:×|x)\s+(?:faster|better|easier|cheaper|more\s+(?:productive|efficient))\b|\b99\.\d+%\s+uptime\b|\bzero[- ]downtime\b/gi;
const FILLER = /\bfeature\s+(?:one|two|three|1|2|3)\b|\blorem\s+ipsum\b|\bdolor\s+sit\s+amet\b|\bplaceholder\s+text\b|\bsample\s+content\b/gi;
const PLACEHOLDER_HOSTS = /(?:images\.)?unsplash\.com|placehold\.co|placeholder\.com|placekitten\.com|picsum\.photos/i;

// From the de-slop and Text guidelines.
const STOCK_FONTS = ['inter', 'geist', 'space grotesk', 'plus jakarta sans', 'manrope', 'outfit', 'poppins', 'montserrat', 'satoshi', 'general sans', 'clash display'];
const SLOP = /\b(?:seamless(?:ly)?|empower(?:s|ed|ing|ment)?|unlock(?:s|ed|ing)?|leverag(?:es|ed|ing)|leverage\s+(?:the|your|our|their|its|this|these|ai|data)|elevat(?:e|es|ed|ing)|streamlin(?:e|es|ed|ing)|cutting[- ]edge|game[- ]chang(?:er|ers|ing)|transformative|harness(?:es|ed|ing)?|unleash(?:es|ed|ing)?|revolutioni[sz](?:e|es|ed|ing)|delv(?:e|es|ed|ing)|a new era of|pivotal moment)\b|\bit['’]?s not just\b[^.!?<]{1,80}?,\s*it['’]?s\b/gi;
const HEDGE = /\b(?:basically|essentially|it['’]?s worth noting|of course)\b/gi;
const DASH = /—|―|&mdash;|&#8212;|&#x2014;|&horbar;|(?<=\s)(?:–|&ndash;|&#8211;)(?=\s)/gi;
const HEADLINE = /^h[12]\b|hero|display|headline|title/i;
// a headline rule is one whose target (the last part of the selector) is a headline: ".card__title" is, ".card__title span" is not
const isHeadline = (sel) => sel.split(',').some((part) => HEADLINE.test(part.trim().split(/[\s>+~]+/).pop() || ''));
const GENERIC = new Set(['serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'system-ui', 'ui-serif', 'ui-sans-serif', 'ui-monospace', 'ui-rounded',
  '-apple-system', 'blinkmacsystemfont', 'inherit', 'initial', 'unset', 'revert', 'emoji', 'math', 'fangsong']);

const blank = (s) => s.replace(/[^\n]/g, ' ');
const clip = (s) => { const t = String(s).replace(/\s+/g, ' ').trim(); return t.length > 90 ? t.slice(0, 87) + '...' : t; };
function lineOf(file, at) {
  if (!file.starts) { file.starts = [0]; for (let i = 0; i < file.text.length; i++) if (file.text[i] === '\n') file.starts.push(i + 1); }
  let lo = 0, hi = file.starts.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (file.starts[mid] <= at) lo = mid; else hi = mid - 1; }
  return lo + 1;
}

/* CSS: rules as { file, sel, at, decls: [{ prop, value, v (vars resolved), at }] }, kept at their place in the file */
function splitDecls(body, at) {
  const out = []; let depth = 0, quote = null, start = 0;
  const push = (end) => {
    const piece = body.slice(start, end), colon = piece.indexOf(':');
    if (colon > 0) out.push({ prop: piece.slice(0, colon).trim().toLowerCase(), value: piece.slice(colon + 1).trim(), at: at + start + (piece.length - piece.trimStart().length) });
  };
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (quote) { if (c === quote) quote = null; } else if (c === '"' || c === "'") quote = c;
    else if (c === '(') depth++; else if (c === ')') depth--;
    else if (c === ';' && depth <= 0) { push(i); start = i + 1; }
  }
  push(body.length);
  return out;
}
function collectCss(file, css, offset, list) {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, blank);
  for (const m of text.matchAll(/([^{}]*)\{([^{}]*)\}/g)) {
    const lead = m[1].length - m[1].trimStart().length;
    list.push({ file, sel: m[1].trim().replace(/\s+/g, ' '), at: offset + m.index + lead, decls: splitDecls(m[2], offset + m.index + m[1].length + 1) });
  }
}
function gradients(v) {
  const out = [];
  for (const m of v.matchAll(/(?:repeating-)?(?:linear|radial|conic)-gradient\(/gi)) {
    let depth = 1, i = m.index + m[0].length;
    while (i < v.length && depth) { if (v[i] === '(') depth++; else if (v[i] === ')') depth--; i++; }
    out.push(v.slice(m.index, i));
  }
  return out;
}
const toPx = (v) => {
  if (!v) return null;
  const c = /^(?:clamp|min|max)\((.*)\)$/i.exec(v.trim()); if (c) { const parts = c[1].split(','); return toPx(parts[parts.length - 1].trim()); }
  const m = /^(-?\d*\.?\d+)(px|rem|em)$/i.exec(v.trim()); if (!m) return null;
  return m[2].toLowerCase() === 'px' ? +m[1] : +m[1] * 16;
};
const toEm = (v, fontPx) => { // letter-spacing as a share of the font size; null when it cannot be told
  const t = v.trim().toLowerCase(); if (t === 'normal' || t === '0') return 0;
  const m = /^(-?\d*\.?\d+)(em|px|rem)$/.exec(t); if (!m) return null;
  if (m[2] === 'em') return +m[1];
  return (m[2] === 'px' ? +m[1] : +m[1] * 16) / (fontPx || 16);
};
const firstFamily = (v) => { const f = v.split(',')[0].trim().replace(/^["']|["']$/g, '').toLowerCase(); return !f || f.includes('var(') ? null : f; };
const shorthandFamily = (v) => { const m = /(?:^|\s)[\d.]+(?:px|rem|em|%|pt|vw|vh)(?:\s*\/\s*[\w.%]+)?\s+(.+)$/i.exec(v); return m ? firstFamily(m[1]) : null; };

/* Text a reader sees: tags, scripts, styles and code blanked out in place, so positions still give line numbers */
function visibleText(html) {
  const s = html.replace(/<!--[\s\S]*?-->|<(script|style|pre|code|svg|template|textarea)\b[\s\S]*?<\/\1\s*>/gi, blank);
  return s.replace(/<[^>]*>/g, (tag) => {
    const b = blank(tag).split('');
    for (const k of tag.matchAll(/\s(?:alt|title|aria-label|placeholder|content)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) {
      const val = k[1] ?? k[2], start = k.index + k[0].length - val.length - 1;
      for (let i = 0; i < val.length; i++) b[start + i] = val[i];
    }
    return b.join('');
  });
}

export function lintSite(files) {
  const out = [], rules = [];
  const add = (id, file, at, snippet) => out.push({ severity: RULES[id][0], id, file: file ? file.path : null, line: file && at != null ? lineOf(file, at) : null, snippet: clip(snippet) });

  for (const f of files) {
    if (/\.css$/i.test(f.path)) { collectCss(f, f.text, 0, rules); continue; }
    for (const m of f.text.matchAll(/(<style\b[^>]*>)([\s\S]*?)<\/style>/gi)) collectCss(f, m[2], m.index + m[1].length, rules);
    for (const m of f.text.matchAll(/\sstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) {
      const body = m[1] ?? m[2];
      rules.push({ file: f, sel: '[style]', at: m.index + 1, inline: true, decls: splitDecls(body, m.index + m[0].length - body.length - 1) });
    }
  }

  /* custom properties, so that var(--x) is judged by what it holds */
  const tokens = new Map();
  for (const r of rules) for (const d of r.decls) if (d.prop.startsWith('--')) tokens.set(d.prop, d.value);
  const resolve = (v, depth = 0) => depth > 4 ? v : v.replace(/var\(\s*(--[\w-]+)\s*(?:,([^()]*))?\)/g,
    (m, n, fb) => tokens.has(n) ? resolve(tokens.get(n), depth + 1) : fb != null ? resolve(fb.trim(), depth + 1) : m);
  for (const r of rules) for (const d of r.decls) d.v = resolve(d.value);

  /* each declaration on its own: colors, gradients, placeholder images */
  for (const r of rules) for (const d of r.decls) {
    const low = d.v.toLowerCase(); let purple = false;
    for (const g of gradients(low)) {
      if (PURPLE.some((h) => g.includes(h)) || /\b(?:purple|violet|indigo)\b/.test(g)) { add('purple-gradient', r.file, d.at, `${d.prop}: ${d.value}`); purple = true; break; }
      if ((BLUE.some((h) => g.includes(h)) || /\bblue\b/.test(g)) && (CYAN.some((h) => g.includes(h)) || /\b(?:cyan|aqua)\b/.test(g))) { add('trust-gradient', r.file, d.at, `${d.prop}: ${d.value}`); break; }
    }
    if (!purple && INDIGO.some((h) => low.includes(h))) add('ai-default-indigo', r.file, d.at, `${d.prop}: ${d.value}`);
    if (/url\(/.test(low) && PLACEHOLDER_HOSTS.test(low)) add('placeholder-image', r.file, d.at, `${d.prop}: ${d.value}`);
  }

  /* rules with the same selector read together: a selector may set caps in one place and tracking in another */
  const groups = new Map();
  for (const r of rules) {
    const key = r.inline ? r.file.path + '@' + r.at : r.sel;
    if (!groups.has(key)) groups.set(key, { sel: r.sel, decls: [] });
    groups.get(key).decls.push(...r.decls.map((d) => ({ ...d, file: r.file })));
  }
  const families = new Map(), weights = new Set([400]); // body text is 400 unless something says otherwise
  for (const { sel, decls } of groups.values()) {
    const last = (...props) => { for (let i = decls.length - 1; i >= 0; i--) if (props.includes(decls[i].prop)) return decls[i]; return null; };
    const face = sel.startsWith('@font-face');
    const ff = decls.find((d) => (d.prop === 'font-family' || d.prop === 'font') && /instrument serif/i.test(d.v));
    if (ff && (/italic/i.test(ff.v) || decls.some((d) => d.prop === 'font-style' && /italic/i.test(d.v)))) add('instrument-serif-italic', ff.file, ff.at, `${sel} { ${ff.prop}: ${ff.value} }`);
    if (face) continue;

    const fsDecl = last('font-size'), fontPx = fsDecl ? toPx(fsDecl.v) : null, ls = last('letter-spacing');
    const tt = last('text-transform');
    if (tt && /uppercase/i.test(tt.v)) {
      const ratio = ls ? toEm(ls.v, fontPx) : 0;
      if (ratio !== null && ratio < 0.06 - 1e-9) add('caps-tracking', tt.file, tt.at, `${sel} { text-transform: uppercase; letter-spacing: ${ls ? ls.value : 'none'} }`);
    }
    if (ls) {
      const ratio = toEm(ls.v, fontPx);
      if (ratio !== null && ratio <= -0.02 + 1e-9 && (isHeadline(sel) || (fontPx || 0) >= 32)) add('tight-headline-tracking', ls.file, ls.at, `${sel} { letter-spacing: ${ls.value} }`);
    }
    const clipText = decls.find((d) => (d.prop === 'background-clip' || d.prop === '-webkit-background-clip') && /\btext\b/i.test(d.v));
    if (clipText && decls.some((d) => d.prop.startsWith('background') && /gradient\(/i.test(d.v))) add('gradient-text', clipText.file, clipText.at, `${sel} { ${clipText.prop}: text }`);
    const bl = last('border-left'), br = last('border-radius');
    if (bl && br && /solid/i.test(bl.v) && +((/(\d*\.?\d+)px/.exec(bl.v) || [])[1] || 0) >= 2 && parseFloat(br.v) > 0) add('left-accent-card', bl.file, bl.at, `${sel} { border-left: ${bl.value}; border-radius: ${br.value} }`);

    for (const d of decls) {
      if (d.prop === 'font-family' || d.prop === 'font') {
        const fam = d.prop === 'font' ? shorthandFamily(d.v) : firstFamily(d.v);
        if (fam && !GENERIC.has(fam)) {
          if (!families.has(fam)) families.set(fam, { headline: null, base: null, any: d });
          const e = families.get(fam);
          if (isHeadline(sel) && !e.headline) e.headline = d;
          if (/^(?:html|body|:root|\*)$/i.test(sel) && !e.base) e.base = d;
        }
      }
      const w = d.prop === 'font-weight' ? d.v.trim() : d.prop === 'font' ? ((/^(?:italic\s+|oblique\s+)?(\d{3}|bold)\b/i.exec(d.v.trim()) || [])[1] || '') : '';
      if (/^\d{3}$/.test(w)) weights.add(+w); else if (/^bold$/i.test(w)) weights.add(700); else if (/^normal$/i.test(w)) weights.add(400);
    }
  }

  /* the site as a whole: typefaces and weights */
  const text = [...families.keys()].filter((f) => !/mono|code|courier|consol/i.test(f));
  if (text.length === 1) add('single-typeface', null, null, `every font-family is "${text[0]}"`);
  const headlineFaces = [...families].filter(([, e]) => e.headline);
  for (const [fam, e] of headlineFaces.length ? headlineFaces : [...families].filter(([, e]) => e.base)) {
    if (STOCK_FONTS.includes(fam)) { const d = e.headline || e.base; add('stock-display-font', d.file, d.at, `${fam} on headlines`); }
  }
  if (families.size && weights.size <= 3) add('few-weights', null, null, `weights used: ${[...weights].sort((a, b) => a - b).join(', ')}`);

  /* the page itself: icons, images and the words a reader sees */
  for (const f of files) {
    if (!/\.html?$/i.test(f.path)) continue;
    for (const e of EMOJI) {
      if (!f.text.includes(e)) continue;
      const re = new RegExp(`<(?:h[1-6]|button|li)\\b[^>]*>[^<]*${e}|<\\w+\\b[^>]*class=["'][^"']*icon[^"']*["'][^>]*>[^<]*${e}`, 'giu');
      for (const m of f.text.matchAll(re)) add('emoji-icon', f, m.index, m[0]);
    }
    for (const m of f.text.matchAll(/\s(?:src|srcset|href|poster)\s*=\s*["']([^"']*)["']/gi)) if (PLACEHOLDER_HOSTS.test(m[1])) add('placeholder-image', f, m.index + 1, m[0]);
    for (const m of f.text.matchAll(/fonts\.googleapis\.com[^"'\s)]*Instrument\+Serif:ital/gi)) add('instrument-serif-italic', f, m.index, m[0]);
    const v = visibleText(f.text);
    const words = (re, id) => { for (const m of v.matchAll(re)) add(id, f, m.index, v.slice(Math.max(0, m.index - 35), m.index + m[0].length + 35)); };
    words(METRIC, 'invented-metric'); words(FILLER, 'filler-copy'); words(DASH, 'long-dash'); words(SLOP, 'slop-copy'); words(HEDGE, 'filler-words');
  }

  /* kept on purpose: a comment holding "deslop-ok <rule> [<rule>...]" passes those rules on its own line and the next */
  const kept = new Map();
  for (const f of files) for (const m of f.text.matchAll(/deslop-ok((?:[\s,]+[a-z]+(?:-[a-z]+)+)+)/g)) {
    const line = lineOf(f, m.index);
    for (const id of m[1].split(/[\s,]+/).filter((x) => RULES[x])) kept.set(`${f.path}|${id}|${line}`, true).set(`${f.path}|${id}|${line + 1}`, true);
  }
  const rank = { P0: 0, P1: 1, P2: 2 };
  return out.filter((x) => !kept.has(`${x.file}|${x.id}|${x.line}`)).sort((a, b) => rank[a.severity] - rank[b.severity] || String(a.file).localeCompare(String(b.file)) || (a.line || 0) - (b.line || 0));
}

/* command line */
function siteFiles(target) {
  const list = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      if (name.startsWith('.') || name === 'node_modules') continue;
      const p = join(dir, name), st = statSync(p);
      if (st.isDirectory()) walk(p); else if (/\.(?:html?|css)$/i.test(name) && !/\.min\.css$/i.test(name)) list.push(p);
    }
  };
  if (statSync(target).isDirectory()) walk(target); else list.push(target);
  const root = statSync(target).isDirectory() ? target : join(target, '..');
  return list.map((p) => ({ path: relative(root, p).split('\\').join('/') || basename(p), text: readFileSync(p, 'utf8') }));
}

function report(target, files, findings) {
  const nHtml = files.filter((f) => /\.html?$/i.test(f.path)).length;
  console.log(`\n${target}  (${nHtml} HTML, ${files.length - nHtml} CSS)`);
  const shown = new Map(), more = new Map();
  for (const f of findings) {
    const key = f.file + '|' + f.id, n = (shown.get(key) || 0) + 1; shown.set(key, n);
    if (n > 3) { more.set(key, (more.get(key) || 0) + 1); continue; }
    const where = f.file ? `${f.file}${f.line ? ':' + f.line : ''}` : '(whole site)';
    console.log(`  ${f.severity}  ${f.id.padEnd(24)} ${where}  ${f.snippet}`);
    if (n === 3) { const rest = findings.filter((g) => g.file + '|' + g.id === key).length - 3; if (rest > 0) console.log(`      and ${rest} more ${f.id} in ${f.file}`); }
  }
  const count = (s) => findings.filter((f) => f.severity === s).length;
  console.log(findings.length ? `  ${findings.length} findings: ${count('P0')} must fix (P0), ${count('P1')} should fix (P1), ${count('P2')} nice to fix (P2)` : '  clean');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2), json = args.includes('--json'), targets = args.filter((a) => a !== '--json');
  if (!targets.length) { console.log('node deslop.mjs <site folder or file>... [--json]'); process.exit(2); }
  const all = [];
  for (const t of targets) {
    const files = siteFiles(t), findings = lintSite(files);
    all.push({ target: t, files: files.length, findings });
    if (!json) report(t, files, findings);
  }
  if (json) console.log(JSON.stringify(all, null, 1));
  else {
    const seen = [...new Set(all.flatMap((s) => s.findings.map((f) => f.id)))];
    if (seen.length) { console.log('\nWhat they mean:'); for (const id of Object.keys(RULES).filter((k) => seen.includes(k))) console.log(`  ${id}: ${RULES[id][1]} ${RULES[id][2]}`); }
  }
  process.exit(all.some((s) => s.findings.some((f) => f.severity === 'P0')) ? 1 : 0);
}
