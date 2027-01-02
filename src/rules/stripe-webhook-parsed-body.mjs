// A Stripe webhook that checks the signature against a body that was already parsed. Stripe signs the exact bytes it
// sends, so constructEvent() on a parsed or re-serialized body turns away every real event: the payment goes through
// and the order is never marked paid. The quick repair is often to drop the check, which lets anyone send a fake
// payment. Four shapes, each settled inside one file:
//   - constructEvent(JSON.stringify(body), ...)
//   - constructEvent(body, ...) where body = await req.json()
//   - constructEvent(req.body, ...) after app.use(express.json()), with no raw parser before it
//   - a Next.js pages/api file that never turns bodyParser off
// A handler in another file than its express.json() is not followed, and code quoted in a string is not read.
import { NOT_APP, codeOf, balanced, stringsBlanked } from '../security.mjs';

const VERIFY = /\.constructEvent(?:Async)?\s*\(/g;
const JSON_PARSER = /\.use\(\s*(?:express|bodyParser)\.json\(/;
const RAW_PARSER = /\b(?:express|bodyParser)\.raw\(|\braw\(\s*\{|\bgetRawBody\(|\brawBody\b/;
const PAGES_API = /(?:^|\/)pages\/api\/.+\.[cm]?[jt]s$/i;
const PARSER_OFF = /bodyParser\s*:\s*false/;
const REACH = 6000; // how far back to look for where the body was read, in characters
const escape = (n) => n.replace(/\$/g, '\\$');

/* the first argument of a call, given the text from its opening bracket */
function firstArg(args) {
  let depth = 0;
  for (let i = 1; i < args.length; i++) {
    const c = args[i];
    if ('([{'.includes(c)) depth++;
    else if (')]}'.includes(c)) { if (!depth--) return args.slice(1, i).trim(); }
    else if (c === ',' && !depth) return args.slice(1, i).trim();
  }
  return args.slice(1).trim();
}

export default {
  id: 'stripe-webhook-parsed-body',
  severity: 'P1',
  category: 'security',
  since: '0.45.0',
  what: 'A Stripe webhook that hands constructEvent() a parsed body (req.json(), JSON.stringify(body), req.body after express.json(), or a Next.js pages/api route with bodyParser on). The signature covers the raw bytes, so every real event is refused and paid orders never arrive.',
  fix: 'Give constructEvent the raw body: await req.text() in a Next.js route handler; express.raw({ type: \'application/json\' }) on the webhook route, registered before app.use(express.json()); or export const config = { api: { bodyParser: false } } and read the stream in pages/api. Keep the check: then send a test event with stripe listen.',
  files: /\.[cm]?[jt]sx?$/i,
  check(file) {
    if (NOT_APP.test(file.path) || !file.text.includes('constructEvent') || !/stripe/i.test(file.text)) return [];
    const text = stringsBlanked(codeOf(file.path, file.text)), out = [];
    const parser = text.search(JSON_PARSER), parsed = parser >= 0 && !RAW_PARSER.test(text.slice(0, parser));
    for (const m of text.matchAll(VERIFY)) {
      const args = balanced(text, m.index + m[0].length - 1);
      if (!args) continue;
      const arg = firstArg(args), before = text.slice(Math.max(0, m.index - REACH), m.index);
      // the last thing the name was set to before the call: const body = await req.text()
      const name = /^[A-Za-z_$][\w$]*$/.test(arg) ? arg : null;
      const set = name ? [...before.matchAll(new RegExp(String.raw`(?<![\w$.])${escape(name)}\s*(?::[^=\n]{1,60})?=(?![=>])\s*([^;\n]{1,200})`, 'g'))].pop()?.[1] ?? '' : arg;
      let why = null;
      if (/^JSON\.stringify\(/.test(set)) why = 'JSON.stringify(...), not the raw body';
      else if (/^(?:\(\s*)?await\s+[\w$.]+\.json\(\)/.test(set)) why = 'req.json(), not the raw body';
      else if (/^(?:req|request)\.body(?:\s+as\s+\w+)?$/.test(set)) {
        if (parsed && parser < m.index) why = 'req.body after express.json() has parsed it';
      }
      if (!why && PAGES_API.test(file.path) && !PARSER_OFF.test(text)) why = 'a body Next.js has parsed (bodyParser is on)';
      if (why) out.push({ at: m.index + 1, snippet: `constructEvent gets ${why}` });
    }
    return out;
  },
};
