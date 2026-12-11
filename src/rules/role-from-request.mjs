// Role escalation at signup: the code that creates or updates a user takes its role (or isAdmin) from the request,
// or pours the whole request body into the user record, so anyone can sign up with "role": "admin". Also Supabase
// code or policies that decide who is an admin from user_metadata, which every signed-in user can change for
// themselves with supabase.auth.updateUser(). Roles belong in app_metadata, a profiles table only an admin can
// write, or the auth provider's own roles.
import { NOT_APP, codeOf, calls, requestInput } from '../security.mjs';

// calls that write a user record
const USER_WRITE = String.raw`(?:[\w$]+\.)*(?:[\w$]*[Uu]sers?|[\w$]*[Aa]ccounts?|[\w$]*[Mm]embers?|[\w$]*[Pp]rofiles?)\.(?:create|insert|insertOne|insertMany|save|update|updateOne|findOneAndUpdate|findByIdAndUpdate|upsert|build|objects\.create|create_user)|(?:[\w$.]*\.)?(?:auth\.signUp|auth\.admin\.createUser|createUser|create_user|registerUser|register_user)|(?:new\s+)?(?:User|Account|Member|Profile)`;
const ROLE_KEY = /\b(?:role|roles|is_?[Aa]dmin|is_?[Ss]uperuser|is_?[Ss]taff|permissions|user_?[Tt]ype|account_?[Tt]ype)\b\s*[:=]\s*([^,\n})]+)|\b(role|roles|isAdmin|is_admin)\s*(?=[,}\n])/g;
const SIGNUP_FILE = /sign_?up|register|signup|users?|auth|account|member|onboard/i;

export default {
  id: 'role-from-request',
  severity: 'P1',
  category: 'security',
  since: '0.18.0',
  what: 'A user created or updated with a role or admin flag taken from the request (or the whole request body), or an admin check that reads Supabase user_metadata, so anyone can make themselves an admin.',
  fix: 'Set the role on the server (every new user gets the default role) and pick the fields you store by name instead of passing the request body. In Supabase, keep roles in app_metadata or a table users cannot write, and check that in policies, never user_metadata.',
  files: /\.(?:[cm]?[jt]sx?|py|php|rb|sql)$/i,
  check(file) {
    if (NOT_APP.test(file.path)) return [];
    const text = codeOf(file.path, file.text), out = [];
    // user_metadata is the user's own to edit: an admin check that reads it is no check
    for (const m of text.matchAll(/\b(?:raw_)?user_meta_?data\s*(?:\?\.|\.|->>?|\[)\s*['"]?(?:role|is_?admin|admin)\b/gi)) out.push({ at: m.index, snippet: `${m[0]}: users can set their own user_metadata` });
    if (/\.sql$/i.test(file.path) || !SIGNUP_FILE.test(file.path + text.slice(0, 2000))) return out;
    const input = requestInput(text);
    // an admin screen that sets roles is meant to, and a role checked against a list first is the code's choice
    const guarded = /admin/i.test(file.path) || /require_?Admin|is_?Admin\s*\(|ensureAdmin|adminOnly|authorize\(\s*['"]admin|hasRole\(|role\s*(?:[!=]==?)\s*['"](?:admin|super_?admin|owner)['"]|status(?:\(|\s*[:=]\s*)403|['"]Forbidden['"]|(?:includes|isIn)\(\s*(?:body\.|req\.body\.)?role\s*\)|\brole\s+(?:not\s+)?in\s+|z\.enum|ROLES\b|ALLOWED_ROLES/i.test(text);
    for (const c of calls(text, USER_WRITE)) {
      // the whole body: User.create(req.body), { ...req.body }, User(**request.json)
      const whole = /^\(\s*(?:\{\s*\.\.\.\s*)?(?:req\.body|await\s+req\.json\(\)|request\.json|request\.data|body)\s*[,})]|\*\*\s*(?:request\.(?:json|data|get_json\(\))|data)\b/.exec(c.args);
      if (whole && !guarded && /^(?:new\s+)?(?:[\w$]+\.)*(?:[\w$]*[Uu]sers?|[\w$]*[Aa]ccounts?|auth\.signUp|User|Account)\b/.test(c.head) && /sign_?up|register/i.test(file.path + text.slice(Math.max(0, c.at - 400), c.at))) { out.push({ at: c.at, snippet: `${c.head.replace(/\s*\($/, '')}(${whole[0].replace(/^\(/, '').trim()} ...): every field the client sends is stored, a role too` }); continue; }
      if (guarded) continue;
      for (const m of c.args.matchAll(ROLE_KEY)) {
        const expr = m[1] ?? m[2];
        if (!input.re.test(expr)) continue;
        if (m[2] && !input.names.has(m[2])) continue;
        // a role checked against an allow-list on the way in is the code's choice
        if (/\bin\s*\[|includes\(|ALLOWED|VALID|allowed|valid|===\s*['"]|enum/i.test(expr)) continue;
        out.push({ at: c.at, snippet: `${c.head.replace(/\s*\($/, '')}(... ${m[0].trim().slice(0, 50)} ...)` });
        break;
      }
    }
    return out;
  },
};
