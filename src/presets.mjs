// Presets: a named set of rule categories or rules, for a team that wants one part of tellsweep and not the rest.
//   tellsweep --preset agent      or   { "preset": "agent" } in .tellsweeprc.json
// A rule outside the preset is off, unless "rules" or "overrides" in .tellsweeprc.json names it with a level: what a
// team writes down by name wins. Waivers and your own --rules always run.
// The app security rules (category 'security') are off with no preset too: they find holes in an app, not signs that
// AI made it, and an upgrade should not start failing a team's CI on them. --preset security, or naming one in the
// config, turns them on.
// the kinds of rule that run only when asked for (--preset security, tellsweep audit, or a config naming them). Kept
// here, not in engine.mjs, so this file imports nothing: engine -> rules -> config -> presets -> engine was a cycle,
// and importing src/rules/index.mjs on its own threw
export const OPT_IN_CATEGORIES = ['security', 'compliance'];

export const PRESETS = {
  agent: {
    what: 'what AI tools leave in a repository: pasted chat, tool and backup files, keys, MCP and agent settings, and code leftovers',
    categories: ['chat', 'tool-files', 'secrets', 'mcp', 'agent', 'code'],
  },
  site: {
    what: 'the HTML and CSS checks: the generated-site look and copy, plus accessibility and search basics',
    categories: ['site'],
  },
  // the checks from a common "before you launch" list that can be told from the files alone. HTTPS, speed, real
  // contrast and the mobile layout need the live site (run Lighthouse); cookie consent, analytics, spam protection
  // and a single clear call to action are judgment calls. docs/launch.md maps the list item by item.
  launch: {
    what: 'a pre-launch check of a website: secrets that ship to the browser, titles, descriptions and share images, favicon, robots.txt and sitemap, alt text, heavy images, a 404 page, broken links, form checks, the viewport, and privacy and terms pages',
    categories: [],
    rules: [
      'secret-in-code', 'public-env-secret', 'committed-env-file', 'supabase-service-role-client',
      'no-title', 'title-length', 'duplicate-title', 'no-description', 'duplicate-description', 'no-og-image', 'relative-og-image',
      'no-favicon', 'robots-sitemap', 'noindex-left-on', 'no-404-page', 'broken-link',
      'img-no-alt', 'generic-alt', 'heavy-image', 'placeholder-image', 'filler-copy',
      'form-no-validation', 'input-type', 'input-no-label', 'no-viewport', 'zoom-disabled', 'mixed-content',
      'no-privacy-page', 'no-terms-page',
    ],
  },
  // the items of a common "securitymaxxing your vibe coded app" list that can be told from the files in the repo.
  // Rate limits, ownership checks, auth on every route, spending caps and key rotation need the running app, a
  // person's review or a provider's dashboard. docs/security.md maps the list item by item.
  security: {
    what: 'an app security pass: keys in the frontend and in git, .env not ignored, string-built SQL, raw HTML, open CORS, cookie flags, weak password hashes, JWTs that never expire, uploads with no limit, open database rules and public buckets, unverified webhooks, stack traces and debug mode, secrets in logs, TLS checks off, missing security headers, framework signing keys in the code, Django\'s ALLOWED_HOSTS = [\'*\'], Spring actuator endpoints, nginx alias paths, prices and roles taken from the request, login routes with no rate limit, admin routes with no auth check, AI routes and Vercel cron jobs a stranger can call, Supabase\'s service_role key in browser code, Stripe webhooks that check a parsed body, servers that serve the project folder, uploads saved under the client\'s name, request text in system prompts, made-up packages, Trojan Source characters in code, and MCP servers and agent settings',
    categories: ['secrets', 'security', 'mcp', 'agent'],
    rules: ['phantom-import', 'py-undeclared-import', 'go-undeclared-import', 'rust-undeclared-crate', 'bidi-control-in-code', 'backup-file', 'mixed-content'],
  },
  // code that often falls under a privacy or consumer-protection law. tellsweep audit --compliance adds these to the
  // security pass and prints a second checklist (src/audit.mjs) with the items no rule can judge.
  compliance: {
    what: 'a compliance pass: fonts loaded from Google\'s servers (GDPR), session replay set to record what people type (California\'s wiretap law), and marketing email templates with no unsubscribe link (CAN-SPAM). Engineering triage, not legal advice',
    categories: ['compliance'],
    pages: true, // google-fonts-remote reads HTML and CSS
  },
};
const ALWAYS = ['waivers', 'local'];

/* (rule id) => true when the preset runs it; every rule when there is no preset */
export function inPreset(name, info) {
  if (!name) return (id) => !info[id] || !OPT_IN_CATEGORIES.includes(info[id].category);
  const keep = new Set([...PRESETS[name].categories, ...ALWAYS]), rules = new Set(PRESETS[name].rules || []);
  return (id) => !info[id] || keep.has(info[id].category) || rules.has(id);
}
