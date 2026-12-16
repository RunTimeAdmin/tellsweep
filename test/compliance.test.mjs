// The compliance rules (category 'compliance', --preset compliance, tellsweep audit --compliance): for each, what it
// catches and the near misses it leaves alone. Engineering triage, not legal advice.
// tellsweep-ok-file google-fonts-remote session-replay-unmasked marketing-email-no-unsubscribe: the tests feed these examples to the rules
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lintFiles, fileRules } from '../src/engine.mjs';
import { auditSheet, COMPLIANCE, COMPLIANCE_TITLE, COMPLIANCE_FOOTER } from '../src/audit.mjs';

const found = (files) => lintFiles(files, { rules: fileRules }).map((f) => f.id);
const has = (path, text, id) => { const f = found([{ path, text }]); assert.ok(f.includes(id), `expected ${id} in ${path}: ${JSON.stringify(text)}, got ${f.join(', ') || 'nothing'}`); };
const hasNot = (path, text, id) => assert.ok(!found([{ path, text }]).includes(id), `did not expect ${id} in ${path}: ${JSON.stringify(text)}`);

test('google-fonts-remote', () => {
  const id = 'google-fonts-remote';
  has('index.html', '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;700&display=swap">', id);
  has('src/styles.css', '@import url(https://fonts.googleapis.com/css2?family=Inter);\nbody { font-family: Inter; }', id);
  has('src/styles.scss', "@import url('https://fonts.googleapis.com/css2?family=Fraunces');", id);
  has('public/index.html', '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>', id);
  has('app/layout.tsx', 'export default function Root() {\n  return <html><head><link href="https://fonts.googleapis.com/css2?family=Geist" rel="stylesheet" /></head></html>;\n}', id);
  has('src/fonts.js', "WebFont.load({ google: { families: ['Droid Sans'] } });", id);
  assert.equal(lintFiles([{ path: 'index.html', text: '<link rel="preconnect" href="https://fonts.googleapis.com">\n<link rel="preconnect" href="https://fonts.gstatic.com">' }], { rules: fileRules }).filter((f) => f.id === id).length, 1); // once a file
  hasNot('app/layout.tsx', "import { Inter } from 'next/font/google';\nconst inter = Inter({ subsets: ['latin'] });", id); // self-hosted at build time
  hasNot('src/main.ts', "import '@fontsource/inter/400.css';", id);
  hasNot('next.config.js', "const csp = \"default-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com\";", id);
  hasNot('index.html', '<!-- <link href="https://fonts.googleapis.com/css2?family=Inter" rel="stylesheet"> -->', id);
  hasNot('src/styles.css', '/* was: @import url(https://fonts.googleapis.com/css2?family=Inter); */\n@font-face { font-family: Inter; src: url(/fonts/inter.woff2); }', id);
  hasNot('docs/fonts.html', '<link href="https://fonts.googleapis.com/css2?family=Inter" rel="stylesheet">', id); // docs show it on purpose
});

test('session-replay-unmasked', () => {
  const id = 'session-replay-unmasked';
  has('src/analytics.ts', "posthog.init(KEY, { session_recording: { maskAllInputs: false } });", id);
  has('src/sentry.client.ts', "Sentry.init({ dsn, integrations: [Sentry.replayIntegration({ maskAllText: false, blockAllMedia: false })] });", id);
  has('src/rum.js', "datadogRum.init({ applicationId, sessionReplaySampleRate: 100, defaultPrivacyLevel: 'allow' });", id);
  has('src/replay.js', "import Tracker from '@openreplay/tracker';\nconst tracker = new Tracker({ projectKey, defaultInputMode: 0 });", id);
  has('src/highlight.ts', "H.init('abc', { privacySetting: 'none' }); // highlight.run", id);
  has('src/logrocket.js', "import LogRocket from 'logrocket';\nLogRocket.init('app/id');", id);
  has('src/record.js', "import * as rrweb from 'rrweb';\nrrweb.record({ emit(event) { events.push(event); } });", id);
  hasNot('src/analytics.ts', "posthog.init(KEY, { session_recording: { maskAllInputs: true } });", id);
  hasNot('src/sentry.client.ts', "Sentry.init({ dsn, integrations: [Sentry.replayIntegration()] });", id); // masked by default
  hasNot('src/logrocket.js', "LogRocket.init('app/id', { dom: { inputSanitizer: true } });", id);
  hasNot('src/form.js', 'const opts = { maskAllInputs: false };', id); // no replay tool in the file
  hasNot('src/analytics.ts', "// posthog.init(KEY, { session_recording: { maskAllInputs: false } });", id);
  hasNot('test/replay.test.ts', "posthog.init(KEY, { session_recording: { maskAllInputs: false } });", id);
});

