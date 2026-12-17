// A live-looking credential pasted into a file: a model happily writes the key you gave it straight into the code.
// The formats are the ones the vendors publish for their keys. Matches are masked in the report, so the finding
// does not leak the secret a second time. This reads the files as they are now; for git history use Gitleaks or
// TruffleHog. Chat transcripts (Aider's histories, SpecStory's Markdown, Jupyter's .chat files) are read too: a key
// pasted into a chat lands in its log, a point chatleak (jay-tank, MIT) makes.
import { CODE, inDocComment } from '../text.mjs';

const FORMATS = [
  ['Anthropic API key', /\bsk-ant-(?:api|admin)\d{2}-[A-Za-z0-9_-]{80,}/g],
  ['OpenAI API key', /\bsk-(?:proj|svcacct|admin)-[A-Za-z0-9_-]{40,}|\bsk-[A-Za-z0-9]{20}T3BlbkFJ[A-Za-z0-9]{20}\b/g],
  ['AWS access key ID', /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g],
  ['GitHub token', /\bgh[pousr]_[A-Za-z0-9]{36}\b|\bgithub_pat_[A-Za-z0-9_]{82}\b/g],
  ['Stripe live key', /\b[rs]k_live_[A-Za-z0-9]{24,}\b/g],
  ['Slack token', /\bxox[abposr]-\d+-[A-Za-z0-9-]{10,}/g],
  ['Hugging Face token', /\bhf_[A-Za-z0-9]{34}\b/g],
  ['Supabase secret key', /\bsb_secret_[A-Za-z0-9_-]{20,}/g],
  ['Supabase service_role key', /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/g],
  ['private key', /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY(?: BLOCK)?-----/g],
];
// documentation examples and obvious stand-ins: AWS's own example key, runs of one character, the word "example",
// a test's sb_secret_fixture_not_a_real_key
const FAKE = /EXAMPLE|example|(?:your|YOUR)[_-]|(.)\1{7,}|0123456789|abcdefgh|not_?a_?real|[_-](?:fake|dummy|fixture|test)[_-]/i;
// A key typed by hand for a test walks the keyboard: AKIA1234567890ABCDEF, sk-proj-Ab12_Cd34-Ef56Gh78..., or blocks of
// one character (sk-admin-AAAA_BBBB-CCCC_DDDD). A real key is random, and these runs are rare in one: of 100,000
// random keys of each shape, none of the AWS, GitHub or Hugging Face keys were skipped, and 3 of the 120-character
// OpenAI ones were. gstack's redaction tests had 13 of
// these, each reported as a P0 (garrytan/gstack test/redact-engine.test.ts, 2026-12).
const ascending = (s, n) => {
  let run = 1;
  for (let i = 1; i < s.length; i++) {
    run = s.charCodeAt(i) === s.charCodeAt(i - 1) + 1 ? run + 1 : 1;
    if (run >= n) return true;
  }
  return false;
};
const handTyped = (key) => {
  const body = key.replace(/^(?:AKIA|ASIA|sk-(?:proj|svcacct|admin|ant-(?:api|admin)\d{2})-|gh[pousr]_|github_pat_|[rs]k_live_|xox[abposr]-|hf_|sb_secret_)/, '');
  const lower = body.toLowerCase();
  return ascending(lower, 6) || ascending(lower.replace(/[^a-z]/g, ''), 8) || ascending(body.replace(/\D/g, ''), 7)
    || /(?:([A-Za-z0-9])\1{3}[_-]){2}/.test(body);
};

// A private key in a test fixture, in Markdown, or in a doc comment is almost always a sample made for the purpose
// (OkHttp's tests and KDoc carry a dozen). API keys get no such pass: a vendor key is live wherever it sits.
const SAMPLE_KEY_PATH = /(?:^|\/)(?:tests?|__tests__|spec|testdata|fixtures?|testing)\/|[._-](?:test|spec)\.[a-z]+$|Test\.(?:java|kt|swift|cs)$|\.(?:md|mdx|markdown|rst)$/;
const sampleKey = (file, at) => (SAMPLE_KEY_PATH.test(file.path) && !/(?:^|\/)\.specstory\//.test(file.path)) || (CODE.test(file.path) && inDocComment(file.text, at));

// a real key has its base64 body right after the header; code that writes the header ("-----BEGIN...-----\n") has none
const KEY_BODY = /^(?:\\[nr]|\s|["'`+,|])*(?:[A-Za-z0-9+/=]{16,}|Proc-Type:)/;

// a JWT is only a secret when it says so: Supabase's service_role key bypasses row-level security. The anon key, and
// the demo keys that the Supabase CLI prints for local work, are public.
const serviceRole = (jwt) => {
  try {
    const claims = JSON.parse(Buffer.from(jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));
    return claims.role === 'service_role' && claims.iss !== 'supabase-demo';
  } catch { return false; }
};

const mask = (s) => (s.startsWith('-----') ? s : `${s.slice(0, 8)}... (${s.length} characters)`);

/* text with every key in the formats above masked, for any rule's snippet: src/engine.mjs runs each finding's
   snippet through it, so a rule that quotes a line (secret-in-log, jwt-no-expiry) can't print a key in full */
export const maskSecrets = (text) => FORMATS.reduce((t, [kind, re]) => (kind === 'private key' ? t : t.replace(re, mask)), text);

export default {
  id: 'secret-in-code',
  severity: 'P0',
  category: 'secrets',
  since: '0.1.0',
  what: 'A credential that looks live (an Anthropic, OpenAI, AWS, GitHub, Stripe, Slack, Hugging Face or Supabase secret key, or a private key) written into a file.',
  fix: 'Revoke the key now, then load it from an environment variable or a secret store. Deleting the line does not help once it is pushed.',
  files: /\.(?:[cm]?[jt]sx?|py|rb|go|rs|java|kts?|php|cs|swift|sh|bash|zsh|ps1|ipynb|json|ya?ml|toml|ini|cfg|conf|env|properties|xml|html?|md|mdx|txt|tf|tfvars)$|(?:^|\/)\.env(?:\.[\w.-]+)?$|\.chat$|(?:^|\/)\.aider\.(?:input|llm)\.history$/i,
  dotfiles: true,
  check(file) {
    const out = [];
    for (const [kind, re] of FORMATS) for (const m of file.text.matchAll(re)) {
      if (FAKE.test(m[0]) || (kind !== 'private key' && kind !== 'Supabase service_role key' && handTyped(m[0]))) continue;
      if (kind === 'Supabase service_role key' && !serviceRole(m[0])) continue;
      if (kind === 'private key' && (sampleKey(file, m.index) || !KEY_BODY.test(file.text.slice(m.index + m[0].length, m.index + m[0].length + 200)))) continue;
      out.push({ at: m.index, snippet: `${kind}: ${mask(m[0])}` });
    }
    return out;
  },
};
