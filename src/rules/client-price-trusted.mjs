// A payment whose amount comes from the request: Stripe's paymentIntents.create, a Checkout line item's unit_amount,
// PayPal's purchase_units value, a Razorpay or Lemon Squeezy order, fed req.body.price or a total the browser sent.
// Anyone can open the dev tools and buy the $500 plan for 1 cent. The price has to be looked up on the server from
// the product or plan id. Only a payment call whose amount is read from the request is reported; a cart or order
// total computed elsewhere needs a person to trace (docs/security.md, the audit checklist).
import { NOT_APP, codeOf, calls, requestInput } from '../security.mjs';

// the provider calls that charge money, and the fields in them that set how much
const PAY_CALLS = String.raw`(?:[\w$.]*\.)?(?:paymentIntents|PaymentIntent|checkout\.sessions|checkout\.Session|charges|Charge|invoiceItems|InvoiceItem|prices|Price|orders|Order|transactions|createOrder|createCheckout|create_checkout_session|create_payment_intent)\.(?:create|Create)|createCheckout|createPaymentIntent|create_payment_intent`;
const AMOUNT = /\b(?:amount|unit_amount|unit_amount_decimal|price|total|value|custom_price)\b\s*[:=]\s*([^,\n}]+)|\b(amount|unit_amount|price|total)\s*(?=[,}\n])/g;

export default {
  id: 'client-price-trusted',
  severity: 'P1',
  category: 'security',
  since: '0.18.0',
  what: 'A payment (Stripe, PayPal, Razorpay and similar) whose amount or unit price is read from the request, so a buyer can change the price in the browser and pay whatever they like.',
  fix: 'Send only the product or price id and the quantity from the browser. Look the price up on the server (from your database, or a Stripe Price id) and compute the total there.',
  files: /\.(?:[cm]?[jt]sx?|py|php|rb)$/i,
  check(file) {
    if (NOT_APP.test(file.path)) return [];
    const text = codeOf(file.path, file.text);
    if (!/stripe|paypal|razorpay|lemonsqueezy|paddle|braintree|square|checkout|payment/i.test(text)) return [];
    const input = requestInput(text, { chosenFromServer: true }), out = [];
    for (const c of calls(text, PAY_CALLS)) {
      for (const m of c.args.matchAll(AMOUNT)) {
        const expr = m[1] ?? m[2];
        // a value looked up or computed on the server reads from it (product.price, PRICES[id]) and is left alone
        if (/\b(?:product|plan|item\.price_id|PRICES?|price_id|priceId|lookup|calculate|compute|get\w*Price|db\.|prisma\.|await\s+\w+\.find)/.test(expr)) continue;
        if (!input.re.test(expr)) continue;
        // a bare name (shorthand { amount }) has to be one destructured from the request
        if (m[2] && !input.names.has(m[2])) continue;
        out.push({ at: c.at, snippet: `${c.head.replace(/\s*\($/, '')}(... ${m[0].trim().slice(0, 60)} ...)` });
        break;
      }
    }
    return out;
  },
};
