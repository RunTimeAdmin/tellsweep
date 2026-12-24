// Whether a script was run as a command (node scripts/x.mjs), not imported. realpathSync first: through a linked
// folder, or a path typed in another letter case on Windows, the two names of the file differ, and a script that
// compared them as text exited 0 without doing anything.
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const isMain = (url) => {
  try { return realpathSync.native(process.argv[1]) === realpathSync.native(fileURLToPath(url)); } catch { return false; }
};
