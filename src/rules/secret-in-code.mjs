// A live-looking credential pasted into a file: a model happily writes the key you gave it straight into the code.
// The formats are the ones the vendors publish for their keys. Matches are masked in the report, so the finding
// does not leak the secret a second time. This reads the files as they are now; for git history use Gitleaks or
// TruffleHog. Chat transcripts (Aider's histories, SpecStory's Markdown, Jupyter's .chat files) are read too: a key
// pasted into a chat lands in its log, a point chatleak (jay-tank, MIT) makes.
const FORMATS = [
  ['Anthropic API key', /\bsk-ant-(?:api|admin)\d{2}-[A-Za-z0-9_-]{80,}/g],
  ['OpenAI API key', /\bsk-(?:proj|svcacct|admin)-[A-Za-z0-9_-]{40,}|\bsk-[A-Za-z0-9]{20}T3BlbkFJ[A-Za-z0-9]{20}\b/g],
  ['AWS access key ID', /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g],
  ['GitHub token', /\bgh[pousr]_[A-Za-z0-9]{36}\b|\bgithub_pat_[A-Za-z0-9_]{82}\b/g],
  ['Stripe live key', /\b[rs]k_live_[A-Za-z0-9]{24,}\b/g],
  ['Slack token', /\bxox[abposr]-\d+-[A-Za-z0-9-]{10,}/g],
  ['Hugging Face token', /\bhf_[A-Za-z0-9]{34}\b/g],
  ['private key', /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY(?: BLOCK)?-----/g],
];
// documentation examples and obvious stand-ins: AWS's own example key, runs of one character, the word "example"
const FAKE = /EXAMPLE|example|(?:your|YOUR)[_-]|(.)\1{7,}|0123456789|abcdefgh/;

const mask = (s) => (s.startsWith('-----') ? s : `${s.slice(0, 8)}... (${s.length} characters)`);

export default {
  id: 'secret-in-code',
  severity: 'P0',
  category: 'secrets',
  since: '0.1.0',
  what: 'A credential that looks live (an Anthropic, OpenAI, AWS, GitHub, Stripe, Slack or Hugging Face key, or a private key) written into a file.',
  fix: 'Revoke the key now, then load it from an environment variable or a secret store. Deleting the line does not help once it is pushed.',
  files: /\.(?:[cm]?[jt]sx?|py|rb|go|rs|java|kts?|php|cs|swift|sh|bash|zsh|ps1|ipynb|json|ya?ml|toml|ini|cfg|conf|env|properties|xml|html?|md|mdx|txt|tf|tfvars)$|(?:^|\/)\.env(?:\.[\w.-]+)?$|\.chat$|(?:^|\/)\.aider\.(?:input|llm)\.history$/i,
  dotfiles: true,
  check(file) {
    const out = [];
    for (const [kind, re] of FORMATS) for (const m of file.text.matchAll(re)) {
      if (FAKE.test(m[0])) continue;
      out.push({ at: m.index, snippet: `${kind}: ${mask(m[0])}` });
    }
    return out;
  },
};
