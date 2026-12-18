// The path of someone's own computer left in a file: /Users/dana/Projects/app/src/db.ts, C:\Users\dana\Documents\...
// Coding agents work with absolute paths and write them into READMEs, configs, notebooks and comments, where they
// break for everyone else and name the person whose machine it was. To stay clear of the example paths people
// write in docs (/home/user/..., /home/andrew/sherlock), it counts only a real-looking name followed by a folder
// where code lives (Projects, Desktop, Documents, repos, AppData...). The idea is from secretlint's no-homedir rule
// (MIT). Test and fixture paths are skipped.
// tellsweep-ok-file local-path-leak: the examples above show the pattern on purpose
const DEV = String.raw`(?:Desktop|Documents|Downloads|Projects?|projects?|dev|Dev|Developer|code|Code|src|repos?|Repos?|workspaces?|Workspace|git|Git|GitHub|github|gitlab|Sites|Library|AppData|OneDrive|Dropbox|source|\.claude|\.cursor)`;
const SEP = String.raw`(?:/|\\{1,2})`;
const PATH = new RegExp(String.raw`(?:(?<![\w.~-])/(?:Users|home)/|\b[A-Za-z]:${SEP}Users${SEP})([A-Za-z][\w.-]{1,31})${SEP}${DEV}(?=${SEP}|["'\s\`)\]>,;:]|$)[^\s"'\`)\]>,;]*`, 'g');
// names people write as stand-ins, and the users CI machines and containers run as
const STAND_IN = /^(?:user|users|username|user-?name|your[-_.]?(?:user)?(?:name)?|you|me|my[-_]?(?:user[-_]?name|user|name)|name|runner|runneradmin|ubuntu|vagrant|node|app|admin|root|travis|circleci|jenkins|codespace|gitpod|vscode|john|jane|john[-_.]?doe|jane[-_.]?doe|jdoe|foo|bar|foobar|example|test|tester|default|public|shared|alice|bob|someone|somebody|dev|developer|www|web|html|srv|sites?|xxx+|abc|.*\.(?:com|org|net|io|dev|app))$/i;
import { XCODE_TEST } from '../text.mjs';
const TEST = /(?:^|\/)(?:tests?|__tests__|spec|e2e|testing|fixtures?|testdata|mocks?)\/|[._-](?:test|spec)\.[a-z]+$|(?:^|\/)test_[^/]+\.py$|_test\.(?:go|py|rs)$/i;

export default {
  id: 'local-path-leak',
  severity: 'P2',
  category: 'tool-files',
  since: '0.2.0',
  what: 'A path on someone\'s own computer: /Users/<name>/Projects/..., /home/<name>/code/..., C:\\Users\\<name>\\Documents\\...',
  fix: 'Use a path relative to the project, an environment variable, or ~ in docs; it breaks on every other machine and names whose it was.',
  files: /\.(?:[cm]?[jt]sx?|py|pyi|rb|go|rs|java|kts?|swift|c|cc|cpp|h|hpp|cs|php|sh|bash|zsh|ps1|lua|dart|scala|vue|svelte|astro|md|mdx|markdown|txt|rst|adoc|json|jsonc|ya?ml|toml|ini|cfg|conf|env|ipynb)$/i,
  check: (file) => TEST.test(file.path) || XCODE_TEST.test(file.path) || /(?:^|\/)(?:package-lock\.json|yarn\.lock|pnpm-lock\.yaml|Cargo\.lock|poetry\.lock)$/.test(file.path) ? []
    : [...file.text.matchAll(PATH)].filter((m) => !STAND_IN.test(m[1])).map((m) => ({ at: m.index, snippet: m[0] })),
};
