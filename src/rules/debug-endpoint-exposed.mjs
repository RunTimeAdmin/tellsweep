// tellsweep-ok-file debug-endpoint-exposed: the rule names the settings it looks for
// Spring Boot's operator endpoints opened to the web in an application config: every actuator endpoint
// (management.endpoints.web.exposure.include=*), or heapdump, jolokia or shutdown, and the H2 database console
// opened to other machines. A heap dump holds every key and session in memory; the H2 console runs SQL and can run
// code. A profile named for development, local or test runs passes. Source: the framework defaults list of
// cloudflare/security-audit-skill (MIT, commit 0af7d42).
import { NOT_APP } from '../security.mjs';

const DEV = /(?:^|\/)(?:application|bootstrap)-(?:dev|development|local|test|testing|ci)[\w-]*\.(?:properties|ya?ml)$/i;
// env, configprops and loggers are left out: Spring masks the values in env, and JHipster-style apps expose them on
// purpose behind an admin role. A heap dump holds every key unmasked; jolokia and shutdown are control.
const RISKY = /^(?:\*|heapdump|jolokia|shutdown)$/i;

const lineAt = (text, at) => text.slice(text.lastIndexOf('\n', at - 1) + 1, (text.indexOf('\n', at) + 1 || text.length + 1) - 1);

export default {
  id: 'debug-endpoint-exposed',
  severity: 'P2',
  category: 'security',
  since: '0.17.0',
  what: 'Spring Boot operator endpoints open on the web: all actuator endpoints (exposure.include=*) or heapdump, jolokia or shutdown, or the H2 console allowed from other machines. They hand out keys, memory and SQL.',
  fix: 'Expose only health (and info): management.endpoints.web.exposure.include=health,info. Put anything more on a separate management.server.port behind the firewall and Spring Security, and keep spring.h2.console.enabled to a local profile.',
  files: /(?:^|\/)(?:application|bootstrap)(?:-[\w-]+)?\.(?:properties|ya?ml)$/i,
  check(file) {
    if (NOT_APP.test(file.path) || DEV.test(file.path)) return [];
    const text = file.text, out = [];
    // properties: management.endpoints.web.exposure.include=*,  yaml: include: "*" under management/endpoints/web/exposure
    const yaml = /\.ya?ml$/i.test(file.path);
    const includes = yaml
      ? (/^\s*management\s*:/m.test(text) && /^\s*exposure\s*:/m.test(text) ? [...text.matchAll(/^[ \t]+include\s*:\s*(.+)$/gm)] : [])
      : [...text.matchAll(/^\s*management\.endpoints?\.web\.exposure\.include\s*[=:]\s*(.+)$/gm)];
    for (const m of includes) {
      const values = m[1].replace(/\s+#.*$/, '').replace(/[[\]"']/g, '').split(',').map((v) => v.trim()).filter(Boolean);
      if (values.some((v) => RISKY.test(v))) out.push({ at: m.index + m[0].length - m[0].trimStart().length, snippet: lineAt(text, m.index + (m[0].length - m[0].trimStart().length)).trim().slice(0, 80) });
    }
    const h2 = yaml ? /^[ \t]+web-allow-others\s*:\s*true\b/m : /^\s*spring\.h2\.console\.settings\.web-allow-others\s*[=:]\s*true\b/m;
    const h = h2.exec(text);
    if (h) out.push({ at: h.index + h[0].length - h[0].trimStart().length, snippet: h[0].trim() });
    return out;
  },
};
