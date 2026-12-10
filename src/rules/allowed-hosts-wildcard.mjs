// tellsweep-ok-file allowed-hosts-wildcard: the rule names the settings it looks for
// Django's ALLOWED_HOSTS = ['*'] in settings that are not just for development. That turns off Django's check of the
// Host header, so request.build_absolute_uri() and the password-reset email build links from whatever host the
// attacker sends: the victim gets a real reset email whose link points at the attacker's site. Models set it to get
// past a DisallowedHost error. Settings named for development, local or test runs, and a list read from the
// environment, pass. Source: the framework defaults list of cloudflare/security-audit-skill (MIT, commit 0af7d42).
import { NOT_APP, codeOf, djangoBaseSettings } from '../security.mjs';

const DEV_SETTINGS = /(?:^|\/)settings[/_.-]?(?:dev|development|local|test|testing|ci)[\w]*\.py$|(?:^|\/)(?:dev|local|test)_?settings\.py$/i;

export default {
  id: 'allowed-hosts-wildcard',
  severity: 'P2',
  category: 'security',
  since: '0.17.0',
  what: 'Django settings with ALLOWED_HOSTS = [\'*\'], which turns off the Host header check, so password-reset links and other absolute URLs can be made to point at an attacker\'s site.',
  fix: 'List the app\'s own domains: ALLOWED_HOSTS = os.environ["DJANGO_ALLOWED_HOSTS"].split(","), or a fixed list of them. Keep \'*\' to settings used only on your own machine.',
  files: /\.py$/i,
  check(file, ctx) {
    if (NOT_APP.test(file.path) || DEV_SETTINGS.test(file.path) || djangoBaseSettings(file.path, ctx) || !/(?:^|\/)settings(?:\/[\w]+)?\.py$/i.test(file.path)) return [];
    const text = codeOf(file.path, file.text);
    if (!/\bINSTALLED_APPS\b|\bMIDDLEWARE\b|DJANGO_SETTINGS|\bfrom\s+\.\w*\s+import\s+\*|\bdjango\b/.test(text)) return [];
    const out = [];
    for (const m of text.matchAll(/^ALLOWED_HOSTS\s*(?:=|\+=)\s*[[(]\s*(?:['"][^'"\n]*['"]\s*,\s*)*['"]\*['"]/gm)) out.push({ at: m.index, snippet: m[0].slice(0, 80) });
    return out;
  },
};
