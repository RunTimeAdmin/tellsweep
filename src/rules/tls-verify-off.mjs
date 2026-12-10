// tellsweep-ok-file tls-verify-off: the rule names the settings it looks for
// Certificate checks turned off for outgoing HTTPS: rejectUnauthorized: false, NODE_TLS_REJECT_UNAUTHORIZED=0,
// Python's verify=False on requests or httpx, Go's InsecureSkipVerify: true. The connection is still encrypted but
// to whoever answers, so anyone on the path can read and change it, API keys included. Models add these to get past
// a certificate error. A value read from the environment or a setting passes.
import { NOT_APP, codeOf } from '../security.mjs';

export default {
  id: 'tls-verify-off',
  severity: 'P2',
  category: 'security',
  since: '0.16.0',
  what: 'TLS certificate checks turned off (rejectUnauthorized: false, NODE_TLS_REJECT_UNAUTHORIZED=0, verify=False, InsecureSkipVerify: true, cloudflared\'s noTLSVerify: true), so anyone between the app and the server can read and change the traffic.',
  fix: 'Remove it and fix the real problem: give the client the right CA bundle (ca: fs.readFileSync(...), verify="/path/ca.pem") or a valid certificate on the server.',
  files: /\.(?:[cm]?[jt]sx?|py|go)$|(?:^|\/)\.env(?:\.[\w.-]+)?$|(?:^|\/)(?:docker-compose[\w.-]*\.ya?ml|Dockerfile|package\.json)$|(?:^|\/)(?:cloudflared[\w.-]*|config)\.ya?ml$|(?:^|\/)cloudflared\/[^/]+\.ya?ml$/i,
  dotfiles: true,
  check(file) {
    if (NOT_APP.test(file.path) || /(?:^|\/)node_modules\//.test(file.path)) return [];
    // a Cloudflare Tunnel that accepts any certificate from the origin (cloudflare/security-audit-skill, MIT, 0af7d42)
    if (/\.ya?ml$/i.test(file.path) && !/(?:^|\/)docker-compose/i.test(file.path)) {
      if (!/^\s*(?:ingress|tunnel|originRequest)\s*:/m.test(file.text)) return [];
      return [...file.text.matchAll(/^[ \t]*noTLSVerify\s*:\s*true\b/gm)].map((m) => ({ at: m.index + m[0].length - m[0].trimStart().length, snippet: m[0].trim() }));
    }
    const code = /\.(?:[cm]?[jt]sx?|py|go)$/i.test(file.path), text = code ? codeOf(file.path, file.text) : file.text, out = [];
    const RE = /\brejectUnauthorized\s*:\s*false\b|\bNODE_TLS_REJECT_UNAUTHORIZED\s*[:=]\s*['"]?0\b|\bInsecureSkipVerify\s*:\s*true\b|\b(?:requests|httpx|session|client|s)\.(?:get|post|put|patch|delete|request|head)\([^)\n]*\bverify\s*=\s*False\b|\bhttpx\.(?:Async)?Client\([^)\n]*\bverify\s*=\s*False\b|\.verify\s*=\s*False\b|ssl\._create_unverified_context\b|\b(?:verify_mode|cert_reqs)\s*=\s*ssl\.CERT_NONE\b/g;
    for (const m of text.matchAll(RE)) out.push({ at: m.index, snippet: m[0].slice(0, 80) });
    return out;
  },
};
