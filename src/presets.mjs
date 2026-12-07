// Presets: a named set of rule categories, for a team that wants one part of tellsweep and not the rest.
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
};
const ALWAYS = ['waivers', 'local'];

/* (rule id) => true when the preset runs it; every rule when there is no preset */
export function inPreset(name, info) {
  if (!name) return () => true;
  const keep = new Set([...PRESETS[name].categories, ...ALWAYS]);
  return (id) => !info[id] || keep.has(info[id].category);
}
