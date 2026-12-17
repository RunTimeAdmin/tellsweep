// tellsweep-ok-file swallowed-promise: the header quotes the calls the rule looks for, as examples
// A promise whose error is thrown away: .catch(() => {}), .catch(() => null), .catch(e => undefined). One of them
// is often deliberate (a best-effort cleanup, an analytics ping). A file that does it again and again is covering
// errors up rather than handling them, and generated code does that far more often than people do: in the 151 repos
// of bench/ai-sample.json with JavaScript there are 0.23 a thousand lines, against 0.016 in the 23 human releases
// and apps of bench/corpus.json and bench/apps.json. At four a file, with tests and minified bundles left out, it
// flags 9 of the AI repos and none of the human ones. A plain empty catch block (try { ... } catch {}) is left alone: the human
// releases have more of those (0.13 a thousand lines) than the AI repos (0.09). Looking at swallowed errors at all
// comes from slop-scan's defensive rules (Ben Vinegar, MIT); the pattern and the threshold are tellsweep's.
const JS = /\.(?:[cm]?[jt]sx?|vue|svelte|astro)$/i;
// .catch( then an arrow whose parameter, if any, goes unused: () => {}, (_) => null, e => undefined, () => void 0
const SWALLOW = /\.catch\(\s*(?:\(\s*[\w$]*\s*\)|[\w$]+)\s*=>\s*(?:\{\s*\}|undefined\b|null\b|void\s+0\b)\s*\)/g;
const MIN = 4;
// browser tests wait on things that may not happen (page.waitForSelector(...).catch(() => {})), and the human
// releases predate most of those suites, so tests are left out rather than judged on too little
const TEST = /(?:^|\/)(?:tests?|__tests__|spec|e2e|cypress|playwright)\/|[._-](?:test|spec|e2e)\.[a-z]+$|\.integration\.[a-z]+$/i;

export default {
  id: 'swallowed-promise',
  severity: 'P2',
  category: 'code',
  since: '0.29.0',
  what: `${MIN} or more promise errors thrown away in one JavaScript or TypeScript file: .catch(() => {}), .catch(() => null).`,
  fix: 'Handle the error, log it, or let it reach a caller that can. Keep a bare .catch(() => {}) only where failing is truly fine, and say why in a comment.',
  files: JS,
  check(file) {
    if (TEST.test(file.path)) return [];
    // a minified bundle someone else built (Filament's file-upload.js, committed under public/) is not the
    // project's own code: one line of thousands of characters
    if (file.text.length > 5000 && file.text.length / (file.text.split('\n').length) > 500) return [];
    const found = [...file.text.matchAll(SWALLOW)].map((m) => ({ at: m.index, snippet: m[0].replace(/\s+/g, ' ') }));
    return found.length >= MIN ? found : [];
  },
};
