// What the SQL files of a Supabase project say about access, read once per run for the Supabase rules
// (supabase-no-rls, supabase-definer-exposed, supabase-user-edits-billing, supabase-policy-no-role): its tables and
// their columns, its policies, its functions, and which functions had EXECUTE taken back from the browser roles.
// Every SQL file under a supabase/ folder counts (migrations, schema, seed), in path order, so a later migration
// that fixes an earlier one is seen.
import { balanced } from './security.mjs';

export const SUPABASE_SQL = /(?:^|\/)supabase\/[\w./-]*\.sql$/i;

/* comments blanked, line breaks kept, so offsets and line numbers still match the file */
export const stripSql = (t) => t.replace(/--[^\n]*/g, (c) => c.replace(/[^\n]/g, ' ')).replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '));

const IDENT = String.raw`"?([A-Za-z_][\w$]*)"?`;
// a name in the public schema: bare or public.name; null for another schema (private, auth, storage), which the API
// does not serve
const PUBLIC_NAME = String.raw`(?:"?(public|[A-Za-z_][\w$]*)"?\.)?${IDENT}`;
const inPublic = (schema) => !schema || schema.toLowerCase() === 'public';

// columns that decide what a user gets or may do: money, a paid tier, a role
export const BILLING_COLUMN = /^(?:credits?(?:_balance|_remaining|_left)?|\w*_credits|balance|\w*_balance|(?:subscription_)?tier|plan|plan_id|subscription_(?:tier|plan|status|expires_at|ends_at)|is_?(?:admin|pro|premium|paid|staff|superuser)|role|roles|user_role|account_type|quota|\w*_quota|tokens?_(?:left|remaining|balance)|usage_limit)$/i;
// tables that hold money or entitlements by their name alone
export const BILLING_TABLE = /^(?:\w*_)?(?:billing|payments?|orders?|invoices?|credits?|subscriptions?|transactions?|purchases?|wallets?|balances?|stripe_\w+|entitlements?|plans?)(?:_\w+)?$/i;

const cache = new WeakMap();

/* the project's SQL, read once per run: { tables: Map(name -> Set(columns)), policies: [...], functions: [...],
   revoked: Set(function names revoked from both browser roles), allRevoked, guardedColumns: Set('table.column') } */