test('marketing-email-no-unsubscribe', () => {
  const id = 'marketing-email-no-unsubscribe';
  has('emails/weekly-digest.tsx', "import { Html, Body, Text } from '@react-email/components';\nexport default function WeeklyDigest() {\n  return <Html><Body><Text>Here is what shipped this week.</Text></Body></Html>;\n}", id);
  has('templates/email/promo.mjml', '<mjml><mj-body><mj-section><mj-text>20% off this weekend</mj-text></mj-section></mj-body></mjml>', id);
  has('resources/views/emails/newsletter.blade.php', '<table><tr><td>Our December newsletter</td></tr></table>', id);
  has('mailers/newsletter.hbs', '<p>Hi {{name}}, here is the news.</p>', id);
  hasNot('emails/weekly-digest.tsx', "import { Html, Body, Link } from '@react-email/components';\nexport default () => <Html><Body><Link href={unsubscribeUrl}>Unsubscribe</Link></Body></Html>;", id);
  hasNot('templates/email/promo.mjml', '<mjml><mj-body><mj-text>Sale</mj-text><mj-text><a href="*|UNSUB|*">Opt out</a></mj-text></mj-body></mjml>', id);
  hasNot('emails/newsletter.tsx', "import { Html, Body } from '@react-email/components';\nimport { Footer } from './components/Footer';\nexport default () => <Html><Body>News<Footer /></Body></Html>;", id); // a shared footer
  hasNot('mailers/newsletter.hbs', '{{> header}}<p>News</p>', id);
  hasNot('emails/password-reset.tsx', "import { Html, Body } from '@react-email/components';\nexport default () => <Html><Body>Reset your password</Body></Html>;", id); // transactional
  hasNot('emails/marketing/order-receipt.mjml', '<mjml><mj-body><mj-text>Thanks for your order</mj-text></mj-body></mjml>', id);
  hasNot('src/components/NewsletterForm.tsx', "export function NewsletterForm() { return <form onSubmit={go}><input type=\"email\" /></form>; }", id); // a signup form
  hasNot('app/Mail/WeeklyNewsletter.php', "<?php\nclass WeeklyNewsletter extends Mailable { public function build() { return $this->view('emails.newsletter'); } }", id); // the class, not the view
  hasNot('emails/send-newsletter.ts', "await resend.emails.send({ from, to, subject: 'News', react: WeeklyDigest() });", id);
});

test('compliance checklist: leads, the DMCA note and the closing lines', () => {
  const files = [
    { path: 'src/routes/upload.js', text: "app.post('/upload', upload.single('file'), (req, res) => res.json({ ok: true }));" },
    { path: 'src/routes/auth.js', text: "app.post('/signup', async (req, res) => { await createUser(req.body); });" },
    { path: 'src/checkout.js', text: "const session = await stripe.checkout.sessions.create({ mode: 'subscription', line_items });" },
    { path: 'src/Pricing.jsx', text: 'export default () => <div><p>$12</p><button>Start free trial</button></div>;' },
    { path: 'src/PricingOk.jsx', text: 'export default () => <div><p>$12 per month, renews until you cancel</p><button>Start free trial</button></div>;' },
    { path: 'src/analytics.js', text: "posthog.init(KEY, { api_host });" },
    { path: 'src/mail.js', text: "await resend.emails.send({ from, to, subject, html });" },
  ];
  const text = auditSheet([{ prefix: '.', files, findings: [] }], 8, fileRules, { list: COMPLIANCE, title: COMPLIANCE_TITLE, footer: COMPLIANCE_FOOTER }).join('\n');
  assert.match(text, /Compliance checklist[^\n]*not legal advice/);
  assert.match(text, /C1\. Google Fonts[^\n]*\[rules clean\]/);
  assert.match(text, /C2\. Session replay[^\n]*\n[^\n]*\n[^\n]*\n\s+read: src\/analytics\.js/);
  assert.match(text, /C3\. Marketing email[\s\S]*?read: src\/mail\.js/);
  assert.match(text, /C4\. Renewal terms[^\n]*\[by hand\]\n[^\n]*\n\s+read: src\/checkout\.js, src\/Pricing\.jsx\n/); // PricingOk.jsx states the terms
  assert.match(text, /C5\. Age at signup[\s\S]*?read: src\/routes\/auth\.js/);
  assert.match(text, /C6\. DMCA[\s\S]*?note: uploads come in, and no file here mentions DMCA[\s\S]*?read: src\/routes\/upload\.js/);
  assert.match(text, /ask a lawyer/);
  assert.doesNotMatch(text, /app security rules read it/); // the language note belongs to the security sheet
  const withPage = [...files, { path: 'src/pages/Dmca.jsx', text: 'export default () => <p>Our designated agent under the DMCA is...</p>;' }];
  assert.doesNotMatch(auditSheet([{ prefix: '.', files: withPage, findings: [] }], 8, fileRules, { list: COMPLIANCE }).join('\n'), /note: uploads come in/);
});
