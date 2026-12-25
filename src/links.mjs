// Symbolic links, which tellsweep never reads or writes through: a repository can commit .gitignore or robots.txt as a
// link to a file outside itself, and reading or appending through it would reach that file.
import { lstatSync, readFileSync } from 'node:fs';
import { join, sep } from 'node:path';

export const isLink = (p) => { try { return lstatSync(p).isSymbolicLink(); } catch { return false; } };

/* whether a path under root (forward slashes, or the system's own) is a link or sits behind one: a linked folder on
   the way reaches outside just as well as a linked file */
export const behindLink = (root, rel) => rel.split(sep === '\\' ? /[\\/]/ : '/').some((_, i, parts) => isLink(join(root, ...parts.slice(0, i + 1))));

/* the text of a small file read by name (.tellsweepignore, robots.txt), or null when it is missing, a link, a folder,
   a named pipe (reading one waits forever) or over the cap */
export function readPlain(p, max = 1 << 20) {
  try { const st = lstatSync(p); return st.isFile() && st.size <= max ? readFileSync(p, 'utf8') : null; } catch { return null; }
}
