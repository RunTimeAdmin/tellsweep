// A webhook handler that acts on the event without checking its signature: code that reads a Stripe event
// (checkout.session.completed, invoice.paid ...), a GitHub delivery (X-GitHub-Event) or a Clerk/Svix event
// (user.created ...) from the request, in a project that never calls the provider's verify step. Without it anyone
// who finds the URL can post a fake "payment succeeded". When any file in the project verifies (constructEvent,
// webhooks.verify, an HMAC compare), the handler is assumed to go through it. A verify function that only returns
// true (`function verifyWebhookSignature() { return true; }`, a stand-in a model left for later) counts as none.
import { NOT_APP, codeOf, balanced } from '../security.mjs';

const PROVIDERS = [
  { name: 'Stripe', event: /['"](?:checkout\.session\.(?:completed|async_payment_succeeded)|payment_intent\.succeeded|invoice\.(?:paid|payment_succeeded)|customer\.subscription\.(?:created|updated|deleted))['"]/, verify: /constructEvent|construct_event|webhooks\.verify|verifyHeader|verify_header|stripe-signature|Stripe-Signature|HTTP_STRIPE_SIGNATURE|stripe_signature/i },
  { name: 'GitHub', event: /x-github-event|X-GitHub-Event|HTTP_X_GITHUB_EVENT/, verify: /x-hub-signature|X-Hub-Signature|HTTP_X_HUB_SIGNATURE|verifySignature|webhooks\.verify|\.verify\(|createHmac|hmac\.new|compare_digest|timingSafeEqual/ },
  { name: 'Lemon Squeezy', event: /['"](?:order_created|subscription_(?:created|updated|payment_success))['"]/, verify: /x-signature|X-Signature|createHmac|hmac\.new|timingSafeEqual|compare_digest|verifyWebhook|\.verify\(/ },
  { name: 'Paddle', event: /['"](?:transaction\.completed|transaction\.paid|subscription\.activated)['"]/, verify: /paddle-signature|Paddle-Signature|webhooks\.unmarshal|isSignatureValid|createHmac|hmac\.new|timingSafeEqual|compare_digest|\.verify\(/ },
  { name: 'Razorpay', event: /['"](?:payment\.captured|order\.paid)['"]/, verify: /x-razorpay-signature|X-Razorpay-Signature|validateWebhookSignature|verify_webhook_signature|createHmac|hmac\.new|timingSafeEqual|compare_digest/ },
  { name: 'PayPal', event: /['"](?:PAYMENT\.CAPTURE\.COMPLETED|CHECKOUT\.ORDER\.APPROVED|BILLING\.SUBSCRIPTION\.ACTIVATED)['"]/, verify: /verify-webhook-signature|verifyWebhookSignature|verify_webhook_signature|paypal-transmission-sig|PAYPAL-TRANSMISSION-SIG/i },
  { name: 'Shopify', event: /x-shopify-topic|X-Shopify-Topic|HTTP_X_SHOPIFY_TOPIC|['"]orders\/paid['"]/, verify: /x-shopify-hmac|X-Shopify-Hmac|HTTP_X_SHOPIFY_HMAC|validateHmac|webhooks\.validate|createHmac|hmac\.new|timingSafeEqual|compare_digest/ },
  { name: 'Clerk', event: /['"]user\.(?:created|updated|deleted)['"]|['"]session\.created['"]/, verify: /svix|verifyWebhook|Webhook\(|wh\.verify|\.verify\(/ },
];
// the handler reads the request
const READS = /req\.body|request\.json\(\)|await\s+req\.(?:json|text)\(\)|request\.body|request\.get_json|request\.data\b|await\s+request\.(?:json|text|body)\(\)|ctx\.request\.body|c\.req\.(?:json|text)\(\)|event\.body|\$_POST|php:\/\/input|json\.loads\(\s*request/;

const VERIFY_NAME = String.raw`verify\w*(?:Signature|Webhook|Hmac|Sig)\w*|verify_\w*(?:signature|webhook|hmac|sig)\w*`;
/* verify functions whose whole body is "return true" (console lines aside) */
function stubVerifiers(text) {
  const out = [], stub = (body) => /^\s*(?:return\s+)?true\s*;?\s*$/.test(body.replace(/console\.\w+\([^;\n]*\);?/g, '').replace(/^\{|\}$/g, ''));
  for (const m of text.matchAll(new RegExp(String.raw`(?:function\s+(${VERIFY_NAME})\s*\([^)]*\)[^{;]*|(?:const|let)\s+(${VERIFY_NAME})\s*=\s*(?:async\s*)?(?:\([^)]*\)|\w+)\s*(?::[^=]*)?=>\s*)(\{)?`, 'g'))) {
    const at = m.index + m[0].length;
    const body = m[3] ? balanced(text, at - 1) : (/^[^;\n]*/.exec(text.slice(at)) || [''])[0];
    if (body != null && stub(body)) out.push({ at: m.index, snippet: `${m[1] || m[2]} always returns true` });
  }
  for (const m of text.matchAll(new RegExp(String.raw`^([ \t]*)def\s+(${VERIFY_NAME})\s*\([^)]*\)[^:\n]*:\s*\n((?:\1[ \t]+[^\n]*\n?|[ \t]*\n)+)`, 'gm'))) {
    const body = m[3].split('\n').map((l) => l.trim()).filter((l) => l && !/^(?:print|logger\.\w+|logging\.\w+)\(/.test(l) && !/^["']{3}/.test(l));
    if (body.length === 1 && /^return\s+True$/.test(body[0])) out.push({ at: m.index, snippet: `${m[2]} always returns True` });
  }
  return out;
}

const cache = new WeakMap();
const projectText = (ctx) => {
  if (!cache.has(ctx)) cache.set(ctx, ctx.files.filter((f) => /\.(?:[cm]?[jt]sx?|py|php|rb|go)$/i.test(f.path)).map((f) => f.text).join('\n'));
  return cache.get(ctx);
};

export default {
  id: 'webhook-unverified',
  severity: 'P1',
  category: 'security',
  since: '0.16.0',
  what: 'A Stripe, GitHub, Clerk, Lemon Squeezy, Paddle, Razorpay, PayPal or Shopify webhook handler that acts on the event with no signature check anywhere in the project, or a verify function that only returns true, so anyone who finds the URL can send a fake event (a payment that never happened).',
  fix: 'Verify before acting: stripe.webhooks.constructEvent(rawBody, sig, secret), the X-Hub-Signature-256 HMAC for GitHub, svix\'s Webhook.verify for Clerk, the provider\'s HMAC header (X-Signature, Paddle-Signature, X-Razorpay-Signature, X-Shopify-Hmac-Sha256) or PayPal\'s verify-webhook-signature call for the rest. Read the raw body, not parsed JSON.',
  files: /\.(?:[cm]?[jt]sx?|py|php|rb|go)$/i,
  check(file, ctx = { files: [file] }) {
    if (NOT_APP.test(file.path)) return [];
    const text = codeOf(file.path, file.text), out = [];
    for (const s of stubVerifiers(text)) out.push(s);
    if (!READS.test(text)) return out;
    for (const p of PROVIDERS) {
      const m = p.event.exec(text);
      if (m && !p.verify.test(text) && !p.verify.test(projectText(ctx))) out.push({ at: m.index, snippet: `${p.name} webhook ${m[0]} with no signature check` });
    }
    return out;
  },
};
