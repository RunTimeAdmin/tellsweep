// A live-looking credential pasted into a file: a model happily writes the key you gave it straight into the code.
// The formats are the ones the vendors publish for their keys. Matches are masked in the report, so the finding
// does not leak the secret a second time. This reads the files as they are now; for git history use Gitleaks or
// TruffleHog. Chat transcripts (Aider's histories, SpecStory's Markdown, Jupyter's .chat files) are read too: a key
// pasted into a chat lands in its log, a point chatleak (jay-tank, MIT) makes.
import { CODE, inDocComment } from '../text.mjs';

// Each entry: what it is, the vendor's published shape, and the prefix the vendor puts in front (left out when a fake
// key is judged). Most of the shapes past Supabase come from Gitleaks' rule set (gitleaks/gitleaks config/gitleaks.toml,
// MIT, 2026-10): only its rules with a fixed vendor prefix, never the ones that need a keyword nearby. Two are
// tellsweep's own, for what AI-built bots carry: Telegram bot tokens and Discord webhook URLs.
const FORMATS = [
  ['Anthropic API key', /\bsk-ant-(?:api|admin)\d{2}-[A-Za-z0-9_-]{80,}/g, /^sk-ant-(?:api|admin)\d{2}-/],
  ['OpenAI API key', /\bsk-(?:proj|svcacct|admin)-[A-Za-z0-9_-]{40,}|\bsk-[A-Za-z0-9]{20}T3BlbkFJ[A-Za-z0-9]{20}\b/g, /^sk-(?:(?:proj|svcacct|admin)-)?/],
  // Gitleaks narrows the 16 characters to base32 (A-Z, 2-7) because keys made today have no 0, 1, 8 or 9. Older keys
  // do, and are still live (Monica's storage docs quote one), so tellsweep keeps 0-9 and lets handTyped catch fakes
  ['AWS access key ID', /\b(?:AKIA|ASIA|ABIA|ACCA)[A-Z0-9]{16}\b/g, /^(?:AKIA|ASIA|ABIA|ACCA)/],
  ['Amazon Bedrock API key', /\bABSK[A-Za-z0-9+/]{109,269}={0,2}/g, /^ABSK/],
  ['GitHub token', /\bgh[pousr]_[A-Za-z0-9]{36}\b|\bgithub_pat_[A-Za-z0-9_]{82}\b/g, /^(?:gh[pousr]_|github_pat_)/],
  ['GitLab token', /\bgl(?:pat|dt|rt|ptt|cbt|agent|oas|soat)-[A-Za-z0-9_-]{20,}/g, /^gl[a-z]+-/],
  ['Stripe live key', /\b[rs]k_live_[A-Za-z0-9]{24,}\b/g, /^[rs]k_live_/],
  ['Slack token', /\bxox[abposr]-\d+-[A-Za-z0-9-]{10,}/g, /^xox[abposr]-/],
  ['Slack webhook URL', /\bhooks\.slack\.com\/(?:services|workflows|triggers)\/[A-Za-z0-9+/]{43,56}/g, /^hooks\.slack\.com\/[a-z]+\//],
  ['Microsoft Teams webhook URL', /\bhttps:\/\/[a-z0-9]+\.webhook\.office\.com\/webhookb2\/[a-z0-9-]{36}@[a-z0-9-]{36}\/IncomingWebhook\/[a-z0-9]{32}\/[a-z0-9-]{36}/g, /^https:\/\/[a-z0-9]+\.webhook\.office\.com\/webhookb2\//],
  ['Discord webhook URL', /\bdiscord(?:app)?\.com\/api\/webhooks\/\d{17,20}\/[A-Za-z0-9_-]{60,68}/g, /^discord(?:app)?\.com\/api\/webhooks\/\d+\//],
  ['Telegram bot token', /\b\d{8,10}:AA[A-Za-z0-9_-]{33}(?![A-Za-z0-9_-])/g, /^\d+:AA/],
  ['Hugging Face token', /\b(?:hf_|api_org_)[A-Za-z]{34}\b/g, /^(?:hf_|api_org_)/],
  ['Supabase secret key', /\bsb_secret_[A-Za-z0-9_-]{20,}/g, /^sb_secret_/],
  ['Supabase service_role key', /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/g, null],
  // Google puts AIza in front of every API key, and most are public by design: a Firebase web config or a Maps key
  // in the page. One named for Gemini or Cloud Vision on its own line bills the owner's account (GOOGLE_AI below)
  ['Google AI API key', /\bAIza[A-Za-z0-9_-]{35}(?![A-Za-z0-9_-])/g, /^AIza/],
  ['Perplexity API key', /\bpplx-[A-Za-z0-9]{48}\b/g, /^pplx-/],
  ['SendGrid API key', /\bSG\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}\b/g, /^SG\./],
  ['Brevo API key', /\bxkeysib-[a-f0-9]{64}-[A-Za-z0-9]{16}\b/g, /^xkeysib-/],
  ['Shopify token', /\bshp(?:at|ca|pa|ss)_[a-fA-F0-9]{32}\b/g, /^shp[a-z]{2}_/],
  ['npm token', /\bnpm_[A-Za-z0-9]{36}\b/g, /^npm_/],
  ['PyPI upload token', /\bpypi-AgEIcHlwaS5vcmc[A-Za-z0-9_-]{50,}/g, /^pypi-AgEIcHlwaS5vcmc/],
  ['DigitalOcean token', /\bdo[opr]_v1_[a-f0-9]{64}\b/g, /^do[opr]_v1_/],
  ['Doppler token', /\bdp\.pt\.[A-Za-z0-9]{43}\b/g, /^dp\.pt\./],
  ['Linear API key', /\blin_api_[A-Za-z0-9]{40}\b/g, /^lin_api_/],
  ['Notion token', /\bntn_\d{11}[A-Za-z0-9]{35}\b/g, /^ntn_\d{11}/],
  ['PlanetScale token', /\bpscale_(?:tkn|oauth|pw)_[A-Za-z0-9_=.-]{32,64}/g, /^pscale_[a-z]+_/],
  ['Postman API key', /\bPMAK-[a-fA-F0-9]{24}-[a-fA-F0-9]{34}\b/g, /^PMAK-/],
  ['Databricks token', /\bdapi[a-f0-9]{32}(?:-\d)?\b/g, /^dapi/],
  ['Sentry token', /\bsntryu_[a-f0-9]{64}\b|\bsntrys_eyJpYXQiO[A-Za-z0-9+/=_]{60,}/g, /^sntry[us]_/],
  ['Grafana token', /\bglsa_[A-Za-z0-9]{32}_[A-Fa-f0-9]{8}\b|\bglc_[A-Za-z0-9+/]{32,400}={0,3}/g, /^gl(?:sa|c)_/],
  ['Heroku API key', /\bHRKU-AA[A-Za-z0-9_-]{58}\b/g, /^HRKU-AA/],
  ['Fly.io token', /\bfo1_[A-Za-z0-9_-]{43}\b|\bfm(?:1[ar]|2)_[A-Za-z0-9+/]{100,}={0,3}/g, /^f[om][12][ar]?_/],
  ['HashiCorp Vault token', /\bhv[sb]\.[A-Za-z0-9_-]{90,300}/g, /^hv[sb]\./],
  ['Terraform Cloud token', /\b[A-Za-z0-9]{14}\.atlasv1\.[A-Za-z0-9_=-]{60,70}/g, null],
  ['age secret key', /\bAGE-SECRET-KEY-1[QPZRY9X8GF2TVDW0S3JN54KHCE6MUA7L]{58}\b/g, /^AGE-SECRET-KEY-1/],
  ['1Password service account token', /\bops_eyJ[A-Za-z0-9+/]{250,}={0,3}/g, /^ops_/],
  ['Pulumi token', /\bpul-[a-f0-9]{40}\b/g, /^pul-/],
  ['Square token', /\bsq0(?:atp|csp)-[A-Za-z0-9_-]{22,60}/g, /^sq0[a-z]{3}-/],
  ['Facebook page token', /\bEAA[MC][A-Za-z0-9]{100,}/g, /^EAA[MC]/],
  ['Airtable token', /\bpat[A-Za-z0-9]{14}\.[a-f0-9]{64}\b/g, /^pat[A-Za-z0-9]{14}\./],
  ['private key', /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY(?: BLOCK)?-----/g, null],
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
// Shannon entropy in bits a character. Gitleaks skips a match below a floor set per rule; a random body of 16 or more
// characters sits well above 3.
const entropy = (s) => {
  const n = {};
  for (const c of s) n[c] = (n[c] || 0) + 1;
  return Object.values(n).reduce((h, k) => h - (k / s.length) * Math.log2(k / s.length), 0);
};
const handTyped = (key, prefix) => {
  const body = prefix ? key.replace(prefix, '') : key;
  if (body.length >= 16 && entropy(body) < (body.length >= 32 ? 3 : 2.5)) return true;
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

const GOOGLE_AI = /gemini|genai|generative|vision|palm|google_?ai/i; // on the key's line, or in the file's name
const lineAt = (text, at) => text.slice(text.lastIndexOf('\n', at) + 1, (text.indexOf('\n', at) + 1 || text.length + 1) - 1);

const mask = (s) => (s.startsWith('-----') ? s : `${s.slice(0, 8)}... (${s.length} characters)`);

/* text with every key in the formats above masked, for any rule's snippet: src/engine.mjs runs each finding's
   snippet through it, so a rule that quotes a line (secret-in-log, jwt-no-expiry) can't print a key in full */
export const maskSecrets = (text) => FORMATS.reduce((t, [kind, re]) => (kind === 'private key' ? t : t.replace(re, mask)), text);

export default {
  id: 'secret-in-code',
  severity: 'P0',
  category: 'secrets',
  since: '0.1.0',
  what: 'A credential that looks live written into a file: a vendor key in its published shape (Anthropic, OpenAI, AWS, GitHub, GitLab, Stripe, Slack, Hugging Face, Supabase, a Gemini key, SendGrid, Shopify, npm and two dozen more), a Slack, Discord or Teams webhook URL, a Telegram bot token, or a private key.',
  fix: 'Revoke the key now, then load it from an environment variable or a secret store. Deleting the line does not help once it is pushed.',
  files: /\.(?:[cm]?[jt]sx?|py|rb|go|rs|java|kts?|php|cs|swift|sh|bash|zsh|ps1|ipynb|json|ya?ml|toml|ini|cfg|conf|env|properties|xml|html?|md|mdx|txt|tf|tfvars)$|(?:^|\/)\.env(?:\.[\w.-]+)?$|\.chat$|(?:^|\/)\.aider\.(?:input|llm)\.history$|(?:^|\/)\.(?:pypirc|npmrc|netrc)$/i,
  dotfiles: true,
  check(file) {
    const out = [];
    for (const [kind, re, prefix] of FORMATS) for (const m of file.text.matchAll(re)) {
      if (FAKE.test(m[0]) || (kind !== 'private key' && kind !== 'Supabase service_role key' && handTyped(m[0], prefix))) continue;
      if (kind === 'Supabase service_role key' && !serviceRole(m[0])) continue;
      // a PyPI token is a base64 macaroon around the token's UUID; a guide's sample has abcdef-1234-5678 in there
      if (kind === 'PyPI upload token' && handTyped(Buffer.from(m[0].slice(5).replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('latin1').replace(/[^\x20-\x7e]/g, ''))) continue;
      if (kind === 'Google AI API key' && ((!GOOGLE_AI.test(lineAt(file.text, m.index)) && !GOOGLE_AI.test(file.path.split('/').pop())) || /firebase/i.test(lineAt(file.text, m.index)))) continue;
      if (kind === 'private key' && (sampleKey(file, m.index) || !KEY_BODY.test(file.text.slice(m.index + m[0].length, m.index + m[0].length + 200)))) continue;
      out.push({ at: m.index, snippet: `${kind}: ${mask(m[0])}` });
    }
    return out;
  },
};
