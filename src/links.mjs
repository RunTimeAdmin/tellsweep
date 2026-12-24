// Symbolic links, which tellsweep never reads or writes through: a repository can commit .gitignore or robots.txt as a
// link to a file outside itself, and reading or appending through it would reach that file.
import { lstatSync } from 'node:fs';
import { join, sep } from 'node:path';

export const isLink = (p) => { try { return lstatSync(p).isSymbolicLink(); } catch { return false; } };

/* whether a path under root (forward slashes, or the system's own) is a link or sits behind one: a linked folder on
   the way reaches outside just as well as a linked file */
export const behindLink = (root, rel) => rel.split(sep === '\\' ? /[\\/]/ : '/').some((_, i, parts) => isLink(join(root, ...parts.slice(0, i + 1))));

