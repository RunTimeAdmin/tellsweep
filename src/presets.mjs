// Presets: a named set of rule categories or rules, for a team that wants one part of tellsweep and not the rest.
//   tellsweep --preset agent      or   { "preset": "agent" } in .tellsweeprc.json
// A rule outside the preset is off, unless "rules" or "overrides" in .tellsweeprc.json names it with a level: what a
// team writes down by name wins. Waivers and your own --rules always run.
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
      'secret-in-code', 'public-env-secret', 'committed-env-file',
      'no-title', 'title-length', 'duplicate-title', 'no-description', 'duplicate-description', 'no-og-image', 'relative-og-image',
      'no-favicon', 'robots-sitemap', 'noindex-left-on', 'no-404-page', 'broken-link',
      'img-no-alt', 'generic-alt', 'heavy-image', 'placeholder-image', 'filler-copy',
      'form-no-validation', 'input-type', 'input-no-label', 'no-viewport', 'zoom-disabled', 'mixed-content',
      'no-privacy-page', 'no-terms-page',
    ],
  },
};
const ALWAYS = ['waivers', 'local'];

/* (rule id) => true when the preset runs it; every rule when there is no preset */
export function inPreset(name, info) {
  if (!name) return () => true;
  const keep = new Set([...PRESETS[name].categories, ...ALWAYS]), rules = new Set(PRESETS[name].rules || []);
  return (id) => !info[id] || keep.has(info[id].category) || rules.has(id);
}
