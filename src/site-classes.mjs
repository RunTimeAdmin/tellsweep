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
export const CLASS_RULES = ['purple-gradient', 'trust-gradient', 'left-accent-card', 'gradient-text', 'glow-shadow'];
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
function check(classes) {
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
  return found;
}

/* findings under the site rule ids, with the same shape and waiver handling as lintSite */
export function lintClasses(files, { requireReason = false } = {}) {
  const out = [];
  for (const f of files) {
    for (const { at, classes, raw } of classLists(f.text)) {
      for (const id of check(classes)) out.push({ severity: SITE_RULES[id][0], id, file: f.path, line: lineOf(f, at), snippet: clip(raw) });
    }
  }
  const isKept = keeper(files, (id) => !!SITE_RULES[id], { lineOf, requireReason });
  return out.filter((x) => !isKept(x.file, x.id, x.line));
}
