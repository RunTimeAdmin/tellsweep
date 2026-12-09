// A project with a .env template (.env.example, .env.sample) whose .gitignore does not cover .env, so the first
// `git add .` after someone fills in their keys commits them. Vite's starter .gitignore ignores *.local but not .env;
// Next.js and Create React App ignore only .env*.local in older templates. tellsweep reads the .gitignore files in
// the template's folder and every folder above it; a global gitignore on someone's own machine does not help the
// next person who clones the repo, so it is not counted.
import { ignoreMatcher } from '../config.mjs';

const TEMPLATE = /(?:^|\/)\.env\.(?:example|sample|template|dist|defaults?)$/i;
const GITIGNORE = /(?:^|\/)\.gitignore$/;

/* whether one .gitignore's text ignores a .env file sitting `below` (a path relative to that .gitignore's folder) */
function covers(text, below) {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
  let ignored = false;
  for (const line of lines) {
    const neg = line.startsWith('!'), pat = (neg ? line.slice(1) : line).replace(/^\*\*\//, '');
    // a pattern with no slash (other than a trailing one) matches a name in any folder
    const anchored = pat.replace(/\/$/, '').includes('/');
    const name = below.split('/').pop();
    const hit = anchored ? ignoreMatcher([pat])(below) : ignoreMatcher([pat])(name);
    if (hit) ignored = !neg;
  }
  return ignored;
}

export default {
  id: 'env-not-ignored',
  severity: 'P2',
  category: 'security',
  since: '0.16.0',
  what: 'A project with a .env template (.env.example and the like) whose .gitignore does not ignore .env, so the real keys go into git with the next `git add .`.',
  fix: 'Add .env and .env*.local (or .env*, then !.env.example) to .gitignore before anyone fills in a key. If a .env was ever committed, rotate what it held.',
  files: new RegExp(`${TEMPLATE.source}|${GITIGNORE.source}`, 'i'),
  dotfiles: true,
  check(file, ctx = { files: [file] }) {
    if (!TEMPLATE.test(file.path) || /(?:^|\/)node_modules\//.test(file.path)) return [];
    const dir = file.path.includes('/') ? file.path.slice(0, file.path.lastIndexOf('/')) : '';
    const target = (dir ? dir + '/' : '') + '.env';
    for (const g of ctx.files.filter((f) => GITIGNORE.test(f.path))) {
      const gdir = g.path.includes('/') ? g.path.slice(0, g.path.lastIndexOf('/')) : '';
      if (gdir && !(target === gdir || target.startsWith(gdir + '/'))) continue;
      if (covers(g.text, gdir ? target.slice(gdir.length + 1) : target)) return [];
    }
    return [{ at: null, snippet: `${target} is not in .gitignore` }];
  },
};
