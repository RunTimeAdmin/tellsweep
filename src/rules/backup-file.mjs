// A backup copy committed next to the file it backs up: server.py.bak, package.json.backup, .env.backup,
// app.ts.orig, page.backup.tsx. Coding agents save one before a risky edit and the commit sweeps it up; 25 of 139
// AI-built repos we sampled had one, none of 13 pre-2022 human projects did. Test fixtures are skipped (a diff tool
// may need an .orig on purpose).
const EXT = '(?:[cm]?[jt]sx?|py|go|rs|rb|php|java|vue|svelte|css|scss|html?|json|ya?ml|toml|sql|sh)';
// name.bak, name.backup, name.orig (and name.bak.2); name.backup.tsx, name_bak.py. Not name-backup.js: that is
// usually a script that makes backups (redis-backup.js, jetpack-backup.php).
const BACKUP = new RegExp(String.raw`(?:^|\/)[^/]+(?:\.(?:bak|backup|orig)(?:\.[\w-]+)?|\.backup\.${EXT}|[._-]bak\.${EXT})$`, 'i');
const FIXTURE = /(?:^|\/)(?:tests?|__tests__|spec|fixtures?|testdata|golden)\//i;
// cargo package keeps the manifest as written in Cargo.toml.orig, next to the one it rewrites, in every published crate
const CARGO_ORIG = /(?:^|\/)Cargo\.toml\.orig$/;

export default {
  id: 'backup-file',
  severity: 'P1',
  category: 'tool-files',
  since: '0.3.0',
  untracks: true, // --fix untracks the file and adds it to .gitignore
  what: 'A backup copy committed with the project: server.py.bak, package.json.backup, .env.backup, app.ts.orig, page.backup.tsx.',
  fix: 'Delete it (git has the history) or, if you need it, untrack it and add it to .gitignore.',
  files: BACKUP,
  dotfiles: true,
  pathOnly: true,
  check: (file) => FIXTURE.test(file.path) || CARGO_ORIG.test(file.path) ? [] : [{ at: null, snippet: file.path }],
};
