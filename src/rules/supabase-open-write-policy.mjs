// A Supabase policy that lets anyone write (with check (true) or using (true) on insert, update, delete or all)
// either a table that holds money or entitlements (payments, billing, credits, orders, stripe_events) or with a name
// that says it was meant for the server ("Service role inserts payments") but no TO service_role clause. A policy
// with no TO applies to every role, anon included, and the service role skips row level security anyway, so such a
// policy only ever opens the table to the browser. An open insert on a contact form or a public guestbook is often
// on purpose and passes.
import { SUPABASE_SQL, supabaseProject, BILLING_TABLE, BROWSER_ROLES } from '../supabase.mjs';

const OPEN = /^\(\s*true\s*\)$/i;
const SERVER_NAME = /service|server|backend|system|admin|internal|webhook|cron|worker/i;

export default {
  id: 'supabase-open-write-policy',
  severity: 'P1',
  category: 'security',
  since: '0.19.0',
  what: 'A Supabase policy with check (true) or using (true) for writes, on a payments, billing, credits or orders table, or named for the service role without TO service_role, so anyone with the anon key can write those rows.',
  fix: 'Drop it: the service role skips row level security and needs no policy. If the browser must write, scope it: to authenticated with check (user_id = auth.uid()), and keep money columns server-only.',
  files: SUPABASE_SQL,
  check(file, ctx = { files: [file] }) {
    const p = supabaseProject(ctx), out = [];
    for (const pol of p.policies) {
      if (pol.file !== file.path || pol.cmd === 'select') continue;
      if (!pol.roles.some((r) => BROWSER_ROLES.has(r))) continue;
      if (!(pol.check && OPEN.test(pol.check)) && !(pol.using && OPEN.test(pol.using) && !pol.check)) continue;
      const meantForServer = pol.roles.length === 1 && pol.roles[0] === 'public' && SERVER_NAME.test(pol.name);
      if (!meantForServer && !BILLING_TABLE.test(pol.table)) continue;
      out.push({ at: pol.at, snippet: `policy "${pol.name}" on ${pol.table} for ${pol.cmd}: open to ${pol.roles.join(', ')}` });
    }
    return out;
  },
};
