// A web framework's debug mode left on in code that runs the app: Flask's app.run(debug=True), which serves an
// interactive debugger that runs any Python it is given, and DEBUG = True in a Django settings file that is not a
// development one, which shows settings and tracebacks to every visitor. Settings files named for development,
// local or test runs, and debug flags read from the environment, pass.
import { NOT_APP, codeOf, calls } from '../security.mjs';

const DEV_SETTINGS = /(?:^|\/)settings[/_.-]?(?:dev|development|local|test|testing|ci)[\w]*\.py$|(?:^|\/)(?:dev|local|test)_?settings\.py$/i;

export default {
  id: 'debug-mode-on',
  severity: 'P2',
  category: 'security',
  since: '0.16.0',
  what: 'Debug mode hard-coded on: Flask\'s app.run(debug=True), whose debugger runs any code sent to it, DEBUG = True in Django settings that are not just for development, or Rails\' consider_all_requests_local = true in production.',
  fix: 'Read it from the environment (debug=os.environ.get("FLASK_DEBUG") == "1", DEBUG = os.environ.get("DJANGO_DEBUG") == "1") so production runs with it off, and serve with gunicorn or uvicorn rather than the dev server. In Rails, production.rb should say consider_all_requests_local = false.',
  files: /\.py$|(?:^|\/)config\/environments\/production\.rb$/i,
  check(file) {
    if (NOT_APP.test(file.path)) return [];
    // Rails showing its full error pages in production (cloudflare/security-audit-skill, MIT, 0af7d42)
    if (/\.rb$/i.test(file.path)) return [...file.text.matchAll(/^[ \t]*config\.consider_all_requests_local\s*=\s*true\b/gm)].map((m) => ({ at: m.index + m[0].length - m[0].trimStart().length, snippet: m[0].trim() }));
    const text = codeOf(file.path, file.text), out = [];
    for (const c of calls(text, '[\\w.]*\\.run')) if (/\bdebug\s*=\s*True\b/.test(c.args) && /\bFlask\b|flask/.test(text)) out.push({ at: c.at, snippet: (c.head + c.args).slice(0, 80) });
    if (/(?:^|\/)settings(?:\/[\w]+)?\.py$/i.test(file.path) && !DEV_SETTINGS.test(file.path) && /\bINSTALLED_APPS\b|\bALLOWED_HOSTS\b|\bMIDDLEWARE\b|DJANGO_SETTINGS|\bfrom\s+\.\w*\s+import\s+\*/.test(text)) {
      for (const m of text.matchAll(/^DEBUG\s*=\s*True\b/gm)) out.push({ at: m.index, snippet: m[0] });
    }
    return out;
  },
};
