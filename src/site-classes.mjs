// The look rules for pages styled with Tailwind classes instead of CSS: React, Vue, Svelte and Astro components
// (.jsx, .tsx, .vue, .svelte, .astro) and HTML. Most sites that Lovable, Bolt and v0 build look like this, so a
// purple gradient written as bg-gradient-to-r from-purple-600 to-indigo-600 would otherwise pass unseen.
//
// It reads each class list (class="...", className="...", className={`...`}, and the string arguments of cn(),
// clsx(), cva() and twMerge()) and reports under the same rule ids as the CSS checks in site.mjs, so levels in
// .tellsweeprc.json and tellsweep-ok waivers work the same. Only the look rules that a class list settles on its
// own are here; the rest (fonts, tracking, accessibility) need the CSS, the markup or both.
import { SITE_RULES, lineOf, clip } from './site.mjs';
import { keeper } from './waivers.mjs';

export const isClassFile = (path) => /\.(?:jsx|tsx|vue|svelte|astro)$/i.test(path);
export const CLASS_RULES = ['purple-gradient', 'trust-gradient', 'left-accent-card', 'gradient-text', 'glow-shadow', 'transition-all', 'hover-scale', 'decorative-pulse'];
// Not ai-default-indigo: indigo-600 was Tailwind UI's own default accent, and human-built Tailwind apps from before
// 2022 (Headless UI's examples, Cal.com) use text-indigo-500 and bg-indigo-600 all over. As a class it doesn't
// separate AI-built pages from human ones; the CSS check (a hex value written out) stays.

// a class list: class="..." or className='...', className={`...`} or {"..."}, Vue's :class="'...'", and the
// string arguments of the class-joining helpers
const ATTR = /\b(?:class|className|:class)\s*=\s*(?:"([^"]*)"|'([^']*)'|\{\s*(?:`([^`]*)`|"([^"]*)"|'([^']*)')\s*\})/g;
const HELPER = /\b(?:cn|clsx|classnames|cva|twMerge|twJoin|cx)\s*\(([^()]*(?:\([^()]*\)[^()]*)*)\)/g;
const STRING = /"([^"\n]*)"|'([^'\n]*)'|`([^`]*)`/g;

