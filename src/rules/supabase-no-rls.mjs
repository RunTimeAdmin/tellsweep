// A table in Supabase's public schema with row level security never turned on. Supabase serves the public schema to
// the browser with the anon key that every page ships, so a table with RLS off can be read, and often changed, by
// anyone who opens the developer tools. tellsweep reads every SQL file under a supabase/ folder (migrations, schema,
// seed) and reports each CREATE TABLE in the public schema that no ALTER TABLE ... ENABLE ROW LEVEL SECURITY covers,
// and any DISABLE ROW LEVEL SECURITY. Tables in other schemas (private, auth, storage) are not served and pass.
const SQL = /(?:^|\/)supabase\/[\w./-]*\.sql$/i;
const NAME = String.raw`(?:(?:"?public"?)\.)?"?([A-Za-z_][\w$]*)"?`;
const CREATE = new RegExp(String.raw`\bcreate\s+(?:unlogged\s+)?table\s+(?:if\s+not\s+exists\s+)?(?!(?!"?public"?\.)"?\w+"?\.)${NAME}\s*\(`, 'gi');
const ENABLE = new RegExp(String.raw`\balter\s+table\s+(?:if\s+exists\s+)?(?:only\s+)?${NAME}\s+enable\s+row\s+level\s+security`, 'gi');
const DISABLE = new RegExp(String.raw`\balter\s+table\s+(?:if\s+exists\s+)?(?:only\s+)?${NAME}\s+disable\s+row\s+level\s+security`, 'gi');
const strip = (t) => t.replace(/--[^\n]*/g, (c) => c.replace(/[^\n]/g, ' ')).replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '));

const cache = new WeakMap();
function enabled(ctx) {
  if (cache.has(ctx)) return cache.get(ctx);
  const on = new Set();
  for (const f of ctx.files) if (SQL.test(f.path)) for (const m of strip(f.text).matchAll(ENABLE)) on.add(m[1].toLowerCase());
  cache.set(ctx, on);
  return on;
}

export default {
  id: 'supabase-no-rls',
  severity: 'P1',
  category: 'security',
  since: '0.16.0',
  what: 'A Supabase table in the public schema with row level security never enabled (or disabled), so anyone with the anon key from the page can read or change it.',
  fix: 'alter table <name> enable row level security; then add policies that check auth.uid(). Run Supabase\'s Security Advisor on the live project too.',
  files: SQL,
  check(file, ctx = { files: [file] }) {
    if (/(?:^|\/)(?:tests?|__tests__)\//i.test(file.path)) return [];
    const text = strip(file.text), on = enabled(ctx), out = [];
    for (const m of text.matchAll(CREATE)) if (!on.has(m[1].toLowerCase())) out.push({ at: m.index, snippet: `create table ${m[1]} with no row level security` });
    for (const m of text.matchAll(DISABLE)) out.push({ at: m.index, snippet: m[0] });
    return out;
  },
};
