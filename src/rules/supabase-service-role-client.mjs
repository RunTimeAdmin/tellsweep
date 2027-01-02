// Supabase's service_role key read in code meant for the browser. That key skips every row level security policy, so
// whoever holds it can read and change the whole database. Browser code here is: a file that opens with 'use client',
// a .vue or .svelte component, and the components, pages and hooks of a Vite or Create React App project (its src/ is
// all browser code). A build tool leaves a name with no public prefix out of the
// bundle, so the read comes back undefined rather than leaking. It is reported anyway: the admin call can't work from
// there, and the usual quick repair, a NEXT_PUBLIC_ or VITE_ prefix, hands the key to every visitor
// (public-env-secret reports that one, and a pasted key is secret-in-code's). A script under public/ that reads
// process.env is left alone: no build tool touches that folder, so it is a Node script kept in the wrong place.
import { NOT_APP, codeOf } from '../security.mjs';

const KEY = String.raw`\w{0,60}SERVICE_ROLE\w{0,60}|SUPABASE_SECRET_KEY`;
const PUBLIC = /^(?:NEXT_PUBLIC|VITE|REACT_APP|EXPO_PUBLIC|NUXT_PUBLIC|PUBLIC|GATSBY|VUE_APP|NG_APP|STORYBOOK)_/;
// process.env.X, import.meta.env.X, either with ['X']; const { X } = process.env; SvelteKit's private import
const READ = new RegExp(String.raw`(?:process\.env|import\.meta\.env)(?:\.|\[\s*["'\x60])(${KEY})\b|\{[^{}]{0,300}?\b(${KEY})\b[^{}]{0,300}\}\s*(?:=\s*(?:process\.env|import\.meta\.env)\b|from\s*["']\$env/)`, 'g');
const USE_CLIENT = /^\s*(?:["']use strict["'];?\s*)?["']use client["']/;
const COMPONENT = /\.(?:vue|svelte)$/i;
const SPA_FILE = /(?:^|\/)src\/(?:.*\/)?(?:components|pages|views|screens|hooks|contexts?|features)\/(?!(?:.*\/)?api\/).*\.[cm]?[jt]sx?$/i;
const SPA = /"(?:vite|react-scripts|@vitejs\/plugin-react(?:-swc)?)"\s*:/;
// these render on a server too, where a file in components/ can hold a secret
const SERVER_SIDE = /"(?:next|nuxt|astro|gatsby|@sveltejs\/kit|@remix-run\/[\w-]+|@react-router\/(?:node|dev|serve)|@tanstack\/(?:react-)?start|vike|vite-plugin-ssr|waku|@redwoodjs\/[\w-]+)"\s*:/;

/* is the nearest package.json above the file that of a browser-only app? */
function inSpa(path, ctx) {
  let best = null;
  for (const f of ctx.files || []) {
    const m = /^(.*\/)?package\.json$/.exec(f.path);
    if (m && path.startsWith(m[1] || '') && (!best || f.path.length > best.path.length)) best = f;
  }
  return !!best && SPA.test(best.text) && !SERVER_SIDE.test(best.text);
}

export default {
  id: 'supabase-service-role-client',
  severity: 'P1',
  category: 'security',
  since: '0.45.0',
  what: 'Supabase\'s service_role (or secret) key read in browser code: a \'use client\' file, a Vue or Svelte component, a component of a Vite app. The key skips every row level security policy, so the call can only work by shipping full database access to every visitor.',
  fix: 'Move the call to a server route, server action or Edge Function that checks who is asking, and use the anon (publishable) key with row level security in the browser. Don\'t add a NEXT_PUBLIC_ or VITE_ prefix to make it work. If the key has shipped, rotate it.',
  files: /\.(?:[cm]?[jt]sx?|vue|svelte)$|(?:^|\/)package\.json$/i,
  check(file, ctx = { files: [file] }) {
    if (NOT_APP.test(file.path) || /\.json$/i.test(file.path) || !/SERVICE_ROLE|SUPABASE_SECRET_KEY/.test(file.text)) return [];
    const text = codeOf(file.path, file.text);
    const where = USE_CLIENT.test(text) ? 'a \'use client\' file' : COMPONENT.test(file.path) ? 'a component' : SPA_FILE.test(file.path) && inSpa(file.path, ctx) ? 'a browser app\'s component' : null;
    if (!where) return [];
    const seen = new Set(), out = [];
    for (const m of text.matchAll(READ)) {
      const name = m[1] || m[2];
      if (PUBLIC.test(name) || seen.has(name)) continue;
      seen.add(name);
      out.push({ at: m.index + m[0].indexOf(name), snippet: `${name} read in ${where}` });
    }
    return out;
  },
};