/* every class list in a file: [{ at, classes }] with variant prefixes (hover:, md:, dark:) and ! taken off */
export function classLists(text) {
  const out = [];
  const push = (at, s) => {
    const classes = s.split(/\s+/).filter(Boolean).map((c) => c.replace(/^[{['"`]+|['"`,:\]}]+$/g, '').split(':').pop().replace(/^!/, '')).filter((c) => /^-?[a-z]/.test(c));
    if (classes.length) out.push({ at, classes, raw: s });
  };
  for (const m of text.matchAll(ATTR)) push(m.index, m.slice(1).find((x) => x !== undefined));
  for (const m of text.matchAll(HELPER)) {
    const body = m[1], start = m.index + m[0].indexOf('(') + 1;
    for (const s of body.matchAll(STRING)) push(start + s.index, s[1] ?? s[2] ?? s[3]);
  }
  return out;
}

const GRADIENT = /^bg-(?:gradient-to-|linear-|radial|conic)/;
const STOP = /^(?:from|via|to)-([a-z]+)-\d{2,3}(?:\/\d+)?$/;
const NEUTRAL = new Set(['gray', 'slate', 'zinc', 'neutral', 'stone', 'black', 'white', 'transparent', 'current', 'inherit']);

/* the findings for one class list */
function check(classes, raw = classes.join(' '), tag = { button: false, busy: false }) {
  const found = [];
  const has = (re) => classes.some((c) => re.test(c));
  const stops = classes.map((c) => STOP.exec(c)?.[1]).filter(Boolean);
  const gradient = has(GRADIENT) && stops.length > 0;
  if (gradient && stops.some((c) => ['purple', 'violet', 'indigo'].includes(c))) found.push('purple-gradient');
  else if (gradient && stops.some((c) => c === 'blue' || c === 'sky') && stops.includes('cyan')) found.push('trust-gradient');
  if (gradient && has(/^bg-clip-text$/)) found.push('gradient-text');
  // a colored left border of 2px or more on a rounded box; Tailwind's border style is solid unless set otherwise
  if (has(/^border-l-(?:2|4|8|\[\d*[2-9]px\])$/) && has(/^rounded(?:-(?!none\b)[a-z0-9[\]]+)?$/) && !has(/^border-(?:dashed|dotted|double|none)$/)
    && classes.some((c) => { const m = /^border-(?:l-)?([a-z]+)-\d{2,3}/.exec(c); return m && !NEUTRAL.has(m[1]); })) found.push('left-accent-card');
  // a colored shadow such as shadow-indigo-500/50 (an arbitrary shadow-[...] value is left alone)
  if (classes.some((c) => { const m = /^shadow-([a-z]+)-\d{2,3}(?:\/\d+)?$/.exec(c); return m && !NEUTRAL.has(m[1]); })) found.push('glow-shadow');
  // the motion checks the CSS pass makes, as utilities: transition-all, a lift on hover, a loop that never stops
  if (classes.includes('transition-all')) found.push('transition-all');
  if (!tag.button && !has(/btn|button/i) && raw.split(/\s+/).some((c) => HOVER_LIFT.test(c))) found.push('hover-scale');
  if (has(/^animate-(?:pulse|ping|bounce)$/) && !tag.busy) found.push('decorative-pulse');
  return found;
}

// hover:scale-105, hover:scale-[1.02], hover:-translate-y-1 straight on the element (group-hover: zooms are left alone,
// the way the CSS check leaves alone what it can't tie to the hovered thing); scale-95 and scale-100 don't lift
const HOVER_LIFT = /^(?:[a-z0-9-]+:)*hover:(?:[a-z0-9-]+:)*!?(?:scale(?:-[xy])?-(?:1(?:0[2-9]|[1-9]\d)|[2-9]\d{2})|scale(?:-[xy])?-\[(?:1\.(?:0[2-9]|[1-9])|[2-9])[^\]]*\]|-translate-y-(?:px|\d|\[))/;
// a skeleton or a loading state: pulsing there is the point (the CSS check skips load, spin, skeleton, progress, busy)
const BUSY = /skeleton|loading|spinner|progress|pending|aria-busy|shimmer/i;

/* the tag a class attribute sits on, when it sits on one: its name and whether it says it is busy or a button */
function tagAt(text, at, path) {
  const open = text.lastIndexOf('<', at), close = text.lastIndexOf('>', at);
  const head = open > close ? text.slice(open, at + 1) : '';
  const name = (/^<([A-Za-z][\w.-]*)/.exec(head) || [])[1] || '';
  // the whole opening tag and the text up to the next tag ("Loading..."), or for a cn() argument just the call
  const end = text.indexOf('<', text.indexOf('>', at) + 1), own = head ? text.slice(open, end < 0 ? at + 200 : Math.min(end, at + 400)) : text.slice(at, at + 200);
  return { button: /^(?:button|[\w.]*Button)$/.test(name) || /\brole\s*=\s*["'{]?\s*["']?button/.test(head), busy: BUSY.test(own) || BUSY.test(name) || BUSY.test(path) };
}

/* the font weights a set of files asks for through utilities (font-bold, font-[650]), for the few-weights check */
const WEIGHTS = { thin: 100, extralight: 200, light: 300, normal: 400, medium: 500, semibold: 600, bold: 700, extrabold: 800, black: 900 };
export function classWeights(files) {
  const out = new Set();
  for (const f of files) for (const { classes } of classLists(f.text)) for (const c of classes) {
    const m = /^font-(?:(thin|extralight|light|normal|medium|semibold|bold|extrabold|black)|\[(\d{3})\]?)$/.exec(c); // classLists takes a closing ] off
    if (m) out.add(m[1] ? WEIGHTS[m[1]] : +m[2]);
  }
  return out;
}

/* findings under the site rule ids, with the same shape and waiver handling as lintSite */
export function lintClasses(files, { requireReason = false } = {}) {
  const out = [];
  for (const f of files) {
    let transition = false; // transition-all is reported once a file, as in the CSS check
    for (const { at, classes, raw } of classLists(f.text)) {
      for (const id of check(classes, raw, tagAt(f.text, at, f.path))) {
        if (id === 'transition-all') { if (transition) continue; transition = true; }
        out.push({ severity: SITE_RULES[id][0], id, file: f.path, line: lineOf(f, at), snippet: clip(raw) });
      }
    }
  }
  const isKept = keeper(files, (id) => !!SITE_RULES[id], { lineOf, requireReason });
  return out.filter((x) => !isKept(x.file, x.id, x.line));
}
