// tellsweep audit --readiness: the operations half of a launch-readiness review. The security and compliance sheets
// ask whether the code does something dangerous; this one asks whether the things around the code exist at all:
// tests, a CI workflow, automated dependency updates, an error tracker, a health check, account deletion, database
// migrations, indexes on foreign keys, a second environment, backups. R13 to R19 ask the same of the security work
// around the code: a threat model, written invariants, fuzzing, review on pull requests, an incident plan, and who
// holds which key and which admin right. For the last two the files only show where to start the list. R20 to R23 are the
// build and the bill: a wait before new packages install, pinned Actions, secret scanning, a cap on AI spend.
//
// Each item is a presence check over the whole project, the way no-privacy-page is: the answer is a fact the files
// show (a playwright.config.ts, a .github/dependabot.yml, Sentry.init), with the file that proves it. "missing" means
// none of the files this sheet knows was there, not that the app has none: an error tracker set up in the host's
// dashboard or a backup schedule in Supabase's settings never shows in a repository. Those items say so.
import { readdirSync, readFileSync, lstatSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { NOT_APP, codeOf } from './security.mjs';
import { behindLink } from './links.mjs';

const CODE = /\.(?:[cm]?[jt]sx?|vue|svelte|astro|py|rb|php|go|java|kt|cs|ex|exs|rs|swift|dart|scala)$/i;
const PAGE = /\.(?:html?|[jt]sx|vue|svelte|astro|erb|ejs|hbs|njk|liquid|twig|blade\.php)$/i;
const ROUTE = /\.(?:get|post|put|patch|delete|all)\(\s*['"`]\/|@\w+\.(?:get|post|put|patch|delete|route)\(|export\s+(?:async\s+)?function\s+(?:GET|POST|PUT|PATCH|DELETE)\b|urlpatterns|Route::|@(?:Get|Post|Put|Patch|Delete|Request)Mapping|\bfunc\s+\w+\(\s*w\s+http\.ResponseWriter|HandleFunc\(|\bresources?\s+:\w+/;
const FRAMEWORK = /(?:^|\/)(?:next|nuxt|astro|svelte|remix|gatsby|vite)\.config\.[cm]?[jt]s$|(?:^|\/)manage\.py$|(?:^|\/)config\/routes\.rb$|(?:^|\/)artisan$/;
const MANIFEST = /(?:^|\/)(?:package\.json|requirements[^/]*\.txt|pyproject\.toml|Pipfile|Gemfile|go\.mod|composer\.json|Cargo\.toml|mix\.exs|pom\.xml|build\.gradle(?:\.kts)?)$/;
const SKIP = /(?:^|\/)(?:node_modules|vendor|dist|build|out|\.next|\.nuxt|\.svelte-kit|coverage|\.venv|venv|__pycache__)\//;
const TEST_FILE = /(?:^|\/)(?:tests?|__tests__|spec|specs)\/[^/]+\.\w+$|[._-](?:test|spec)\.[cm]?[jt]sx?$|(?:^|\/)test_[^/]+\.py$|_test\.(?:py|go|rs|exs)$|_spec\.rb$|Tests?\.(?:cs|java|kt)$/;
// Foundry and Truffle tests, in any folder
const TEST_SOL = /(?:\.t|Test)\.sol$|(?:^|\/)Test[A-Z]\w*\.sol$/;
const SIGNUP = /\bsign_?[uU]p\(|\bsignUpWith\w+\(|auth\.signUp\b|createUserWithEmailAndPassword|\bregisterUser\s*\(|\bregister_user\s*\(|\bcreateAccount\s*\(|\bcreate_account\s*\(|['"`]\/(?:api\/)?(?:v\d\/)?(?:auth\/|users\/|accounts\/)?(?:signup|sign-up|sign_up|register)['"`/]|<SignUp\b|path\(\s*['"]signup|RegisterController|class\s+Register\w*View\b|UserCreationForm/;
// case matters: DELETE_USER as a constant's name is not a call
const DELETE_USER = /\b[dD]elete_?[uU]ser\b|\bdelete_user\b|auth\.admin\.deleteUser|\b[dD]elete_?[aA]ccount\b|\bdelete_account\b|\bdestroy_?[aA]ccount\b|\bremove_?[aA]ccount\b|\bclose_?[aA]ccount\b|\b[aA]ccount_?[dD]eletion\b|\busers\.delete\(|\buser\.delete\(\)|\bUser\.destroy\b|\buser\.destroy\b|\b(?:DELETE|delete)\s+(?:FROM|from)\s+["`]?(?:public\.)?(?:auth\.)?users\b|\b[dD]elete\s+(?:my|your)\s+account\b|\/(?:api\/)?(?:account|me|user|users\/me)\/delete\b/;
// error trackers: a package in a manifest, or an import or init call in the code (a name alone in a string is not
// one). PostHog and Plausible are analytics first, so they don't count
const TRACKER_DEP = /"@sentry\/[\w-]+"|^\s*sentry[-_]sdk\b|gem\s+['"]sentry-|getsentry\/sentry|"@bugsnag\/[\w-]+"|gem\s+['"]bugsnag|"rollbar"|^\s*rollbar\b|gem\s+['"]rollbar|"@honeybadger-io\/[\w-]+"|gem\s+['"]honeybadger|^\s*honeybadger\b|"@datadog\/browser-(?:logs|rum)"|"dd-trace"|^\s*ddtrace\b|"@highlight-run\/[\w-]+"|"newrelic"|^\s*newrelic\b|"@appsignal\/[\w-]+"|"@airbrake\/[\w-]+"|"raygun4?\w*"|"elastic-apm-node"|"@opentelemetry\/sdk-[\w-]+"|^\s*opentelemetry-sdk\b|"logrocket"|"@axiomhq\/[\w-]+"|"@logtail\/[\w-]+"|"trackjs"/im;
const TRACKER_CODE = /\bSentry\.init\(|\bsentry_sdk\.init\(|\bBugsnag\.start\(|\bnew\s+Rollbar\(|\bRollbar\.init\(|\bHoneybadger\.configure\(|\bdatadogRum\.init\(|\bdatadogLogs\.init\(|\bLogRocket\.init\(|\bnewrelic\.agent\b|require\(\s*['"]newrelic['"]\s*\)|import\s+['"]newrelic['"]|\bnew\s+NodeSDK\(/;
const HEALTH_ROUTE = /['"`]\/(?:api\/)?(?:health|healthz|healthcheck|health-check|readyz|livez|ready|alive|ping|status)['"`/]|(?:^|\/)(?:health|healthz|healthcheck|ping)\/route\.[jt]s$|def\s+(?:health|healthz|healthcheck)\s*\(|func\s+[Hh]ealth\w*\s*\(/;
const HEALTH_CONFIG = /^\s*HEALTHCHECK\s|livenessProbe:|readinessProbe:|healthCheckPath|health_check_path|\[\[?(?:http_service\.)?checks\]?\]|\[\[services\.http_checks\]\]|healthcheck:\s*$|"healthcheckPath"|healthcheckPath\s*=/m;
const SCRIPT = /(?:^|\/)(?:scripts?|tools?|seeds?|seeders|bin|migrations?)\/|(?:^|\/)seed\.[cm]?[jt]s$|\.min\.js$|\.integration\.[cm]?[jt]s$/i;
const WEB = /\.(?:[cm]?[jt]sx?|vue|svelte|astro|py|rb|php|cs|java|kt|go|ex|exs)$/i;
const DB = /@prisma\/client|\bprisma\b|drizzle-orm|\bsequelize\b|\btypeorm\b|\bknex\b|\bkysely\b|@supabase\/supabase-js|\bsqlalchemy\b|\bdjango\b|\bactiverecord\b|\brails\b|\bpg\b|\bmysql2?\b|\bpsycopg|\bgorm\b|\bsqlx\b|\bmongoose\b|\bpymongo\b|\bmongodb\b|\bbetter-sqlite3\b|\beloquent\b|laravel\/framework/i;
const MIGRATIONS = /(?:^|\/)(?:migrations?|migrate|alembic\/versions|db\/migrate|drizzle|supabase\/migrations|prisma\/migrations|database\/migrations)\/[^/]+\.(?:sql|[cm]?[jt]s|py|rb|php|go)$/i;
const DOWN = /exports\.down\b|export\s+(?:async\s+)?function\s+down\b|async\s+down\s*\(|\bdef\s+down\b|def\s+downgrade\s*\([^)]*\)\s*(?:->\s*None\s*)?:\s*\n\s+(?!pass\b)\S|public\s+function\s+down\s*\(|\.down\.sql$|--\s*\+migrate\s+Down|--\s*\+goose\s+Down/;

// smart contracts: the project's own, not a dependency in lib/, a mock or a deploy script
const CONTRACT = /\.(?:sol|vy|cairo|move)$|(?:^|\/)Anchor\.toml$/i;
const NOT_CONTRACT = /(?:^|\/)(?:lib|scripts?|mocks?|interfaces?|dependencies|openzeppelin)\/|\.[st]\.sol$|(?:^|\/)I[A-Z][^/]*\.sol$/;
// written down: a Markdown file outside dot folders, agent skills and vendored code
const NOTE = /\.(?:md|mdx|adoc|rst|txt)$/i;
const NOT_NOTE = /(?:^|\/)(?:\.[^/]+|skills?|agents?|commands?|prompts?|templates?|lib|node_modules|vendor)\//i;
const INVARIANT_TEST = /\bfunction\s+(?:invariant_?|statefulFuzz_?|echidna_|property_)\w*\s*\(|\bRuleBasedStateMachine\b/;
// a Foundry test that takes arguments is fed random ones
const FUZZ_SOL = /\bfunction\s+test\w*\(\s*[A-Za-z]/;
const FUZZ_DEP = /"(?:fast-check|@fast-check\/[\w-]+|@jazzer\.js\/[\w-]+|jsfuzz)"|(?:^|["'\s])(?:hypothesis|atheris)(?=["'\s=<>~[;,]|$)|^\s*(?:proptest|quickcheck|libfuzzer-sys|arbitrary)\s*=|\bjqwik\b/m;
// Echidna and Medusa configs, and files or folders named for invariants (Compound's scenario/src/Invariant/)
const INVARIANT_FILE = /(?:^|\/)(?:echidna[^/]*\.ya?ml|medusa\.json|certora\/.*\.(?:spec|conf)|invariants?\/[^/]+\.(?:sol|[cm]?[jt]s|py|rs)|invariants?\.(?:t\.sol|sol|[cm]?[jt]s|py|rs))$/i;
const FUZZ_FILE = /(?:^|\/)(?:echidna[^/]*\.ya?ml|medusa\.json|fuzz_targets\/[^/]+\.rs)$/i;
// a workflow or pipeline that starts on a pull request, not one that only reads github.event.pull_request
const ON_PR = /^\s*(?:-\s*)?['"]?pull_request(?:_target)?['"]?\s*(?::|#|$)|^\s*['"]?on['"]?\s*:.*\bpull_request(?:_target)?\b|\bmerge_request/m;
const AI_REVIEW_FILE = /(?:^|\/)(?:\.coderabbit\.ya?ml|greptile\.json|\.greptile\/config\.json|ellipsis\.ya?ml|\.pr_agent\.toml|\.cursor\/BUGBOT\.md|\.gemini\/config\.ya?ml)$/i;
const AI_REVIEW_CI = /\banthropics\/claude-code-(?:action|security-review)|\bopenai\/codex-action|\bgoogle-github-actions\/run-gemini-cli|\bcoderabbitai\/|\b(?:qodo-ai|codium-ai|the-pr-agent)\/pr-agent/i;
const STATIC_CI = /\bgithub\/codeql-action|\bsemgrep\b|\bslither\b|\baderyn\b|\bmythril\b|\bbandit\b|\bgosec\b|\bbrakeman\b|\bsonar(?:cloud|qube|source)\b|\btellsweep\b/i;
const PRIVILEGED = /\bonly(?:Owner|Role|Admin|Governance|Governor|Guardian|Minter|Operator|Authorized)\b|\brequiresAuth\b|\b_checkOwner\(|\bAccessControl\b|\bhas_one\s*=\s*authority\b/;
const PAUSE = /\bwhenNotPaused\b|\b_pause\(\)|\bfunction\s+pause\w*\s*\(/;
// a variable whose name says its value is a secret. Browser-side names are public by design
const SECRET_NAME = /^(?!(?:NEXT_PUBLIC|VITE|REACT_APP|PUBLIC|NUXT_PUBLIC|EXPO_PUBLIC|GATSBY)_)(?!.*(?:PUBLISHABLE|PUBLIC_KEY|ANON_KEY|SITE_KEY|_KEY_ID$|TOKEN_(?:URL|EXPIR|TTL|LIFETIME|LIMIT)|MAX_TOKENS|_TOKENS$|(?:_FILE|_PATH|_LENGTH|_NAME|_EXPIRY|_ENABLED|_ADDRESS|_URI|_ID|_INDEX|_TABLE|_BROKER|_TIMEOUT|_ALLOW_CREDENTIALS|_SYNC)$))\w*(?:SECRET|PRIVATE_KEY|API_?KEY|ACCESS_KEY|AUTH_?KEY|SERVICE_ROLE|_KEY$|TOKEN|PASSWORD|PASSWD|MNEMONIC|SEED_PHRASE|DATABASE_URL|CREDENTIALS)\w*$/;

// scanners that stop a secret at commit or in CI; a config file or baseline of theirs counts too
const SECRET_SCAN = /\b(?:gitleaks|trufflehog|ggshield|detect-secrets|git-secrets|secretlint|talisman)\b/i;
const HOOK_FILE = /(?:^|\/)(?:\.pre-commit-config\.ya?ml|lefthook\.ya?ml|\.husky\/[^/]+|\.githooks\/[^/]+)$/;
const SECRET_SCAN_FILE = /(?:^|\/)(?:\.?gitleaks\.toml|\.secrets\.baseline|\.gitguardian\.ya?ml|\.secretlintrc[^/]*|\.talismanrc)$/;
// a call to a paid model, and the setting that bounds one answer
const AI_CALL = /\bchat\.completions\.create\(|\bresponses\.create\(|\b(?:anthropic|claude)\w*\.(?:beta\.)?messages\.(?:create|stream)\(|\b(?:\w*[mM]odels?|gemini\w*)\.generateContent(?:Stream)?\(|\bgenerate_content\(|\b(?:streamText|generateText|generateObject|streamObject)\(|\bimages\.generate\(|\breplicate\.run\(|api\.(?:openai|anthropic)\.com\/v1|generativelanguage\.googleapis\.com\/v1|openrouter\.ai\/api|api\.groq\.com\/openai|ai\.gateway\.lovable\.dev/;
const AI_LIMIT = /\bmax_?(?:output_?|completion_?)?tokens\b/i;
// code that signs transactions: a wallet library beside a private key or seed phrase in the environment
const WALLET_DEP = /"(?:ethers|viem|web3|@solana\/(?:web3\.js|kit)|bitcoinjs-lib|@coral-xyz\/anchor)"|^\s*(?:web3|eth-account|solana|solders)\b/m;
const SERVER_KIND = /(?:^|\/)(?:next|nuxt|remix)\.config\.[cm]?[jt]s$|(?:^|\/)manage\.py$|(?:^|\/)config\/routes\.rb$|(?:^|\/)artisan$|(?:^|\/)supabase\//;
const SIGNING_KEY = /(?:^|_)(?:PRIVATE_KEY|MNEMONIC|SEED_PHRASE|KEYPAIR)(?:_|$)|WALLET_(?:KEY|SECRET)/;

const where = (list, n = 3) => list.slice(0, n).join(', ') + (list.length > n ? ` and ${list.length - n} more` : '');

/* every file name under a folder target, dot folders included (that is where CI and Dependabot live), and a reader
   for the few small files this sheet opens. git's list when it is a checkout, so ignored build output stays out;
   links are never followed, and a file over 512 KB is not read */
export function projectOf(dir) {
  let paths;
  const r = spawnSync('git', ['-C', dir, 'ls-files', '-co', '--exclude-standard', '-z'], { encoding: 'utf8', maxBuffer: 1 << 28 });
  if (r.status === 0) paths = r.stdout.split('\0').filter(Boolean);
  else {
    paths = [];
    const walk = (d, rel) => {
      for (const name of readdirSync(d)) {
        if (name === '.git' || name === 'node_modules' || paths.length > 100000) continue;
        const p = join(d, name), st = lstatSync(p), rr = rel ? `${rel}/${name}` : name;
        if (st.isSymbolicLink()) continue;
        if (st.isDirectory()) walk(p, rr); else paths.push(rr);
      }
    };
    walk(dir, '');
  }
  paths = paths.filter((p) => !SKIP.test(p));
  // git also lists a file that has since moved behind a linked folder, so every folder on the way is checked
  const read = (rel) => {
    try { const p = join(dir, rel), st = lstatSync(p); return behindLink(dir, rel) || !st.isFile() || st.size > 512 * 1024 ? '' : readFileSync(p, 'utf8'); } catch { return ''; }
  };
  return { paths, read };
}

/* code with comments and JavaScript regex literals blanked: a tracker named in a comment is not installed, and a
   scanner's own patterns (/deleteUser|Sentry\.init/) are not the app calling them */
const REGEX_LITERAL = /((?:[=(,:!&|?{};[>]|\breturn)\s*)\/(?![/*])(?:\\.|\[(?:\\.|[^\]\n])*\]|[^/\n\\[])+\/[dgimsuvy]*/g;
const plain = (f) => {
  let text = codeOf(f.path, f.text);
  if (/\.[cm]?[jt]sx?$/i.test(f.path)) text = text.replace(REGEX_LITERAL, (m, pre) => pre + ' '.repeat(m.length - pre.length));
  return { path: f.path, text };
};

/* what the sheet works from: names, a few files read by name, and the app code the scan already read */
function facts({ paths, read }, scanned = []) {
  const app = paths.filter((p) => !NOT_APP.test(p));
  const code = scanned.filter((f) => f.text && CODE.test(f.path) && !NOT_APP.test(f.path));
  // code the scan did not read (no security rule asked for it): read here, capped so a big repo stays quick
  const seen = new Set(code.map((f) => f.path));
  for (const p of app.filter((p) => CODE.test(p) && !seen.has(p)).slice(0, 3000)) code.push({ path: p, text: read(p) });
  for (let i = 0; i < code.length; i++) code[i] = plain(code[i]);
  const manifests = paths.filter((p) => MANIFEST.test(p) && !NOT_APP.test(p)).slice(0, 40).map((p) => ({ path: p, text: read(p) }));
  const ci = paths.filter((p) => /^\.github\/workflows\/[^/]+\.ya?ml$|(?:^|\/)\.gitlab-ci\.ya?ml$|^\.circleci\/config\.ya?ml$|^azure-pipelines\.ya?ml$|(?:^|\/)Jenkinsfile$|^bitbucket-pipelines\.ya?ml$|^\.buildkite\/[^/]+\.ya?ml$|^\.woodpecker(?:\.ya?ml|\/[^/]+\.ya?ml)$|^\.drone\.ya?ml$|^\.travis\.ya?ml$/.test(p)).map((p) => ({ path: p, text: read(p) }));
  const routes = code.filter((f) => ROUTE.test(f.text) || /(?:^|\/)(?:app|src\/app)\/.*\/route\.[jt]s$|(?:^|\/)pages\/api\//.test(f.path));
  const pages = app.filter((p) => PAGE.test(p));
  const deps = manifests.map((m) => m.text).join('\n');
  const contracts = app.filter((p) => CONTRACT.test(p) && !NOT_CONTRACT.test(p));
  const notes = paths.filter((p) => NOTE.test(p) && !NOT_NOTE.test(p)).slice(0, 1000);
  return { paths, app, code, manifests, ci, routes, pages, deps, read, contracts, notes,
    server: routes.length > 0 || paths.some((p) => FRAMEWORK.test(p)),
    site: pages.length > 0 || paths.some((p) => FRAMEWORK.test(p)) };
}

/* where something is written down: a file named for it, or a heading in a Markdown file that names it */
function writtenDown(x, name, heading) {
  const named = x.notes.filter((p) => name.test(p.replace(/^.*\//, '')));
  if (named.length) return named;
  return x.notes.filter((p) => heading.test(x.read(p).replace(/^(```|~~~)[\s\S]*?^\1/gm, '')));
}

/* names of the secrets the project uses, from .env examples, CI and the code: names only, and .env itself is never
   opened. The start of a key list, not the whole of it */
export function secretNames(x) {
  const names = new Set(), add = (text, re) => { for (const m of text.matchAll(re)) if (SECRET_NAME.test(m[1]) && m[1] !== 'GITHUB_TOKEN') names.add(m[1]); };
  for (const p of x.paths.filter((p) => /(?:^|\/)\.?env[^/]*\.(?:example|sample|template|dist)$|(?:^|\/)\.env-(?:example|sample|template)$/i.test(p))) add(x.read(p), /^\s*#?\s*(?:export\s+)?([A-Z][A-Z0-9_]+)\s*=/gm);
  for (const f of x.ci) add(f.text, /\bsecrets\.([A-Z][A-Z0-9_]+)/g);
  for (const f of x.code) add(f.text, /(?:\bprocess\.env\.|\bprocess\.env\[['"]|\bos\.environ\[['"]|\bos\.environ\.get\(\s*['"]|\bos\.getenv\(\s*['"]|\bos\.Getenv\(\s*"|\bDeno\.env\.get\(\s*['"]|\bENV(?:\.fetch\(|\[)\s*['"]|\benv\(\s*['"])([A-Z][A-Z0-9_]+)/g);
  return [...names].sort();
}

/* how long a package manager waits before it installs a new release: [{ path, key, value, minutes }]. The unit differs
   (npm counts days, pnpm and Yarn minutes, Bun seconds), so the same 7 is a week in one and seconds in another */
export function releaseAges(x) {
  const KEYS = [[/(?:^|\/)\.npmrc$/, /^\s*(min-release-age)\s*=\s*['"]?(\d+)()/m, 1440], [/(?:^|\/)\.npmrc$/, /^\s*(minimum-release-age)\s*=\s*['"]?(\d+)()/m, 1],
    [/(?:^|\/)pnpm-workspace\.yaml$/, /^\s*(minimumReleaseAge)\s*:\s*['"]?(\d+)()/m, 1], [/(?:^|\/)\.yarnrc\.yml$/, /^\s*(npmMinimalAgeGate)\s*:\s*['"]?(\d+)\s*([smhdw]?)/m, 1],
    [/(?:^|\/)bunfig\.toml$/, /^\s*(minimumReleaseAge)\s*=\s*['"]?(\d+)\s*([smhdw]?)/m, 1 / 60]];
  const UNIT = { s: 1 / 60, m: 1, h: 60, d: 1440, w: 10080 };
  return x.paths.flatMap((p) => KEYS.filter(([file]) => file.test(p)).flatMap(([, re, unit]) => {
    const m = re.exec(x.read(p));
    return m ? [{ path: p, key: m[1], value: m[2] + m[3], minutes: m[2] * (UNIT[m[3]] ?? unit) }] : [];
  }));
}

/* the kind of project, which decides which items matter first. A guess from the files, so it hides nothing */
export function kindOf(x) {
  if (x.contracts.length || (WALLET_DEP.test(x.deps) && secretNames(x).some((n) => SIGNING_KEY.test(n)))) return 'smart contracts, or code that signs transactions. Start with R13 to R19: keys, people and process drain more projects than a missing index does';
  // a Vite or Astro config alone is as often a static page; routes, a server framework or a database say backend
  if (x.routes.length || DB.test(x.deps) || x.paths.some((p) => SERVER_KIND.test(p))) return 'an app with a backend. Start with R1, R5, R6, R11, R17 and R20 to R23';
  if (x.site) return 'a website with no backend seen. Most of this sheet is for apps; tellsweep --preset launch checks the site itself';
  return null;
}

/* each item: n, title, check(facts) -> { status: found | missing | n/a | by hand, evidence?, note? }, ask */
export const READINESS = [
  { n: 'R1', title: 'Unit and integration tests',
    ask: 'Do the tests cover the money and auth paths (sign-up, login, checkout, webhooks), and do they run before every deploy?',
    check(x) {
      // test code only: not dot folders (agent specs), fixtures, browser tests (R2), scripts, or __init__.py and READMEs
      const tests = x.paths.filter((p) => (TEST_FILE.test(p) && CODE.test(p) || TEST_SOL.test(p)) && !/(?:^|\/)(?:\.[^/]+|lib|mocks?|fixtures?|e2e|playwright|cypress|scripts?)\/|(?:^|\/)__init__\.py$/.test(p));
      const pkgs = x.manifests.filter((m) => /package\.json$/.test(m.path));
      // npm init's placeholder script fails on purpose, so it is no test script
      const placeholder = pkgs.find((m) => /"test"\s*:\s*"echo \\"Error: no test specified\\" && exit 1"/.test(m.text));
      if (tests.length) return { status: 'found', evidence: `${tests.length} test file${tests.length === 1 ? '' : 's'}: ${where(tests)}` };
      return { status: 'missing', note: placeholder ? `${placeholder.path} still has npm's placeholder test script` : 'no test files found (*.test.*, *_test.*, test_*.py, tests/, spec/)' };
    } },
  { n: 'R2', title: 'End-to-end tests',
    ask: 'Does a browser test walk the main path a user takes (sign up, pay, use the thing) against a running build?',
    check(x) {
      if (!x.site) return { status: 'n/a', note: 'no pages or front-end framework here' };
      const cfg = x.paths.filter((p) => /(?:^|\/)(?:playwright|cypress|wdio|nightwatch)\.conf(?:ig)?\.[cm]?[jt]s$|(?:^|\/)cypress\.json$|(?:^|\/)codecept\.conf\.[jt]s$/.test(p));
      const dep = /@playwright\/test|"cypress"|"webdriverio"|"@wdio\/|pytest-playwright|capybara/.exec(x.deps);
      const files = x.paths.filter((p) => /(?:^|\/)(?:e2e|cypress\/e2e|playwright)\/[^/]+\.[cm]?[jt]s$|\.e2e\.[cm]?[jt]s$|\.cy\.[cm]?[jt]s$/.test(p));
      if (cfg.length || files.length) return { status: 'found', evidence: where([...new Set([...cfg, ...files])]) };
      if (dep) return { status: 'found', evidence: `${dep[0].replace(/"/g, '')} in a manifest, but no config or test files seen` };
      return { status: 'missing', note: 'no Playwright, Cypress or WebdriverIO config, and no e2e/ folder' };
    } },
  { n: 'R3', title: 'CI pipeline',
    ask: 'Does CI run the tests and a build on every pull request, and does a failing run block the merge (branch protection)?',
    check(x) {
      if (!x.ci.length) return { status: 'missing', note: 'no GitHub Actions, GitLab CI, CircleCI, Azure Pipelines, Jenkinsfile or Bitbucket Pipelines file' };
      const runs = x.ci.filter((f) => /\b(?:npm|pnpm|yarn|bun)\s+(?:run\s+)?test\b|\bnpx\s+(?:vitest|jest|playwright)|\bvitest\b|\bjest\b|\bpytest\b|python -m (?:pytest|unittest)|\bgo test\b|\bcargo test\b|\bbundle exec (?:rspec|rails test)|\brspec\b|\bphpunit\b|\bdotnet test\b|\bmvn\b[^\n]*\b(?:test|verify)\b|\bgradle\w*\s+(?:test|check|build)\b|\bmix test\b|\bnode --test\b|playwright test|artisan test\b|\bpest\b|\bctest\b|\bxcodebuild\b[^\n]*\btest\b|\bswift test\b|\bflutter test\b|\bdeno test\b|\btox\b|\bnox\b|\bmake test\b|\bjust test\b|\bforge (?:test|coverage)\b|\bhardhat (?:test|coverage)\b|\banchor test\b|codecov|coverallsapp/.test(f.text));
      return runs.length ? { status: 'found', evidence: `tests run in ${where(runs.map((f) => f.path))}` }
        : { status: 'found', evidence: where(x.ci.map((f) => f.path)), note: 'none of these files runs a test command this sheet knows (npm test, pytest, go test and the like): check the build steps run the tests' };
    } },
  { n: 'R4', title: 'Dependency updates and scanning',
    ask: 'Are vulnerable packages flagged and updated on a schedule? Open the repository\'s Dependabot alerts too: they can be on with no file here.',
    check(x) {
      const cfg = x.paths.filter((p) => /^\.github\/dependabot\.ya?ml$|(?:^|\/)renovate\.json5?$|(?:^|\/)\.renovaterc(?:\.json5?)?$|^\.github\/renovate\.json5?$|^\.gitlab\/renovate\.json5?$/.test(p));
      const scan = x.ci.filter((f) => /npm audit|pnpm audit|yarn (?:npm )?audit|osv-scanner|snyk|pip-audit|safety check|bundler-audit|bundle[- ]audit|govulncheck|cargo audit|trivy|grype|dependency-review-action|dependency-check|socket(?:dev)?\b/i.test(f.text));
      const npm = x.manifests.filter((m) => /package\.json$/.test(m.path) && /"(?:dependencies|devDependencies)"\s*:\s*\{\s*"/.test(m.text));
      const lockless = npm.filter((m) => { const dir = m.path.replace(/package\.json$/, ''); return !['package-lock.json', 'yarn.lock', 'pnpm-lock.yaml', 'bun.lockb', 'bun.lock', 'npm-shrinkwrap.json'].some((l) => x.paths.includes(dir + l)) && !x.paths.some((p) => /(?:^|\/)(?:package-lock\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?)$/.test(p) && dir.startsWith(p.replace(/[^/]+$/, ''))); }).map((m) => m.path);
      const note = lockless.length ? `no lockfile for ${where(lockless)}: installs can pull different versions each time` : undefined;
      if (cfg.length || scan.length) return { status: 'found', evidence: where([...cfg, ...scan.map((f) => `${f.path} (audit step)`)]), note };
      return { status: 'missing', note: note ? `no Dependabot or Renovate config and no audit step in CI; ${note}` : 'no Dependabot or Renovate config and no audit step in CI' };
    } },
  { n: 'R5', title: 'Error tracking',
    ask: 'When the app throws in production, does someone get told? Check the alert rules in the tracker, not only that it is installed.',
    check(x) {
      if (!x.server && !x.site) return { status: 'n/a', note: 'no app here' };
      const dep = x.manifests.find((f) => TRACKER_DEP.test(f.text)), call = dep ? null : x.code.find((f) => TRACKER_CODE.test(f.text));
      const hit = dep || call, m = hit && (dep ? TRACKER_DEP : TRACKER_CODE).exec(hit.text)[0].trim().replace(/^gem\s+['"]|["']|\($/g, '');
      return hit ? { status: 'found', evidence: `${m} in ${hit.path}` }
        : { status: 'missing', note: 'no Sentry, Bugsnag, Rollbar, Honeybadger, Datadog, New Relic, Highlight or OpenTelemetry SDK. A host\'s built-in logs (Vercel, Netlify, Render) don\'t page anyone by default' };
    } },
  { n: 'R6', title: 'Health check for uptime monitoring',
    ask: 'Is an uptime monitor (UptimeRobot, Better Stack, Checkly, the host\'s own) pointed at the live site, and does someone get the alert? That lives outside the repository.',
    check(x) {
      if (!x.server) return { status: 'n/a', note: x.site ? 'a static site: monitor the home page itself' : 'no server here' };
      const route = x.routes.find((f) => !SCRIPT.test(f.path) && (HEALTH_ROUTE.test(f.text) || HEALTH_ROUTE.test(f.path)));
      const cfg = x.paths.filter((p) => /(?:^|\/)(?:Dockerfile[^/]*|docker-compose[^/]*\.ya?ml|compose\.ya?ml|fly\.toml|render\.ya?ml|railway\.json|railway\.toml|app\.ya?ml|[^/]*\.k8s\.ya?ml|(?:k8s|kubernetes|helm|deploy|charts)\/[^/]+\.ya?ml)$/.test(p)).slice(0, 30).find((p) => HEALTH_CONFIG.test(x.read(p)));
      if (route || cfg) return { status: 'found', evidence: where([route?.path, cfg && `${cfg} (health check)`].filter(Boolean)) };
      return { status: 'missing', note: 'no /health, /healthz or /status route and no health check in a Dockerfile, compose, fly.toml or render.yaml' };
    } },
  { n: 'R7', title: 'Account deletion',
    ask: 'Can a user delete their account and data from inside the app? Apple requires it for apps with sign-up, and GDPR and California give users the right to ask. Does it also delete their rows, files and the auth user, and cancel their subscription?',
    check(x) {
      const app = x.code.filter((f) => WEB.test(f.path) && !SCRIPT.test(f.path));
      const signup = app.filter((f) => SIGNUP.test(f.text));
      if (!signup.length) return { status: 'n/a', note: 'no sign-up seen' };
      const del = app.find((f) => DELETE_USER.test(f.text)) || x.paths.filter((p) => PAGE.test(p) && !NOT_APP.test(p)).slice(0, 500).map((p) => ({ path: p, text: x.read(p) })).find((f) => DELETE_USER.test(f.text));
      return del ? { status: 'found', evidence: del.path }
        : { status: 'missing', note: `sign-up in ${where(signup.map((f) => f.path), 2)}, and nothing here deletes a user or offers to` };
    } },
  { n: 'R8', title: 'Database migrations and rollback',
    ask: 'Is every schema change a committed migration, applied the same way in staging and production? To roll back, is there a down migration or a tested restore?',
    check(x) {
      const migrations = x.paths.filter((p) => MIGRATIONS.test(p));
      const prisma = x.paths.some((p) => /(?:^|\/)schema\.prisma$/.test(p));
      const db = DB.test(x.deps) || prisma || x.paths.some((p) => /(?:^|\/)supabase\//.test(p));
      if (!db && !migrations.length) return { status: 'n/a', note: 'no database client or schema seen' };
      // MongoDB keeps no schema to migrate; only a SQL client or schema asks for migrations
      const sqlDb = prisma || x.paths.some((p) => /(?:^|\/)supabase\//.test(p)) || [...x.deps.matchAll(new RegExp(DB.source, 'gi'))].some((m) => !/mongo/i.test(m[0]));
      if (!sqlDb && !migrations.length) return { status: 'n/a', note: 'MongoDB only: no schema migrations to keep' };
      if (!migrations.length) return { status: 'missing', note: prisma ? 'schema.prisma with no prisma/migrations: `prisma db push` changes the database with no history to roll back' : 'a database client but no migrations folder: schema changes made by hand leave no history' };
      const down = migrations.filter((p) => DOWN.test(p) || DOWN.test(x.read(p))).length;
      const folders = [...new Set(migrations.map((p) => p.replace(/\/[^/]+$/, '')))];
      return { status: 'found', evidence: `${migrations.length} in ${where(folders, 2)}`,
        note: down ? `${down} of ${migrations.length} have a down step` : 'forward-only (no down steps): a rollback is a new migration, or a restore from backup' };
    } },
  { n: 'R9', title: 'Indexes on foreign keys',
    ask: 'Postgres does not index a foreign key on its own. Do the columns you filter and join on (user_id, org_id) have an index? Supabase\'s Performance Advisor lists the ones it finds.',
    check(x) {
      const sql = x.paths.filter((p) => /\.sql$/i.test(p) && !NOT_APP.test(p) && !/seed/i.test(p)).slice(0, 400).map((p) => ({ path: p, text: x.read(p) }));
      const prisma = x.paths.filter((p) => /(?:^|\/)schema\.prisma$/.test(p)).map((p) => ({ path: p, text: x.read(p) }));
      if (!sql.length && !prisma.length) return { status: 'n/a', note: 'no SQL migrations or Prisma schema' };
      const missing = [...unindexedSql(sql), ...unindexedPrisma(prisma)];
      if (!missing.length) return { status: 'found', evidence: 'every foreign key seen has an index' };
      return { status: 'missing', note: `${missing.length} foreign key${missing.length === 1 ? '' : 's'} with no index: ${where(missing, 5)}` };
    } },
  { n: 'R10', title: 'A second environment (staging or previews)',
    ask: 'Is there a place to try a change against a copy of production before users see it, with its own database and test-mode payment keys?',
    check(x) {
      const env = x.paths.filter((p) => /(?:^|\/)\.env\.(?:staging|stage|preview|qa|uat)(?:\.example)?$|(?:^|\/)(?:staging|stage|preview)\.(?:ya?ml|toml|json|env)$|(?:^|\/)fly\.staging\.toml$|(?:^|\/)config\/environments\/staging\.rb$|(?:^|\/)settings\/staging\.py$/i.test(p));
      const ci = x.ci.filter((f) => /environment:\s*['"]?(?:staging|preview|qa|uat)\b|deploy[-_](?:staging|preview)|--env[= ](?:staging|preview)|vercel\s+deploy(?![^\n]*--prod)|netlify deploy(?![^\n]*--prod)/i.test(f.text)).map((f) => f.path);
      const host = x.paths.filter((p) => /(?:^|\/)(?:vercel\.json|netlify\.toml)$/.test(p));
      if (env.length || ci.length) return { status: 'found', evidence: where([...env, ...ci]) };
      if (host.length) return { status: 'found', evidence: `${where(host, 1)} (preview deploys)`, note: 'previews share the production database unless the preview env vars point elsewhere' };
      return { status: 'by hand', note: 'none named in the files; a host\'s branch deploys don\'t always show here' };
    } },
  { n: 'R11', title: 'Backups and disaster recovery',
    ask: 'Are database backups on (daily at least, point-in-time for anything with money), kept outside the main account, and has anyone restored one? Write down who does what if the database or the host is gone.',
    check(x) {
      const db = DB.test(x.deps) || x.paths.some((p) => /(?:^|\/)(?:schema\.prisma|supabase\/)/.test(p));
      if (!db) return { status: 'n/a', note: 'no database seen' };
      const runbook = x.paths.find((p) => /(?:^|\/)(?:backup|restore|disaster|runbook|dr)[^/]*\.(?:md|sh|ya?ml)$/i.test(p));
      return { status: 'by hand', note: runbook ? `${runbook} is a start; the schedule itself lives in the provider's settings` : 'backup schedules live in the database provider\'s settings, not the repository' };
    } },
  { n: 'R12', title: 'Load testing',
    ask: 'Has the busiest path (sign-up, checkout, the AI call) been run at a few times the expected launch traffic, against staging, with the provider\'s rate limits in mind?',
    check(x) {
      if (!x.server) return { status: 'n/a', note: 'no server here' };
      const tool = x.paths.find((p) => /(?:^|\/)(?:k6|load|loadtest|load-tests?|perf|stress)\/[^/]+\.(?:[cm]?[jt]s|ya?ml|py|lua)$|(?:^|\/)locustfile\.py$|(?:^|\/)artillery[^/]*\.ya?ml$/i.test(p))
        || (/"(?:k6|artillery|autocannon|loadtest)"|\blocust\b/.exec(x.deps) || [])[0];
      return tool ? { status: 'found', evidence: tool.replace(/"/g, '') } : { status: 'by hand', note: 'no k6, Artillery, Locust or autocannon scripts' };
    } },
  { n: 'R13', title: 'Threat model',
    ask: 'Is it written down who would attack this, what they want and how they get in? Cover the front end, backend, DNS, deploy pipeline and people, not only the contracts or the API, and name anything that takes the whole thing down on its own: one key, one server, one provider, one person. A page in your wiki counts.',
    check(x) {
      if (!x.server && !x.contracts.length) return { status: 'n/a', note: 'no server or contracts here' };
      const docs = writtenDown(x, /threat[-_ ]?model/i, /^#{1,6}\s.*\bthreat[- ]model/im);
      return docs.length ? { status: 'found', evidence: where(docs) } : { status: 'missing', note: 'no file or heading names a threat model' };
    } },
  { n: 'R14', title: 'Written invariants',
    ask: 'Are the rules that must always hold written down (balances sum to the supply, an order is paid once, nobody reads another tenant\'s rows), along with which calls change state and who may make them? Each one should have a test that fails when it breaks.',
    check(x) {
      if (!x.server && !x.contracts.length) return { status: 'n/a', note: 'no server or contracts here' };
      const tests = x.paths.filter((p) => /\.(?:sol|py)$/i.test(p) && !/(?:^|\/)lib\//.test(p)).slice(0, 3000).filter((p) => INVARIANT_TEST.test(x.read(p)));
      const specs = x.paths.filter((p) => INVARIANT_FILE.test(p) && !/(?:^|\/)(?:lib|\.[^/]+)\//.test(p) && !tests.includes(p));
      const docs = writtenDown(x, /\binvariants?\b/i, /^#{1,6}\s.*\binvariants?\b/im);
      if (tests.length || specs.length || docs.length) return { status: 'found', evidence: where([...tests, ...specs, ...docs]), note: tests.length || specs.length ? undefined : 'written down, with no invariant test seen' };
      return x.contracts.length ? { status: 'missing', note: 'contracts with no invariant tests (Foundry invariant_*, Echidna, Certora) and no file or heading that lists them' }
        : { status: 'by hand', note: 'none written down in the files' };
    } },
  { n: 'R15', title: 'Fuzz and property tests',
    ask: 'Do random inputs hit the code that moves money or parses what strangers send, on every pull request and not once before the audit? Foundry fuzzes any test that takes arguments; fast-check and Hypothesis do it for JavaScript and Python.',
    check(x) {
      if (!x.server && !x.contracts.length && !x.code.length) return { status: 'n/a', note: 'no code here' };
      const files = x.paths.filter((p) => FUZZ_FILE.test(p) && !/(?:^|\/)lib\//.test(p));
      const tests = x.paths.filter((p) => (TEST_SOL.test(p) || /(?:^|\/)tests?\/.*\.sol$/i.test(p) || /_test\.go$/.test(p)) && !/(?:^|\/)lib\//.test(p)).slice(0, 3000)
        .filter((p) => (/\.go$/.test(p) ? /\bfunc\s+Fuzz\w*\(\s*\w+\s+\*testing\.F\s*\)/ : FUZZ_SOL).test(x.read(p)));
      const dep = x.manifests.find((m) => FUZZ_DEP.test(m.text));
      if (files.length || tests.length || dep) return { status: 'found', evidence: where([...files, ...tests, ...(dep ? [`${FUZZ_DEP.exec(dep.text)[0].replace(/["'\s=]/g, '')} in ${dep.path}`] : [])]),
        note: x.ci.some((f) => ON_PR.test(f.text)) ? undefined : 'no CI file here names pull requests, so check that these run on each one' };
      return x.contracts.length ? { status: 'missing', note: 'contracts with no fuzz tests (Foundry tests with arguments, Echidna, Medusa)' }
        : { status: 'by hand', note: 'no fast-check, Hypothesis, proptest, Go fuzz targets or the like' };
    } },
  { n: 'R16', title: 'Automated review on pull requests',
    ask: 'Does something besides the author read every change, before and after any outside audit? An audit covers one commit. A review bot installed as a GitHub App leaves no file, so look at a recent pull request; and give a bot that reads strangers\' pull requests no secrets and no write access.',
    check(x) {
      const pr = x.ci.filter((f) => ON_PR.test(f.text));
      const ai = [...x.paths.filter((p) => AI_REVIEW_FILE.test(p)), ...pr.filter((f) => AI_REVIEW_CI.test(f.text)).map((f) => f.path)];
      const fixed = pr.filter((f) => STATIC_CI.test(f.text)).map((f) => `${f.path} (static analysis)`);
      if (ai.length || fixed.length) return { status: 'found', evidence: where([...ai, ...fixed]), note: ai.length ? undefined : 'static analysis only: no AI reviewer in the files' };
      return { status: 'by hand', note: 'no AI reviewer or static analysis runs on pull requests in the files' };
    } },
  { n: 'R17', title: 'Incident response plan',
    ask: 'If a key leaks or money starts moving at 3 a.m., who gets called, who can shut it off, and what do you tell users? Write it down, keep a copy that doesn\'t depend on the systems that are down, and rehearse it once.',
    check(x) {
      if (!x.server && !x.contracts.length) return { status: 'n/a', note: 'no server or contracts here' };
      const docs = writtenDown(x, /incident|on-?call/i, /^#{1,6}\s.*\bincident[- ](?:response|plan|handling|management)\b/im);
      const pause = x.contracts.filter((p) => PAUSE.test(x.read(p)));
      const note = pause.length ? `a pause switch in ${where(pause)}: the plan should say who can use it and how fast` : undefined;
      return docs.length ? { status: 'found', evidence: where(docs), note } : { status: 'by hand', note: ['none in the files, which is right if yours is kept private', note].filter(Boolean).join('; ') };
    } },
  { n: 'R18', title: 'Key list and rotation',
    ask: 'Is there a list of every key and secret, who holds it, what it can do and when it was last changed? Rotate on a schedule and whenever someone leaves, and try it once before you need it. Keep the list out of the repository.',
    check(x) {
      const names = secretNames(x);
      if (!names.length && !x.server && !x.contracts.length) return { status: 'n/a', note: 'no secrets named here' };
      return { status: 'by hand', note: names.length ? `start the list with the ${names.length} the files name: ${where(names, 8)}` : 'no secret names seen in the code, CI or .env examples' };
    } },
  { n: 'R19', title: 'Admin access and work laptops',
    ask: 'Who has admin rights today on GitHub, the cloud, the domain registrar, the database, npm and the contracts, and do they all still need them? Remove old ones each quarter, and put anything that moves value behind a multisig. Are the laptops that can deploy or sign encrypted, patched and behind hardware-key logins, with signing keys kept off them?',
    check(x) {
      if (!x.server && !x.contracts.length && !x.ci.length) return { status: 'n/a', note: 'nothing deployed from here' };
      const powers = x.contracts.filter((p) => PRIVILEGED.test(x.read(p)));
      return { status: 'by hand', note: powers.length ? `an owner or role has special powers in ${where(powers)}: check on chain who holds each one` : 'accounts and devices never show in a repository' };
    } },
  { n: 'R20', title: 'A wait before new package releases install',
    ask: 'Do installs skip releases younger than a few days, and do dependency install scripts stay off unless allowed? Most hijacked packages are pulled within days. Set it in the repository so every laptop and CI run gets it: min-release-age in .npmrc counts days, pnpm\'s minimumReleaseAge minutes, Bun\'s seconds.',
    check(x) {
      if (!x.manifests.some((m) => /package\.json$/.test(m.path))) return { status: 'n/a', note: 'no package.json' };
      const ages = releaseAges(x), short = ages.filter((a) => a.minutes < 1440);
      const off = x.paths.filter((p) => /(?:^|\/)\.npmrc$/.test(p) && /^\s*ignore-scripts\s*=\s*true/m.test(x.read(p)));
      const scripts = off.length ? `install scripts are off in ${where(off)}` : '';
      const say = (a) => `${a.key} ${a.value} in ${a.path}`;
      if (ages.length > short.length) return { status: 'found', evidence: where(ages.filter((a) => a.minutes >= 1440).map(say)), note: scripts || undefined };
      if (short.length) return { status: 'missing', note: `${where(short.map(say))} is under a day: check the unit` };
      return { status: 'by hand', note: ['none set here. pnpm 11 and recent Yarn 4 wait a day by default; npm does not', scripts].filter(Boolean).join('; ') };
    } },
  { n: 'R21', title: 'GitHub Actions pinned to a commit',
    ask: 'Is every action from someone else pinned to a full commit SHA, with Dependabot or Renovate moving the pins? A tag can be pointed at new code by whoever takes over that account, and it runs with your workflow\'s secrets.',
    check(x) {
      const files = x.paths.filter((p) => /^\.github\/(?:workflows\/[^/]+|actions\/(?:.+\/)?action)\.ya?ml$/.test(p));
      const used = [...new Set(files.flatMap((p) => [...x.read(p).matchAll(/^\s*(?:-\s*)?uses\s*:\s*['"]?([\w.-]+\/[^\s'"#@]+@[^\s'"#]+)/gm)].map((m) => m[1])))];
      if (!used.length) return { status: 'n/a', note: 'no GitHub Actions from other repositories' };
      const loose = used.filter((u) => !/@[0-9a-f]{40}$/i.test(u));
      // GitHub's own actions/* are the least likely to be taken over, so the others are named first
      loose.sort((a, b) => /^(?:actions|github)\//.test(a) - /^(?:actions|github)\//.test(b));
      return loose.length ? { status: 'missing', note: `${loose.length} of ${used.length} run from a tag or branch: ${where(loose, 4)}` } : { status: 'found', evidence: `all ${used.length} pinned to a commit` };
    } },
  { n: 'R22', title: 'Secret scanning before a commit lands',
    ask: 'Does something stop a key before it is pushed, and has the whole git history been scanned once (gitleaks git, or TruffleHog)? tellsweep reads the files as they are today, not old commits. GitHub\'s push protection is a repository setting, so look there too. A key that was ever pushed needs rotating.',
    check(x) {
      const hits = [...x.paths.filter((p) => SECRET_SCAN_FILE.test(p) || (HOOK_FILE.test(p) && SECRET_SCAN.test(x.read(p)))), ...x.ci.filter((f) => SECRET_SCAN.test(f.text)).map((f) => f.path)];
      return hits.length ? { status: 'found', evidence: where(hits) } : { status: 'by hand', note: 'no gitleaks, TruffleHog, GitGuardian or detect-secrets in hooks or CI' };
    } },
  { n: 'R23', title: 'A cap on AI spending',
    ask: 'What stops a loop, or a stranger with a script, from running up the bill? Set a hard limit in the provider\'s billing page, a limit per user in the app, a cap on output tokens per call, and an alert well below the limit.',
    check(x) {
      const calls = x.code.filter((f) => !SCRIPT.test(f.path) && (AI_CALL.test(f.text) || (/\bmessages\.(?:create|stream)\(/.test(f.text) && /anthropic/i.test(f.text))));
      if (!calls.length) return { status: 'n/a', note: 'no calls to a paid model seen' };
      const open = calls.filter((f) => !AI_LIMIT.test(f.text));
      return { status: 'by hand', note: `model calls in ${where(calls.map((f) => f.path))}${open.length ? `; ${open.length === calls.length ? 'none of these files' : `${calls.length - open.length} of ${calls.length} files`} set${open.length === calls.length ? 's' : ''} a token limit` : ''}` };
    } },
];

const ident = '["`]?([A-Za-z_][\\w$]*)["`]?';
const tableName = `(?:["\`]?[A-Za-z_]\\w*["\`]?\\.)?${ident}`;

/* SQL foreign keys (inline REFERENCES or FOREIGN KEY (...)) whose column leads no index, unique constraint or
   primary key on its table, across all the SQL files together: the index is often in a later migration */
export function unindexedSql(files) {
  const fks = [], indexed = new Set();
  for (const f of files) {
    const text = f.text.replace(/--[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const m of text.matchAll(new RegExp(`create\\s+(?:unique\\s+)?index\\s+(?:concurrently\\s+)?(?:if\\s+not\\s+exists\\s+)?(?:${ident}\\s+)?on\\s+(?:only\\s+)?${tableName}(?:\\s+using\\s+\\w+)?\\s*\\(\\s*${ident}`, 'gi'))) indexed.add(`${m[2]}.${m[3]}`.toLowerCase());
    for (const t of text.matchAll(new RegExp(`create\\s+table\\s+(?:if\\s+not\\s+exists\\s+)?${tableName}\\s*\\(([\\s\\S]*?)\\)\\s*;`, 'gi'))) {
      const table = t[1], body = t[2];
      for (const line of body.split(/,(?![^(]*\))/)) {
        const col = new RegExp(`^\\s*${ident}\\s+[^,]*?\\breferences\\b`, 'i').exec(line);
        if (col && !/^\s*(?:constraint|foreign|primary|unique|check)\b/i.test(line)) {
          if (/\b(?:primary\s+key|unique)\b/i.test(line)) indexed.add(`${table}.${col[1]}`.toLowerCase()); else fks.push(`${table}.${col[1]}`);
        }
        const fk = /foreign\s+key\s*\(\s*["`]?(\w+)["`]?/i.exec(line);
        if (fk) fks.push(`${table}.${fk[1]}`);
        const key = /(?:primary\s+key|unique)\s*\(\s*["`]?(\w+)["`]?/i.exec(line);
        if (key) indexed.add(`${table}.${key[1]}`.toLowerCase());
      }
    }
    for (const a of text.matchAll(new RegExp(`alter\\s+table\\s+(?:only\\s+)?(?:if\\s+exists\\s+)?${tableName}([^;]*);`, 'gi'))) {
      for (const m of a[2].matchAll(new RegExp(`add\\s+(?:column\\s+)?(?:if\\s+not\\s+exists\\s+)?${ident}\\s+[^,;]*?\\breferences\\b`, 'gi'))) if (!/^constraint$/i.test(m[1])) fks.push(`${a[1]}.${m[1]}`);
      for (const m of a[2].matchAll(/foreign\s+key\s*\(\s*["`]?(\w+)["`]?/gi)) fks.push(`${a[1]}.${m[1]}`);
      for (const m of a[2].matchAll(/(?:primary\s+key|unique)\s*\(\s*["`]?(\w+)["`]?/gi)) indexed.add(`${a[1]}.${m[1]}`.toLowerCase());
    }
  }
  return [...new Set(fks)].filter((k) => !indexed.has(k.toLowerCase()));
}

/* Prisma relation fields (@relation(fields: [userId])) on a model with no @@index, @@unique or @@id that starts
   with that field and no @unique or @id on it. MySQL with relationMode = "prisma" and Postgres both need one */
export function unindexedPrisma(files) {
  const out = [];
  for (const f of files) {
    if (/provider\s*=\s*"(?:mongodb|sqlite)"/.test(f.text)) continue;
    for (const m of f.text.matchAll(/^model\s+(\w+)\s*\{([\s\S]*?)^\}/gm)) {
      const [, model, body] = m;
      const lead = new Set([...body.matchAll(/@@(?:index|unique|id)\(\s*(?:fields:\s*)?\[\s*(\w+)/g)].map((x) => x[1]));
      for (const line of body.split('\n')) if (/@(?:unique|id)\b/.test(line)) lead.add(line.trim().split(/\s+/)[0]);
      for (const r of body.matchAll(/@relation\([^)]*fields:\s*\[\s*(\w+)/g)) if (!lead.has(r[1])) out.push(`${model}.${r[1]}`);
    }
  }
  return out;
}

export const READINESS_TITLE = 'Readiness checklist (tellsweep audit --readiness; docs/audit.md)';
export const READINESS_FOOTER = ['"found" means the files show it, not that it works: a test suite can be empty and an alert can go to nobody.', '"missing" means none of the files this sheet knows was there; set up in a dashboard, it would not show.'];

/* the readiness items for one scanned target, for the JSON report: { kind, items: [{ id, title, status, check, seen,
   note }] }; kind is what the project looks like, or null */
export function readinessItems({ project, files }) {
  const x = facts(project, files);
  return { kind: kindOf(x) || null, items: READINESS.map((item) => {
    const r = item.check(x);
    return { id: item.n, title: item.title, status: r.status, check: item.ask, seen: r.evidence || null, note: r.note || null };
  }) };
}

/* the readiness sheet for the scanned targets: [{ prefix, dir, files }] */
export function readinessSheet(targets) {
  const lines = ['', READINESS_TITLE];
  const per = targets.map((t) => ({ prefix: t.prefix, x: facts(t.project, t.files) }));
  const counts = { found: 0, missing: 0, 'n/a': 0, 'by hand': 0 };
  const rows = READINESS.map((item) => {
    const results = per.map(({ prefix, x }) => ({ prefix, ...item.check(x) }));
    // several targets: the item is found if any target has it, missing if any app target lacks it
    const status = results.some((r) => r.status === 'missing') ? 'missing' : results.some((r) => r.status === 'found') ? 'found' : results.some((r) => r.status === 'by hand') ? 'by hand' : 'n/a';
    counts[status]++;
    return { item, status, results };
  });
  for (const { prefix, x } of per) { const kind = kindOf(x); if (kind) lines.push(`  ${per.length > 1 && prefix && prefix !== '.' ? `${prefix} looks` : 'Looks'} like ${kind}.`); }
  lines.push(`  ${counts.found} found, ${counts.missing} missing, ${counts['by hand']} by hand, ${counts['n/a']} not applicable`);
  for (const { item, status, results } of rows) {
    lines.push('', `${item.n.padStart(3)}. ${item.title}  [${status}]`);
    const tag = (r) => (per.length > 1 && r.prefix && r.prefix !== '.' ? `${r.prefix}: ` : '');
    for (const r of results) {
      if (r.evidence) lines.push(`    seen: ${tag(r)}${r.evidence}`);
      if (r.note && r.status !== 'n/a') lines.push(`    note: ${tag(r)}${r.note}`);
      else if (r.status === 'n/a' && per.length === 1) lines.push(`    note: ${r.note}`);
    }
    if (status !== 'n/a') lines.push(`    check: ${item.ask}`);
  }
  lines.push('', ...READINESS_FOOTER);
  return lines;
}
