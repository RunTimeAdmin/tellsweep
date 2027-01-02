// The credentials an MCP server config carries, for mcp-inline-secret, and the same values hidden from the snippets of
// the other mcp-* rules, which quote a command line. The places read are the ones RunTimeAdmin/mcpshield-action (MIT)
// reads, and test/mcp-parity.test.mjs runs its cases; the near misses come from real committed configs.
// Placeholders are left alone: ${VAR} and $VAR references, <your-key>, YOUR_KEY_HERE, an all-caps name, a value that
// repeats its own key's name, and anything with no digit in it. So are keys that are public by design, and the
// password of a database on the reader's own machine (postgres:postgres@localhost).
import { launch } from './mcp.mjs';

const NAMED = /api[_-]?key|token|secret|password|passwd|credential|private[_-]?key|access[_-]?key|authorization/i;
// an argument or a URL parameter named for a key: --api-key, --githubToken, --key, ?exaApiKey=. Not --max-tokens
const KEY_NAME = /(?:^|[_-])(?:token|secret|password|passwd|pwd|pass|credentials?|auth|authorization|key|apikey)$|(?:api|access|secret|private|auth|client)key$|(?:token|secret|password)$/;
const HEADER_NAME = /auth|key|token|secret|cookie|passw|credential/i;
const PUBLIC_NAME = /(?:^|[_-])(?:anon|publishable|site|pub(?:lic)?)[_-]?(?:api[_-]?)?(?:key|token)$|^(?:sort|primary|foreign|partition|project)[_-]?key$/;
const PUBLIC_VALUE = /^(?:pk_(?:test|live)_|pk\.|sb_publishable_|phc_)/;
const STAND_IN = /\$\{|^\$\(|^\$[A-Za-z_]\w*$|^%\w+%$|^\{[\w:.-]+\}$|\{\{|<|\[REDACTED|your[-_ ]|YOUR|REPLACE|CHANGE_?ME|EXAMPLE|example|PLACEHOLDER|XXX|xxx|\.\.\.|\*\*\*|fake|dummy|sample|(.)\1{7,}/;
// not a secret: files, references to a secret store, and wallet or contract addresses, which are public
const PATHLIKE = /^(?:[~/\\.]|[A-Za-z]:[\\/]|\w+:\/\/|arn:|(?:env|file|vault|keychain):|process\.env\.|projects\/[^/]+\/secrets\/|ENC\[|0x[0-9a-f]{40}$)|\.(?:pem|key|crt|cer|p12|pfx|jks|json|txt|ya?ml|env|conf|ini|toml)$/i;
// vendors' own prefixes, for a key that is an argument by itself, with no name next to it
const VENDOR = /^(?:sk-[A-Za-z0-9_-]{20,}|gsk_[A-Za-z0-9]{40,}|xai-[A-Za-z0-9]{40,}|phx_[A-Za-z0-9]{30,}|gh[pousr]_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{22,}|xox[abprs]-[A-Za-z0-9-]{10,}|(?:AKIA|ASIA)[A-Z0-9]{16}|AIza[A-Za-z0-9_-]{35}|figd_[A-Za-z0-9_-]{30,}|sbp_[a-f0-9]{40})$/;
const DATABASE = /^(?:postgres(?:ql)?|mysql|mariadb|mssql|sqlserver|mongodb|rediss?|amqps?|clickhouse|neo4j|bolt)(?:\+[a-z0-9]+)*$/i;
const LOOPBACK = /^(?:localhost|127\.\d+\.\d+\.\d+|0\.0\.0\.0|\[::1\]|host\.docker\.internal)?(?::\d+)?$/i;
const DEFAULT_PASSWORD = /^(?:\w{1,12}[-_])?(?:password|passwd|pass|pwd|changeme|change[-_]?(?:me|this).*|secret|postgres|root|admin|test|dev|guest|mysql|redis|\*+|x+)\d{0,3}$/i;

const snake = (name) => name.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();
const bare = (v) => v.trim().replace(/^(?:Bearer|Basic|Token|ApiKey)\s+/i, '');
function live(name, value) {
  if (typeof value !== 'string') return false;
  const v = bare(value);
  return v.length >= 16 && !/\s/.test(v) && /\d/.test(v) && /[A-Za-z]/.test(v) && !STAND_IN.test(v) && !/^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+$/.test(v)
    && !PUBLIC_VALUE.test(v) && !PUBLIC_NAME.test(snake(name)) && !(name && v.toUpperCase().includes(name.toUpperCase()));
}

// a part of an address that reads as a generated key: 20 or more mixed letters and digits, or a UUID or long hex
const random = (s) => (/^[\w-]{20,}$/.test(s) && /\d/.test(s) && /[a-z]/.test(s) && /[A-Z]/.test(s)) || (/^[0-9a-f-]{32,}$/i.test(s) && s.replace(/\D/g, '').length >= 8);
const KEY_FOLDER = /^(?:k|keys?|api[_-]?key|tokens?|secrets?)$/i;
// an id that isn't a secret: /projects/<id>, /commit/<sha>, Vercel's /team_.../prj_...
const ID_FOLDER = /^(?:projects?|orgs?|organi[sz]ations?|tenants?|workspaces?|teams?|accounts?|commits?|tree|blob|raw|archive)$/i;
const ID = /^(?:team|prj|proj|org|user|usr|acct)_/;

/* the credentials in one URL; endpoint is true when the URL is the MCP server's own address, where a random path
   segment is the key itself, as in the links hosted servers hand out */
function urlSecrets(url, endpoint) {
  const m = /^([A-Za-z][A-Za-z0-9+.-]*):\/\/([^/?#\s]*)([^?#\s]*)(?:\?([^#\s]*))?/.exec(url);
  if (!m) return [];
  const [, scheme, authority, path, query = ''] = m, out = [];
  const at = authority.lastIndexOf('@'), host = authority.slice(at + 1), user = authority.slice(0, Math.max(at, 0)), colon = user.indexOf(':');
  const web = /^(?:(?:git\+)?https?|wss?)$/i.test(scheme);
  if (colon >= 0 && (web || DATABASE.test(scheme))) {
    const password = user.slice(colon + 1);
    // $up3rS3cret is a password that starts with a dollar sign; $DB_PASSWORD is a reference
    const reference = /\$\{|\$\(|\{\{|^\$[A-Z_][A-Z0-9_]*$|^%\w+%$|^<.*>$|^\[/.test(password);
    if (password && !reference && !LOOPBACK.test(host) && !DEFAULT_PASSWORD.test(password) && password !== user.slice(0, colon) && !STAND_IN.test(password.replace(/^\$/, ''))) {
      out.push({ label: web ? 'password in the URL' : 'database password', value: password });
    }
  }
  if (!web) return out;
  for (const pair of query.split('&')) {
    const eq = pair.indexOf('='), name = pair.slice(0, eq), value = pair.slice(eq + 1);
    if (eq > 0 && KEY_NAME.test(snake(name)) && live(name, value)) out.push({ label: `${name} in the URL`, value });
  }
  const parts = path.split('/');
  parts.forEach((part, i) => {
    const before = parts[i - 1] ?? '';
    if (STAND_IN.test(part) || !(KEY_FOLDER.test(before) ? live('', part) : endpoint && !LOOPBACK.test(host) && !ID_FOLDER.test(before) && !ID.test(part) && random(part))) return;
    out.push({ label: 'key in the URL', value: part });
  });
  return out;
}

// a command line kept in one string ("command": "npx x --api-key ...", bash -c "...") as words, quotes taken off
const words = (line) => (line.match(/"[^"]*"|'[^']*'|[^\s"']+/g) ?? []).map((w) => (/^["']/.test(w) ? w.slice(1, -1) : w));

function argSecrets(args, remote) {
  const out = [];
  const header = (text) => {
    const colon = text.indexOf(':'), name = text.slice(0, colon).trim(), value = bare(text.slice(colon + 1));
    if (colon > 0 && HEADER_NAME.test(name) && live(name, value)) out.push({ label: `${name} header`, value });
  };
  for (let i = 0; i < args.length; i++) {
    const a = args[i], flag = /^--?([A-Za-z][\w-]*)(?:=([\s\S]*))?$/.exec(a);
    if (flag && /^(?:header|H)$/.test(flag[1])) { header(flag[2] ?? args[++i] ?? ''); continue; }
    if (/\s/.test(a.trim())) { const inner = words(a); if (inner.length > 1) { out.push(...argSecrets(inner, remote)); continue; } }
    if (flag && flag[2] === undefined) {
      const v = args[i + 1] ?? '';
      if (KEY_NAME.test(snake(flag[1])) && !PATHLIKE.test(v) && !v.startsWith('-') && live(flag[1], v)) { out.push({ label: `--${flag[1]}`, value: bare(v) }); i++; }
      continue;
    }
    // --token=..., -e API_KEY=..., --env=API_KEY=...
    const pair = /^(?:--?[A-Za-z][\w-]*=)?(?:--?)?([A-Za-z_][\w-]*)=([\s\S]*)$/.exec(a);
    const value = pair ? pair[2] : a;
    if (pair && (KEY_NAME.test(snake(pair[1])) || NAMED.test(pair[1])) && !PATHLIKE.test(value) && live(pair[1], value)) out.push({ label: pair[1], value: bare(value) });
    else if (VENDOR.test(value) && live('', value)) out.push({ label: 'key in the arguments', value });
    else out.push(...urlSecrets(value, remote));
  }
  return out;
}

/* [{ label, value }] for each credential written into the server's config, each value once */
export function serverSecrets(server) {
  const out = [];
  for (const [bag, isEnv] of [[server.env, true], [server.headers, false]]) {
    if (!bag || typeof bag !== 'object') continue;
    for (const [name, value] of Object.entries(bag)) {
      if (typeof value !== 'string') continue;
      if ((NAMED.test(name) || (!isEnv && HEADER_NAME.test(name))) && !PATHLIKE.test(value) && live(name, value)) out.push({ label: `${name} =`, value: bare(value) });
      else if (isEnv) {
        // headers kept as JSON, as in Notion's OPENAPI_MCP_HEADERS
        const inner = /\bBearer\s+([\w.~+/=-]+)/.exec(value);
        if (inner && live(name, inner[1])) out.push({ label: name, value: inner[1] });
        else out.push(...urlSecrets(value.trim(), false));
      }
    }
  }
  for (const key of ['url', 'serverUrl', 'httpUrl']) if (typeof server[key] === 'string') out.push(...urlSecrets(server[key].trim(), true));
  const { cmd, args } = launch(server);
  const line = [...words(cmd), ...args];
  // mcp-remote and its like take the server's address as an argument
  out.push(...argSecrets(line, line.some((a) => /(?:^|\/)(?:mcp-remote|supergateway|mcp-proxy)(?:@|$)/.test(a))));
  const seen = new Set();
  return out.filter(({ value }) => !seen.has(value) && seen.add(value));
}

/* a value as the report shows it: the first four characters of a long one, only the length of a short one */
export const maskValue = (v) => (v.length >= 16 ? `${v.slice(0, 4)}... (${v.length} characters)` : `(${v.length} characters)`);

/* text from the server's command line with its credentials hidden. It also hides what sits in a credential's place
   without reading as live, such as a short or default password: a report has no use for either */
export function hideSecrets(server, text) {
  let t = text;
  for (const { value } of serverSecrets(server)) t = t.split(value).join('***');
  return t.replace(/(:\/\/[^\s:@/]*:)(?!\$\{)[^\s@/]+@/g, '$1***@')
    .replace(/((?:key|token|secret|passw(?:or)?d|authorization)(?:=|:\s?)["']?(?:(?:Bearer|Basic)\s)?)(?![$%<{*-])[^\s"'&;]+/gi, '$1***')
    .replace(/(\s--?[\w-]*(?:key|token|secret|passw(?:or)?d)\s["']?)(?![$%<{*-])[^\s"'&;]+/gi, '$1***');
}
