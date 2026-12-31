// A Supabase policy that lets anyone read a table holding private data: using (true) for select or all, open to the
// anon role, on a table with a column no visitor should see. Row level security is on, so the dashboard looks fine,
// but such a policy is the same as having it off. Two kinds of column count: secrets (a password, a token, a Stripe
// customer id, a birth date) on any table, and contact details (email, phone, address) on a table about people,
// since a shop's or a school's phone number is there to be read. A policy for signed-in users only
// (to authenticated) is left alone: in a team's own tool that is often the design, and the audit sheet asks about it.
import { SUPABASE_SQL, supabaseProject, stripSql } from '../supabase.mjs';

const OPEN = /^\(\s*\(?\s*true\s*\)?\s*\)$/i;
const SECRET = /^(?:password|passwd|passcode|(?:\w+_)?password_hash|hashed_password|(?:access|refresh|auth|reset|session|api|bot)_token|api_key|secret_key|client_secret|private_key|stripe_customer_id|ssn|social_security_number|tax_id|passport_number|date_of_birth|birth_?date|dob|bank_account\w*|iban)$/i;
const CONTACT = /^(?:(?:user|customer|client|contact|personal|guest|home|billing|shipping)_)?(?:e_?mail(?:_address)?|phone(?:_number)?|mobile(?:_number)?|address|street_address|whatsapp)$/i;
const PEOPLE = /(?:^|_)(?:profiles?|users?|accounts?|members?|customers?|clients?|patients?|students?|employees?|guests?|leads?|contacts?|subscribers?|waitlist|orders?|bookings?|reservations?|appointments?|applications?|applicants?|candidates?|registrations?|rsvps?|attendees?|participants?|submissions?|inquiries|enquiries|invoices?|messages?)$/i;

const cache = new WeakMap();
/* tables whose columns a migration took back from anon: revoke select on profiles from anon */
function readRevoked(ctx) {
  if (cache.has(ctx)) return cache.get(ctx);
  const out = new Set();
  for (const f of ctx.files) if (SUPABASE_SQL.test(f.path)) {
    // one statement at a time, each capped, so a long file is read in linear time
    for (const m of stripSql(f.text).matchAll(/\brevoke\s([^;]{1,400});/gi)) {
      const on = /^\s*(?:all\b|[\w\s,]*\bselect\b)[^;]*?\bon\s+(?:table\s+)?(?:"?public"?\.)?"?(\w+)"?\s+from\s+([\w",\s]+)$/i.exec(m[1]);
      if (on && /\b(?:anon|public)\b/i.test(on[2])) out.add(on[1].toLowerCase());
    }
  }
  cache.set(ctx, out);
  return out;
}

export default {
  id: 'supabase-open-read-policy',
  severity: 'P1',
  category: 'security',
  since: '0.44.0',
  what: 'A Supabase policy that lets anyone read (using (true), anon included) a table with private columns: passwords, tokens, birth dates, or the email, phone or address of a person. It is the same as having row level security off.',
  fix: 'Scope it: for select to authenticated using (user_id = auth.uid()). If part of the row is public (a name, an avatar), move the private columns to their own table, or serve a view with only the public ones. Then query the table with just the anon key and check you get nothing.',
  files: SUPABASE_SQL,
  check(file, ctx = { files: [file] }) {
    const p = supabaseProject(ctx), out = [];
    for (const pol of p.policies) {
      if (pol.file !== file.path || !['select', 'all'].includes(pol.cmd) || !pol.using || !OPEN.test(pol.using)) continue;
      if (!pol.roles.some((r) => r === 'public' || r === 'anon') || readRevoked(ctx).has(pol.table)) continue;
      const cols = [...(p.tables.get(pol.table) || [])].filter((c) => SECRET.test(c) || (CONTACT.test(c) && PEOPLE.test(pol.table)));
      if (cols.length) out.push({ at: pol.at, snippet: `policy "${pol.name}" lets anyone read ${pol.table}, with ${cols.slice(0, 4).join(', ')}` });
    }
    return out;
  },
};