export function supabaseProject(ctx) {
  if (cache.has(ctx)) return cache.get(ctx);
  const files = ctx.files.filter((f) => SUPABASE_SQL.test(f.path) && !/(?:^|\/)(?:tests?|__tests__)\//i.test(f.path)).sort((a, b) => (a.path < b.path ? -1 : 1));
  const tables = new Map(), policies = [], functions = [], revokedAnon = new Set(), revokedAuth = new Set(), guardedColumns = new Set(), columnGrants = new Set(), updateRevoked = new Set();
  let allAnon = false, allAuth = false;
  const roleSet = (list) => list.toLowerCase().split(/\s*,\s*/).map((r) => r.replace(/"/g, '').trim());
  for (const f of files) {
    const text = stripSql(f.text);
    // create table name ( ... ): the column names are the first word of each top-level line of the body
    for (const m of text.matchAll(new RegExp(String.raw`\bcreate\s+(?:unlogged\s+)?table\s+(?:if\s+not\s+exists\s+)?${PUBLIC_NAME}\s*\(`, 'gi'))) {
      if (!inPublic(m[1])) continue;
      const body = balanced(text, m.index + m[0].length - 1);
      if (!body) continue;
      const cols = tables.get(m[2].toLowerCase()) ?? new Set();
      let depth = 0, piece = '';
      for (const c of body.slice(1, -1)) {
        if (c === '(') depth++; else if (c === ')') depth--;
        if (c === ',' && depth === 0) { const n = /^\s*"?([A-Za-z_]\w*)"?\s/.exec(piece); if (n && !/^(?:constraint|primary|unique|foreign|check|exclude)$/i.test(n[1])) cols.add(n[1].toLowerCase()); piece = ''; } else piece += c;
      }
      const n = /^\s*"?([A-Za-z_]\w*)"?\s/.exec(piece); if (n && !/^(?:constraint|primary|unique|foreign|check|exclude)$/i.test(n[1])) cols.add(n[1].toLowerCase());
      tables.set(m[2].toLowerCase(), cols);
    }
    for (const m of text.matchAll(new RegExp(String.raw`\balter\s+table\s+(?:if\s+exists\s+)?(?:only\s+)?${PUBLIC_NAME}\s+add\s+(?:column\s+)?(?:if\s+not\s+exists\s+)?"?([A-Za-z_]\w*)"?`, 'gi'))) {
      if (!inPublic(m[1])) continue;
      const cols = tables.get(m[2].toLowerCase()) ?? new Set(); cols.add(m[3].toLowerCase()); tables.set(m[2].toLowerCase(), cols);
    }
    // create policy "name" on table [as permissive] [for cmd] [to roles] [using (...)] [with check (...)];
    for (const m of text.matchAll(new RegExp(String.raw`\bcreate\s+policy\s+("[^"]*"|\w+)\s+on\s+${PUBLIC_NAME}([\s\S]*?);`, 'gi'))) {
      if (!inPublic(m[2])) continue;
      const rest = m[4];
      const cmd = (/\bfor\s+(all|select|insert|update|delete)\b/i.exec(rest)?.[1] ?? 'all').toLowerCase();
      const to = /\bto\s+([\w",\s]+?)(?=\s+(?:using|with)\b|\s*$)/i.exec(rest)?.[1];
      const using = /\busing\s*(\()/i.exec(rest), check = /\bwith\s+check\s*(\()/i.exec(rest);
      policies.push({
        file: f.path, at: m.index, name: m[1].replace(/"/g, ''), table: m[3].toLowerCase(), cmd,
        roles: to ? roleSet(to) : ['public'],
        using: using ? balanced(rest, using.index + using[0].length - 1) : null,
        check: check ? balanced(rest, check.index + check[0].length - 1) : null,
      });
    }
    // drop policy "name" on table: a later migration takes an earlier policy away
    for (const m of text.matchAll(new RegExp(String.raw`\bdrop\s+policy\s+(?:if\s+exists\s+)?("[^"]*"|\w+)\s+on\s+${PUBLIC_NAME}`, 'gi'))) {
      const name = m[1].replace(/"/g, ''), table = m[3].toLowerCase();
      for (let i = policies.length - 1; i >= 0; i--) if (policies[i].name === name && policies[i].table === table) policies.splice(i, 1);
    }
    // create [or replace] function name(args) returns ... as $$ body $$ [language ...] [security definer]
    for (const m of text.matchAll(new RegExp(String.raw`\bcreate\s+(?:or\s+replace\s+)?function\s+${PUBLIC_NAME}\s*\(`, 'gi'))) {
      const args = balanced(text, m.index + m[0].length - 1);
      if (!args) continue;
      const after = text.slice(m.index + m[0].length - 1 + args.length);
      const open = /\$(\w*)\$/.exec(after);
      if (!open) continue;
      const close = after.indexOf(open[0], open.index + open[0].length);
      if (close < 0) continue;
      const head = after.slice(0, open.index), body = after.slice(open.index + open[0].length, close);
      const tail = /^[^;]*/.exec(after.slice(close + open[0].length))[0];
      functions.push({
        file: f.path, at: m.index, schema: m[1], name: m[2].toLowerCase(), args: args.slice(1, -1).trim(),
        definer: /\bsecurity\s+definer\b/i.test(head + tail), returns: /\breturns\s+(?:setof\s+)?([\w.]+)/i.exec(head)?.[1]?.toLowerCase() ?? '',
        body,
      });
      // a trigger that blocks a change to a column: if new.role is distinct from old.role then raise ...
      for (const g of body.matchAll(/\bnew\.(\w+)\s*(?:is\s+distinct\s+from|<>|!=)\s*old\.(\w+)|\bold\.(\w+)\s*(?:is\s+distinct\s+from|<>|!=)\s*new\.(\w+)/gi)) guardedColumns.add((g[1] || g[3]).toLowerCase());
      for (const g of body.matchAll(/\bnew\.(\w+)\s*:?=\s*old\.(\w+)/gi)) guardedColumns.add(g[1].toLowerCase());
    }
    // revoke execute on function name(...) from public, anon, authenticated
    for (const m of text.matchAll(new RegExp(String.raw`\brevoke\s+(?:all(?:\s+privileges)?|execute)\s+on\s+(?:function|routine)\s+([\s\S]*?)\s+from\s+([\w",\s]+?)\s*(?:cascade|restrict)?\s*;`, 'gi'))) {
      const roles = roleSet(m[2]);
      for (const fn of m[1].matchAll(/(?:"?(?:public|\w+)"?\.)?"?([A-Za-z_]\w*)"?\s*(?:\([^)]*\))?/g)) {
        if (roles.includes('anon')) revokedAnon.add(fn[1].toLowerCase());
        if (roles.includes('authenticated')) revokedAuth.add(fn[1].toLowerCase());
      }
    }
    // revoke execute on all functions in schema public from anon, authenticated; alter default privileges ... revoke
    for (const m of text.matchAll(/\brevoke\s+(?:all(?:\s+privileges)?|execute)\s+on\s+(?:all\s+)?(?:functions|routines)\s+(?:in\s+schema\s+"?public"?\s+)?from\s+([\w",\s]+?)\s*;/gi)) {
      const roles = roleSet(m[1]);
      if (roles.includes('anon')) allAnon = true;
      if (roles.includes('authenticated')) allAuth = true;
    }
    // grant update (a, b) on table to authenticated: only those columns can be written; revoke update on table
    for (const m of text.matchAll(new RegExp(String.raw`\bgrant\s+(?:select\s*(?:\([^)]*\))?\s*,\s*)?(?:insert|update)\s*\(([^)]*)\)[^;]*?\bon\s+(?:table\s+)?${PUBLIC_NAME}`, 'gi'))) columnGrants.add(m[3].toLowerCase());
    for (const m of text.matchAll(new RegExp(String.raw`\brevoke\s+(?:all(?:\s+privileges)?|[\w\s,]*\bupdate\b[\w\s,]*)\s+on\s+(?:table\s+)?${PUBLIC_NAME}\s+from\s+([\w",\s]+?)\s*;`, 'gi'))) {
      if (roleSet(m[3]).includes('authenticated')) updateRevoked.add(m[2].toLowerCase());
    }
  }
  const revoked = (name) => (allAnon || revokedAnon.has(name)) && (allAuth || revokedAuth.has(name));
  const out = { files, tables, policies, functions, revoked, guardedColumns, columnGrants, updateRevoked };
  cache.set(ctx, out);
  return out;
}

// the roles the browser's keys act as; a policy with no TO clause is for public, which includes them
export const BROWSER_ROLES = new Set(['public', 'anon', 'authenticated']);
// tables that hold a user's own account, where a role or plan column decides what they may do
export const USER_TABLE = /^(?:\w*_)?(?:profiles?|users?|accounts?|members?|customers?|organizations?|orgs?|teams?|workspaces?|tenants?)$/i;
