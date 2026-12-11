// A Supabase row level security policy that lets users write their own row of a table that holds what they are
// owed or allowed: credits, a balance, a plan or tier, a role or an admin flag. "Users update own billing" with
// using (user_id = auth.uid()) reads as safe, but the row is theirs to rewrite whole, so from the browser console
// they can set credits = 999999 or role = 'admin'. A column-level grant (grant update (name, avatar) on profiles), a
// revoke of UPDATE from authenticated, or a trigger that refuses a change to the column (new.role is distinct from
// old.role) pass. Only tables that hold money, entitlements or accounts are read, by their name.
import { SUPABASE_SQL, supabaseProject, BILLING_COLUMN, BILLING_TABLE, USER_TABLE, BROWSER_ROLES } from '../supabase.mjs';

export default {
  id: 'supabase-user-edits-billing',
  severity: 'P1',
  category: 'security',
  since: '0.19.0',
  what: 'A Supabase policy that lets a signed-in user insert or update their own row of a table with credits, a balance, a plan, a tier or a role in it, so they can give themselves credits, a paid plan or admin from the browser.',
  fix: 'Let only the server write those columns: drop the policy and write through the service role, grant update on just the safe columns (grant update (display_name) on profiles to authenticated), or add a trigger that raises when new.<column> is distinct from old.<column>.',
  files: SUPABASE_SQL,
  check(file, ctx = { files: [file] }) {
    const p = supabaseProject(ctx), out = [];
    for (const pol of p.policies) {
      if (pol.file !== file.path || !['insert', 'update', 'all'].includes(pol.cmd)) continue;
      if (!pol.roles.some((r) => BROWSER_ROLES.has(r))) continue;
      if (!BILLING_TABLE.test(pol.table) && !USER_TABLE.test(pol.table)) continue;
      if (p.columnGrants.has(pol.table) || p.updateRevoked.has(pol.table)) continue;
      // the row is the user's own: their id compared with auth.uid()
      const cond = `${pol.using ?? ''} ${pol.check ?? ''}`;
      if (!/auth\.uid\s*\(\)/i.test(cond)) continue;
      const cols = [...(p.tables.get(pol.table) ?? [])].filter((c) => BILLING_COLUMN.test(c) && !p.guardedColumns.has(c));
      // a plan or tier column on a table not named for billing could be anything (a trip's plan); a role is a role
      const risky = BILLING_TABLE.test(pol.table) ? cols : cols.filter((c) => /role|admin|staff|superuser|credit|balance|tier|subscription|quota|account_type/i.test(c));
      if (!risky.length) continue;
      out.push({ at: pol.at, snippet: `policy "${pol.name}" lets a user ${pol.cmd === 'all' ? 'write' : pol.cmd} ${pol.table}.${risky.slice(0, 3).join(', ')}` });
    }
    return out;
  },
};
