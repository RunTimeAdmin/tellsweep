// A .env file in the project that holds a secret, or a .env.local file at all (frameworks say never to commit those).
// Templates (.env.example, .env.production.example, .env.sample, .env.template, .env.dist) and .env files with only settings are fine.
// tellsweep only sees files git does not ignore, so a properly ignored .env is never read.
// a template is one whose name ends in the word, wherever it sits: .env.example, .env.production.example, .env.staging.sample
const NAME = /(?:^|\/)\.env(?:\.(?![\w.-]*\.?\b(?:example|sample|template|dist|defaults?)$)[\w.-]+)?$/i;
const LOCAL = /(?:^|\/)\.env(?:\.[\w-]+)?\.local$/i;
const SECRET = /^[ \t]*(?:export[ \t]+)?([A-Z0-9_]*(?:SECRET|PASSWORD|PASSWD|TOKEN|API_?KEY|PRIVATE_KEY|ACCESS_KEY|SIGNING_KEY|ENCRYPTION_KEY|DATABASE_URL|DSN)[A-Z0-9_]*)[ \t]*=[ \t]*(['"]?)([^\s'"#]{6,})\2/gim;
// settings about a secret rather than the secret: JWT_SECRET_EXPIRES_IN, PASSWORD_MIN_LENGTH, TOKEN_HEADER
const ABOUT = /_(?:LENGTH|LEN|EXPIRY|EXPIRES(?:_IN)?|TTL|TIMEOUT|AGE|ROUNDS|COST|FILE|PATH|HEADER|NAME|TYPE|ALGORITHM|ALG|ENABLED|REQUIRED)$/;
const PLACEHOLDER = /^(?:x+|\*+|\.+|changeme|change[_-]?me|replace[_-]?me|your[_-].*|<.*>|\$\{.*\}|test|dummy|example|secret|password|todo|true|false|none|null|\d+)$/i;

export default {
  id: 'committed-env-file',
  severity: 'P1',
  category: 'secrets',
  since: '0.1.0',
  untracks: true, // --fix untracks the file and adds it to .gitignore
  what: 'A .env file with a secret in it, or any .env.local file, that git does not ignore.',
  fix: 'Untrack it (git rm --cached), add it to .gitignore, rotate any secret it held, and commit a .env.example instead.',
  files: NAME,
  dotfiles: true,
  check: (file) => {
    if (LOCAL.test(file.path)) return [{ at: null, snippet: file.path }];
    const out = [];
    for (const m of file.text.matchAll(SECRET)) {
      if (!ABOUT.test(m[1]) && !PLACEHOLDER.test(m[3])) out.push({ at: m.index, snippet: `${m[1]}=…` });
    }
    return out;
  },
};
