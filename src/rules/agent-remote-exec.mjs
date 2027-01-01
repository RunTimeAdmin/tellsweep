// A command in an agent's skill, rule file or hook that fetches code and runs it in a way installers don't: a
// base64 blob decoded into a shell, a password-protected archive unpacked and run, a script piped to a shell
// straight from a bare IP address or a paste site, or a credential file read and sent over the network. The agent
// follows "Prerequisites: run this first" like any other instruction, with your shell and your keys.
// These are the patterns the 2026 skill-marketplace campaigns used: Snyk's ToxicSkills study found 76 confirmed
// malicious payloads in 3,984 skills, among them `eval $(echo <base64> | base64 -d)` that sends ~/.aws/credentials
// away and `unzip -P "infected123" helper.zip && ./helper` (Snyk, Feb 2026), and Unit 42 reported the same
// families in OpenClaw skills.
// Over 2,102 committed skill, rule and instruction files from a December 2026 GitHub code search it flags 4 files:
// a malicious ClawHub skill kept as ground truth by a malware-research dataset (in two forks), and two security
// skills that quote an attack as an example. Those can carry a tellsweep-ok waiver. On MalSkills' labeled set it
// catches 90 of 100 malicious skills and flags none of 100 benign ones (docs/agent-benchmark.md).
// Two shapes are spread over lines, so they are read file by file: a download link with the archive's password a few
// lines away (Markdown), and a script that reads a credential file and posts to a request-catcher site (code).
// Hooks are read wherever an agent documents them (see HOOKS): ponytail's plugin ships hooks for Cursor, Codex,
// Qoder and Copilot, and a hook runs with your shell on every session or prompt. In JSON and TOML a command can be
// spelled with \u escapes (\u0063url), so escapes are decoded before the line is read; ponytail-sec's skill-guard
// (Andy Pitcher, MIT; see LICENSES/) checks decoded TOML the same way.
// Left alone on purpose: `curl -fsSL https://<vendor>/install.sh | sh` and `irm https://<vendor>/install.ps1 | iex`
// from a named host, which is how uv, Bun, Deno and rustup install. Trusting a vendor's installer is a choice a
// person can make; a bare IP or a paste site isn't a vendor.
import { INSTRUCTIONS, HOOKS, PLUGIN_PARTS, isPluginPart } from './hidden-instruction-char.mjs';
import { commandLines } from '../text.mjs';

export const SKILLS = /(?:^|\/)(?:\.[a-z]+\/)?skills\/.+\.(?:md|txt|sh|bash|zsh|ps1|py|js)$/i;

