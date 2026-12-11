// A SECURITY DEFINER function in Supabase's public schema that writes to the database, checks nothing about who
// called it, and was never taken away from the browser's roles. Supabase serves every public function at
// /rest/v1/rpc/<name>, and grants EXECUTE to anon and authenticated by default, so anyone holding the anon key the
// page ships can call it. SECURITY DEFINER runs it as its owner, past row level security: a grant_credits(user_id,
// amount) the webhook was meant to call becomes free credits for anyone. REVOKE ... FROM public alone does not help,
// since Supabase grants to anon and authenticated by name. A function that checks the caller (auth.uid(),
// auth.role(), auth.jwt()), a trigger function, and one revoked from both roles pass, as do read-only functions.
import { SUPABASE_SQL, supabaseProject } from '../supabase.mjs';

const CHECKS_CALLER = /\bauth\.(?:uid|role|jwt|email)\s*\(\)|request\.jwt|\bcurrent_user\b|\bsession_user\b|\bcurrent_role\b|\bhas_role\b|\bis_admin\s*\(/i;
const WRITES = /\b(?:insert\s+into|update\s+[\w."]+\s+set|delete\s+from|merge\s+into|truncate)\b/i;

export default {
  id: 'supabase-definer-exposed',
  severity: 'P1',
  category: 'security',
  since: '0.19.0',
  what: 'A Supabase SECURITY DEFINER function in the public schema that writes data, never checks the caller, and is not revoked from anon and authenticated, so anyone with the page\'s anon key can call it through /rest/v1/rpc and skip row level security (grant_credits for free credits).',
  fix: 'revoke execute on function public.<name>(<arg types>) from public, anon, authenticated; grant execute on function public.<name>(<arg types>) to service_role; or check auth.uid() inside it. Run the same on the live database.',
  files: SUPABASE_SQL,
  check(file, ctx = { files: [file] }) {
    const p = supabaseProject(ctx);
    if (!p.files.some((f) => f.path === file.path)) return [];
    // the last definition of each name is the one that runs
    const last = new Map();
    for (const fn of p.functions) if (!fn.schema || fn.schema.toLowerCase() === 'public') last.set(fn.name, fn);
    const out = [];
    for (const fn of last.values()) {
      if (fn.file !== file.path || !fn.definer || /^(?:event_)?trigger$/.test(fn.returns)) continue;
      if (!WRITES.test(fn.body) || CHECKS_CALLER.test(fn.body) || p.revoked(fn.name)) continue;
      out.push({ at: fn.at, snippet: `security definer function ${fn.name}(${fn.args.replace(/\s+/g, ' ').slice(0, 50)}) callable with the anon key` });
    }
    return out;
  },
};
