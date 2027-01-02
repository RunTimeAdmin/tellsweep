// A server-only secret given a name that ships it to the browser. Frontend build tools copy every variable with a
// public prefix (NEXT_PUBLIC_, VITE_, REACT_APP_, EXPO_PUBLIC_, PUBLIC_ and the like) into the JavaScript bundle, so
// VITE_OPENAI_API_KEY is readable by anyone who opens the page. Vite's define does the same for any name it is given:
// `'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY)` in vite.config writes the key into the bundle.
// Next.js does it for the names under `env` in next.config: those go into the bundle wherever the code names them.
// The value does not matter here, only the name, so .env.example and the code that reads the variable count too.
// Keys that are public by design (Stripe's publishable key, Supabase's anon key, a Firebase web config, maps keys)
// are left alone.
import { CODE } from '../text.mjs';
import { balanced, codeOf } from '../security.mjs';

const PREFIX = '(?:NEXT_PUBLIC|VITE|REACT_APP|EXPO_PUBLIC|NUXT_PUBLIC|PUBLIC|GATSBY|VUE_APP|NG_APP|STORYBOOK)_';
const PREFIXED = new RegExp(`^${PREFIX}`);
const SECRETISH = /SECRET|PRIVATE_?KEY|SERVICE_?ROLE|SERVICE_?KEY|DATABASE_?URL|DB_?(?:PASSWORD|URL)|PASSWORD|PASSWD|OPENAI|ANTHROPIC|CLAUDE|GEMINI|GROQ|MISTRAL|COHERE|REPLICATE|ELEVENLABS|DEEPSEEK|PERPLEXITY|OPENROUTER|XAI_API|RESEND|SENDGRID|MAILGUN|POSTMARK|TWILIO_AUTH|AWS_SECRET|ADMIN_?(?:KEY|TOKEN)|STRIPE_?SK|WEBHOOK_?SECRET|JWT_?(?:SECRET|KEY)/;
// public on purpose, or a setting about a secret rather than the secret
const FINE = /PUBLISHABLE|PUBLIC_?KEY|ANON|FIREBASE|_(?:URL|URI|ENDPOINT|BASE(?:_URL)?|HOST|MODEL|MODELS|ID|REGION|VERSION|ENABLED|PROVIDER|NAME|ORIGIN)$/;
const ENV = /(?:^|\/)\.env(?:\.[\w.-]+)?$/i;
const DEFINE = /["'`](?:import\.meta\.env|process\.env)\.([A-Z0-9_]+)["'`]\s*:\s*JSON\.stringify\(/g;
const NEXT_CONFIG = /(?:^|\/)next\.config\.[cm]?[jt]s$/i;
const NEXT_ENV = /(?:^|[\s,{])env\s*:\s*\{/;
const VITE_CONFIG = /(?:^|\/)vite\.config\.[cm]?[jt]s$/i;

const secret = (name) => !/FIREBASE|PUBLISHABLE|ANON/.test(name) && (/(?:DATABASE|DB)_?URL$/.test(name) || (SECRETISH.test(name) && !FINE.test(name)));
// keys that a page needs and the vendor restricts by site instead: maps, Firebase's web config, reCAPTCHA's site key
const BROWSER_KEY = /MAPS|MAPBOX|FIREBASE|RECAPTCHA|TURNSTILE|SITE_?KEY|ALGOLIA_SEARCH|POSTHOG|SENTRY/;

export default {
  id: 'public-env-secret',
  severity: 'P1',
  category: 'secrets',
  since: '0.15.0',
  what: 'A server-only secret (an AI provider key, a service-role key, a database URL, a password) named with a public prefix such as VITE_ or NEXT_PUBLIC_, or put into the bundle by Vite\'s define or next.config\'s env, so it ships to every visitor\'s browser.',
  fix: 'Rename it without the public prefix and call the API from a server route or function. If it has shipped, rotate the key.',
  files: new RegExp(`${ENV.source}|${CODE.source}`, 'i'),
  dotfiles: true,
  check(file) {
    if (/(?:^|\/)node_modules\//.test(file.path)) return [];
    const out = [], seen = new Set();
    const env = ENV.test(file.path);
    // in a .env file, the names being set; in code, the names being read
    const re = env ? new RegExp(`^[ \\t]*(?:export[ \\t]+)?(${PREFIX}[A-Z0-9_]+)[ \\t]*=`, 'gm')
      : new RegExp(`(?:import\\.meta\\.env|process\\.env)(?:\\.|\\[\\s*["'\`])(${PREFIX}[A-Z0-9_]+)`, 'g');
    for (const m of file.text.matchAll(re)) {
      if (seen.has(m[1]) || !secret(m[1].replace(new RegExp(`^${PREFIX}`), ''))) continue;
      seen.add(m[1]);
      out.push({ at: m.index + m[0].indexOf(m[1]), snippet: m[1] });
    }
    if (VITE_CONFIG.test(file.path)) for (const m of file.text.matchAll(DEFINE)) {
      if (seen.has(m[1]) || !(secret(m[1]) || (/API_?KEY$/.test(m[1]) && !BROWSER_KEY.test(m[1]) && !FINE.test(m[1])))) continue;
      seen.add(m[1]);
      out.push({ at: m.index, snippet: `vite.config define: ${m[1]}` });
    }
    if (NEXT_CONFIG.test(file.path)) {
      const text = codeOf(file.path, file.text), block = NEXT_ENV.exec(text);
      const open = block ? block.index + block[0].length - 1 : 0;
      for (const m of ((block && balanced(text, open)) || '').matchAll(/([A-Z][A-Z0-9_]*)["']?\s*:/g)) {
        if (seen.has(m[1]) || PREFIXED.test(m[1]) || !secret(m[1])) continue;
        seen.add(m[1]);
        out.push({ at: open + m.index, snippet: `next.config env: ${m[1]}` });
      }
    }
    return out;
  },
};