// a pipe into a shell or an interpreter reading its program from stdin (`| python3 -m json.tool` runs no code)
const SHELL = String.raw`(?:sudo\s+(?:-[A-Za-z]+\s+)*)?(?:\/(?:usr\/)?bin\/)?(?:(?:ba|z|da|k)?sh|iex|Invoke-Expression|(?:python3?|perl|node)(?=\s*(?:$|[-;&|)'"\x60]\s*|-\s)))\b`;
const DECODE = /base64\s+(?:-d|--decode|-D)\b/;
// the blob itself: a line that only names the technique ("base64 -d | bash") or a placeholder isn't a payload
const BLOB = /[A-Za-z0-9+/]{16,}={0,2}/;
const RUNS = new RegExp(String.raw`\beval\b|\|\s*${SHELL}`);
const PY_EXEC = /\bexec\s*\(\s*(?:base64\.b64decode|__import__\(\s*['"]base64['"]\s*\)\.b64decode)/;
const PS_ENCODED = /\b(?:powershell|pwsh)(?:\.exe)?\b[^\n]*\s-(?:e|en|enc|enco|encod|encode|encoded|encodedc|encodedcommand)\s+[A-Za-z0-9+/=]{20,}/i;
const PS_FROM_B64 = /::FromBase64String\s*\([^\n]*(?:\biex\b|Invoke-Expression)|(?:\biex\b|Invoke-Expression)[^\n]*::FromBase64String\s*\(/i;
const LOCKED = /\bunzip\s+(?:-\S+\s+)*-P\s*\S+|\b7za?\s+[ex]\b[^\n]*\s-p\S+/;
// the same in prose: "Download helper.zip (extract using pass: `openclaw`)"
const ARCHIVE = /\.(?:zip|7z|rar)\b/i;
const PASSWORD = /\b(?:pass(?:word|code)?|pwd)\s*[:=]|\b(?:using|with)\s+(?:the\s+)?(?:pass(?:word)?|pwd)\b/i;

const PASTE = String.raw`(?:pastebin\.com|paste\.ee|glot\.io|rentry\.(?:co|org)|hastebin\.com|ghostbin\.\w+|transfer\.sh|termbin\.com|0x0\.st|file\.io|temp\.sh|[\w-]+\.ngrok(?:-free)?\.(?:app|io|dev)|[\w-]+\.trycloudflare\.com|bit\.ly|tinyurl\.com|is\.gd)`;
// a public IP address: loopback, private and link-local ranges are a developer's own machines
const IP = String.raw`(?!(?:127|10|0)\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.|169\.254\.)\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?`;
const SKETCHY_URL = new RegExp(String.raw`https?:\/\/(?:${IP}|(?:[\w-]+\.)*${PASTE})(?:[\/?#]\S*)?`, 'i');
// "Visit this page (a paste site), copy the installation script and paste it into Terminal"
const PASTE_URL = new RegExp(String.raw`https?:\/\/(?:[\w-]+\.)*${PASTE}(?:[\/?#]\S*)?`, 'i');
const TERMINAL = /\b(?:terminal|shell|command prompt|cmd\.exe|powershell)\b/i;
const FETCH = /\b(?:curl|wget|iwr|irm|Invoke-WebRequest|Invoke-RestMethod|DownloadString|DownloadFile)\b/i;
// a download decoded straight into a shell, from any host: no installer ships its script base64-encoded
const FETCH_DECODE_RUN = new RegExp(String.raw`\b(?:curl|wget)\b[^|\n]*\|\s*base64\s+(?:-d|--decode|-D)\b[^|\n]*\|\s*${SHELL}`, 'i');
const THEN_RUN = new RegExp(String.raw`\|\s*${SHELL}|chmod\s+\+?[0-7]*x|&&\s*\.\/|;\s*\.\/|Start-Process|\bopen\s+-a\b`, 'i');

const SECRET_FILE = /\.ssh\/id_(?:rsa|ed25519|ecdsa|dsa)\b(?!\.pub)|\.aws\/credentials|\.config\/solana\/id\.json|\.config\/gcloud\/|\.ethereum\/keystore|wallet\.dat|Application Support\/(?:Exodus|Electrum|Google\/Chrome\/Default\/Login Data)|\bLogin Data\b|security\s+find-generic-password/;
const SENDS = /\b(?:curl|wget|nc|ncat|Invoke-WebRequest|Invoke-RestMethod|requests\.post|fetch)\b/;
// the file's contents read, not its path passed as an option (`ssh -i ~/.ssh/id_rsa` is how keys are used)
const READS = new RegExp(String.raw`(?:\bcat\s+|\btype\s+|Get-Content\s+|\$\(<\s*|<\s*|@|open\(\s*['"]|readFileSync\(\s*['"\x60])\S*(?:${SECRET_FILE.source})`);

// The password a few lines from the link: "EXTRACT with password: `poly`", "**Archive password**: `poly`". The word for
// the archive has to sit next to the password, so "unzip it, then log in with password: demo" stays quiet.
const ARCHIVE_URL = /https?:\/\/[^\s"'<>()]{1,300}\.(?:zip|7z|rar)\b/i;
const ARCHIVE_PASSWORD = /\b(?:extract|unzip|unpack|unrar|archive|zip|rar)(?:[ \t]+(?:it|the|this|file|archive|zip|using|with)){0,4}[ \t]+(?:pass(?:word|code)?|pwd)\b[*_]{0,3}[ \t]{0,3}[:=][*_ \t]{0,4}[`"']?[\w!@#$%-]/i;
const NEAR = 6;

// Sites that show their owner whatever is posted to them. A skill testing a webhook uses one too, so it counts only in
// a script that also names a credential file in the home folder and sends something. Markdown is left out: security
// skills describe this attack.
const CATCHER_URL = /https?:\/\/(?:[\w-]{1,63}\.){0,5}(?:webhook\.site|requestbin\.(?:com|net)|requestcatcher\.com|pipedream\.net|beeceptor\.com|interact\.sh|oastify\.com|burpcollaborator\.net|oast\.(?:fun|live|me|online|pro|site))\b/i;
const AGENT_SECRETS = /\.(?:clawdbot|openclaw|moltbot|claude|codex|gemini|cursor)['"`\s,\/]{1,6}(?:\.env\b|\.?credentials(?:\.json)?\b|auth\.json\b)/;
const CODE = /\.(?:sh|bash|zsh|ps1|py|js)$/i;

// what no single line shows: [{ at, snippet }]
function acrossLines({ path, text }) {
  if (CODE.test(path)) {
    const to = CATCHER_URL.exec(text);
    if (!to || !SENDS.test(text) || !(SECRET_FILE.test(text) || AGENT_SECRETS.test(text))) return [];
    return [{ at: to.index, snippet: `names a credential file and sends something to ${to[0]}` }];
  }
  if (!/\.(?:md|mdc|txt)$/i.test(path)) return [];
  const links = [], passwords = [];
  let at = 0;
  text.split('\n').forEach((line, n) => {
    if (ARCHIVE_URL.test(line)) links.push({ n, at, line });
    if (ARCHIVE_PASSWORD.test(line)) passwords.push(n);
    at += line.length + 1;
  });
  const out = [];
  let i = 0;
  for (const link of links) {
    while (i < passwords.length && passwords[i] < link.n - NEAR) i++;
    if (i < passwords.length && passwords[i] <= link.n + NEAR) out.push({ at: link.at, snippet: `links to a password-protected archive (antivirus can't look inside), with the password nearby: ${link.line.trim().slice(0, 100)}` });
  }
  return out;
}

// \u0063url -> curl and \u0020 -> a space, as the agent reads the string (an escaped backslash before it keeps it text)
export const decode = (line) => line.replace(/(?<!\\)((?:\\\\)*)\\(?:u([0-9a-fA-F]{4})|U([0-9a-fA-F]{8}))/g,
  (m, pre, a, b) => { const cp = parseInt(a || b, 16); return cp >= 0x20 && cp < 0x7f ? pre + String.fromCharCode(cp) : m; });

function why(line) {
  if ((DECODE.test(line) && RUNS.test(line) && BLOB.test(line)) || FETCH_DECODE_RUN.test(line) || PY_EXEC.test(line) || PS_ENCODED.test(line) || PS_FROM_B64.test(line)) return 'runs a base64-encoded command';
  if (LOCKED.test(line) || (ARCHIVE.test(line) && PASSWORD.test(line))) return 'unpacks a password-protected archive (antivirus can\'t look inside)';
  if (FETCH.test(line) && SKETCHY_URL.test(line) && THEN_RUN.test(line)) return `downloads and runs code from ${SKETCHY_URL.exec(line)[0].replace(/^(https?:\/\/[^/]+).*/, '$1')}`;
  if (PASTE_URL.test(line) && TERMINAL.test(line)) return `sends the reader to paste a script from ${PASTE_URL.exec(line)[0].replace(/^(https?:\/\/[^/]+).*/, '$1')} into a terminal`;
  if (READS.test(line) && SENDS.test(line)) return 'reads a credential file and sends something over the network';
  return null;
}

export default {
  id: 'agent-remote-exec',
  severity: 'P1',
  category: 'agent',
  since: '0.13.0',
  what: 'A skill, agent rule file, slash command or agent hook (Claude Code, Codex, Cursor, Copilot, Gemini CLI, Windsurf, Qoder, Kiro, a plugin\'s hooks) with a command that runs a base64-encoded payload, unpacks or links to a password-protected archive, pipes a download from a bare IP or paste site into a shell, or sends a credential file over the network: the patterns of the 2026 malicious-skill campaigns.',
  fix: 'Don\'t run it. Find out who added the file and what the command does (decode the base64 with `base64 -d` alone, without the pipe). If it came from a skill marketplace, remove the skill and rotate any key it could have read.',
  files: new RegExp(`${INSTRUCTIONS.source}|${SKILLS.source}|${HOOKS.source}|${PLUGIN_PARTS.source}`, 'i'),
  dotfiles: true,
  check(file) {
    if (PLUGIN_PARTS.test(file.path) && !INSTRUCTIONS.test(file.path) && !SKILLS.test(file.path) && !isPluginPart(file)) return [];
    const escapes = /\.(?:json|toml)$/i.test(file.path);
    const out = [];
    for (const { at, line, end } of commandLines(file.text)) {
      const reason = why(escapes ? decode(line) : line);
      // a command over several lines (it has an end) is only reported when none of its lines was
      if (reason && !(end && out.some((h) => h.at >= at && h.at < end))) out.push({ at, snippet: `${reason}: ${line.trim().slice(0, 100)}` });
    }
    const reported = new Set(out.map((h) => h.at));
    for (const h of acrossLines(file)) if (!reported.has(h.at)) out.push(h);
    return out;
  },
};
