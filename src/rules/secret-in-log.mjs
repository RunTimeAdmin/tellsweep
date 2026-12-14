// A password, token or API key written to the logs: console.log(password), logger.info(f"token={access_token}"),
// print(req.headers.authorization), console.log(process.env.OPENAI_API_KEY). Logs get shipped to log services,
// pasted into issues and kept for months. Only names that are plainly secrets count; a length, a "was it set" check
// (!!token, typeof key) or a masked slice passes, and "token" on its own is left alone, since AI apps stream text
// tokens and log them all the time.
import { NOT_APP, codeOf, calls, stringsBlanked, literalsMasked } from '../security.mjs';

const SECRET = /(?<![\w$])(?:[\w$]+\.)*(?:password|passwd|plain_?password|new_?password|old_?password|confirm_?password|client_?secret|clientSecret|api_?key|apiKey|secret_?key|secretKey|private_?key|privateKey|access_?token|accessToken|refresh_?token|refreshToken|auth_?token|authToken|id_?token|idToken|bearer_?token|bearerToken|session_?token|sessionToken|jwt_?secret|jwtSecret|jwt|authorization|card_?number|cardNumber|cvv|cvc|ssn)(?![\w$])(?!\s*(?::(?!:)|\[\s*:|\.\s*(?:length|slice|substring|substr|startsWith|endsWith|includes)\b|\?\.\s*(?:length|slice|substring)|\s*[!=]==?|\s*\?(?!\.)))/i;
const ENV_SECRET = /process\.env\.\w*(?:KEY|SECRET|TOKEN|PASSWORD|PASS)\b(?!\s*(?:\.\s*(?:length|slice|substring)|\?\.\s*(?:length|slice)|\s*[!=]==?|\s*\?(?!\.)))|os\.environ(?:\.get)?[[(]\s*['"]\w*(?:KEY|SECRET|TOKEN|PASSWORD)['"]\s*[\])](?!\s*(?:is\b|==|!=|\[))|os\.getenv\(\s*['"]\w*(?:KEY|SECRET|TOKEN|PASSWORD)['"]\s*\)(?!\s*(?:is\b|==|!=|\[))/;
const MASKED = /!!\s*$|typeof\s+$|Boolean\(\s*$|bool\(\s*$|len\(\s*$|mask\w*\(\s*$|redact\w*\(\s*$|\bis\s+not\s+None|hash\w*\(\s*$|!\s*$/i;

export default {
  id: 'secret-in-log',
  severity: 'P2',
  category: 'security',
  since: '0.16.0',
  what: 'A password, token, API key or Authorization header passed to console.log, print or a logger, so it lands in log files and log services.',
  fix: 'Log that it was there, not what it is: console.log("token set:", Boolean(token)), or the last four characters. Add a redact list to your logger (pino redact, structlog processors).',
  files: /\.(?:[cm]?[jt]sx?|py)$/i,
  check(file) {
    if (NOT_APP.test(file.path)) return [];
    const text = codeOf(file.path, file.text), out = [];
    // a script a person runs by hand (scripts/, a seed file) prints to their terminal: a key it just made or fetched
    // is printed so they can copy it, which is the point. A logger there still counts
    const SCRIPT = /(?:^|\/)(?:scripts?|seeds?|bin)\/|(?:^|\/)seeds?(?:_data|-data)?\.\w+$/i.test(file.path);
    const LOG = SCRIPT ? (/\.py$/i.test(file.path) ? '(?:logging\\.\\w+|logger\\.\\w+|log\\.\\w+|app\\.logger\\.\\w+)' : '(?:logger\\.\\w+|log\\.(?:info|debug|warn|error)|fastify\\.log\\.\\w+|req\\.log\\.\\w+)')
      : /\.py$/i.test(file.path) ? '(?:print|logging\\.\\w+|logger\\.\\w+|log\\.\\w+|app\\.logger\\.\\w+)' : '(?:console\\.(?:log|info|debug|warn|error|trace)|logger\\.\\w+|log\\.(?:info|debug|warn|error)|fastify\\.log\\.\\w+|req\\.log\\.\\w+)';
    for (const c of calls(text, LOG)) {
      const args = stringsBlanked(c.args);
      const m = SECRET.exec(args) || ENV_SECRET.exec(args);
      if (!m || MASKED.test(args.slice(Math.max(0, m.index - 12), m.index))) continue;
      out.push({ at: c.at, snippet: literalsMasked(c.text).replace(/\s+/g, ' ').slice(0, 80) });
    }
    return out;
  },
};
