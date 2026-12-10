// tellsweep-ok-file nginx-alias-traversal: the rule names the settings it looks for
// An nginx location with no trailing slash that maps to an alias with one: location /static { alias /srv/static/; }.
// A request for /static../app/.env becomes /srv/static/../app/.env, one folder up, so files beside the static folder
// (source, .env, .git) can be read. The fix is one character. Source: the framework defaults list of
// cloudflare/security-audit-skill (MIT, commit 0af7d42); the same check is gixy's alias_traversal.

export default {
  id: 'nginx-alias-traversal',
  severity: 'P2',
  category: 'security',
  since: '0.17.0',
  what: 'An nginx location without a trailing slash mapped to an alias with one (location /static { alias /srv/static/; }), so /static../ reads the folder above.',
  fix: 'End both with a slash, location /static/ { alias /srv/static/; }, or neither. A location that ends the path with a regex or = match is safe as it is.',
  files: /(?:^|\/)(?:nginx[\w.-]*\.conf|[\w.-]+\.nginx|(?:conf\.d|sites-(?:enabled|available)|nginx)\/[^/]+)$/i,
  check(file) {
    if (/(?:^|\/)node_modules\//.test(file.path)) return [];
    const text = file.text.replace(/#[^\n]*/g, (c) => ' '.repeat(c.length)), out = [];
    // a prefix location (no modifier, or ^~) with its first block, when that block holds an alias
    for (const m of text.matchAll(/\blocation\s+(?:\^~\s+)?(\/[^\s{;]*)\s*\{([^{}]*)\}/g)) {
      const [, path, body] = m;
      if (path.endsWith('/')) continue;
      const a = /\balias\s+("?)([^\s;"]+)\1\s*;/.exec(body);
      if (a && a[2].endsWith('/')) out.push({ at: m.index, snippet: `location ${path} { alias ${a[2]}; }` });
    }
    return out;
  },
};
