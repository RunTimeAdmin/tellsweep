// A marketing email template with no way to unsubscribe. CAN-SPAM requires every commercial email to carry a working
// opt-out (and the sender's postal address), and Gmail and Yahoo have required a one-click List-Unsubscribe header
// from bulk senders since February 2024. A template counts as marketing by its file name or folder (newsletter,
// campaign, promo, digest, announcement and the like); receipts, password resets and other transactional mail are
// exempt from the opt-out and are left alone. So is a template that pulls in a shared footer or layout, where the
// link usually lives.
import { NOT_APP } from '../compliance.mjs';

// in an email folder, or a template file named for email (a component named Newsletter*.tsx is usually a signup form)
const EMAIL_PLACE = /(?:^|\/)(?:e-?mails?|mails?|mailers?|newsletters?|campaigns?|broadcasts?)\/|(?:^|[/._-])(?:e-?mail|newsletter|campaign|digest)[^/]*\.(?:mjml|hbs|handlebars|ejs|njk|liquid|erb|pug|twig|jinja2?|j2|txt)$|(?:^|[/._-])e-?mail[^/]*\.html?$/i;
const MARKETING = /newsletter|marketing|campaign|promo|promotion|digest|announce|weekly|monthly|product[-_]?update|launch|sale|offer|drip|nurture|re-?engage|win-?back|broadcast/i;
const TRANSACTIONAL = /reset|verif|confirm|receipt|invoice|password|magic|otp|log-?in|sign-?in|sign-?up|welcome|order|ship|security|alert|notif|billing|payment|refund|2fa|mfa|invite/i;
// an opt-out, a merge tag for one, or a shared part where one usually lives
const OPT_OUT = /unsub|opt[\s_-]?out|preferences|List-Unsubscribe|\*\|UNSUB\|\*|asm_group/i;
const SHARED = /footer|layout|\{%-?\s*(?:extends|include)\b|\{\{>\s*\w|<%[-=]?\s*(?:include|render)\b|@include\b|@extends\b|mj-include/i;

export default {
  id: 'marketing-email-no-unsubscribe',
  severity: 'P2',
  category: 'compliance',
  since: '0.26.0',
  what: 'A marketing email template (newsletter, campaign, promo, digest) with no unsubscribe link. CAN-SPAM requires an opt-out and a postal address in every commercial email; Gmail and Yahoo also require a one-click List-Unsubscribe header from bulk senders.',
  fix: 'Add an unsubscribe link (your email provider\'s merge tag, or your own preferences page) and your postal address to the footer, send a List-Unsubscribe header, and honor opt-outs within 10 business days.',
  files: /\.(?:[cm]?[jt]sx?|html?|mjml|hbs|handlebars|ejs|njk|liquid|erb|pug|twig|jinja2?|j2|php|txt)$/i,
  check(file) {
    const path = file.path, name = path.split('/').pop();
    if (NOT_APP.test(path) || !EMAIL_PLACE.test(path)) return [];
    if (!MARKETING.test(path) || TRANSACTIONAL.test(name)) return [];
    // code next to the templates (a mailer class, a send script) holds no footer of its own: a code file has to carry
    // email markup (react-email or MJML components, or HTML tables) to be read as a template. A Blade view is a template
    if (/\.(?:[cm]?[jt]sx?|php)$/i.test(path) && !/\.blade\.php$/i.test(path) && !/<(?:Html|Body|Preview|Container|Section|mjml|mj-\w+|table|body)\b/.test(file.text)) return [];
    if (/<form\b|<input\b|onSubmit|useState\(/.test(file.text)) return []; // a signup form, not an email
    if (OPT_OUT.test(file.text) || SHARED.test(file.text)) return [];
    return [{ at: 0, snippet: `${name}: no unsubscribe link, merge tag or shared footer` }];
  },
};
