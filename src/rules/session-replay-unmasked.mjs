// A session replay script set to record what people type. Replay tools (Hotjar, FullStory, LogRocket, Microsoft
// Clarity, PostHog, Sentry Replay, Datadog RUM, OpenReplay, Highlight, rrweb) rebuild a visitor's session from the
// page's DOM and events. California plaintiffs have sued site owners under the state wiretap law (CIPA, Penal Code
// 631) for exactly this; courts are split, and masked inputs plus consent first are the usual defense. Most of these
// tools mask inputs by default, so only settings that turn masking off are reported here: a default left in place
// becomes a lead in the compliance sheet, asking whether the script waits for consent.
import { NOT_APP, uncommented } from '../compliance.mjs';

const VENDOR = /hotjar|fullstory|logrocket|clarity|posthog|sentry|datadog|openreplay|highlight\.run|rrweb|mouseflow|smartlook/i;
// settings that record the text people type, or the page text around it
const UNMASK = [
  /\bmaskAllInputs\s*:\s*false\b/g, // PostHog session_recording, Sentry replay, rrweb
  /\bmaskAllText\s*:\s*false\b/g, // Sentry replay
  /\bmask_all_inputs\s*[:=]\s*(?:false|False)\b/g,
  /\bdefaultPrivacyLevel\s*:\s*['"`]allow['"`]/g, // Datadog RUM
  /\bdefaultInputMode\s*:\s*0\b/g, // OpenReplay: 0 is plain text
  /\bprivacySetting\s*:\s*['"`]none['"`]/g, // Highlight
  /\binputSanitizer\s*:\s*false\b/g, // LogRocket
];

export default {
  id: 'session-replay-unmasked',
  severity: 'P2',
  category: 'compliance',
  since: '0.26.0',
  what: 'A session replay tool (PostHog, Sentry Replay, Datadog RUM, LogRocket, rrweb and the like) set to record what visitors type. California suits under the state wiretap law (CIPA) target replay that captures input without consent.',
  fix: 'Turn input masking back on (maskAllInputs: true, defaultPrivacyLevel: \'mask-user-input\', LogRocket dom.inputSanitizer: true), and start the recorder only after the visitor agrees in your consent banner.',
  files: /\.(?:html?|[cm]?[jt]sx?|vue|svelte|astro|py|php|erb|hbs|ejs)$/i,
  check(file) {
    if (NOT_APP.test(file.path) || !VENDOR.test(file.text)) return [];
    const text = uncommented(file.path, file.text), out = [];
    for (const re of UNMASK) for (const m of text.matchAll(re)) out.push({ at: m.index, snippet: m[0] });
    // LogRocket records inputs (all but passwords) unless dom.inputSanitizer is true; rrweb records them unless
    // maskAllInputs is true
    if (!out.length) {
      const lr = /\bLogRocket\.init\s*\(/.exec(text);
      if (lr && !/\binputSanitizer\s*:\s*true\b/.test(text)) out.push({ at: lr.index, snippet: 'LogRocket.init(...) with no dom: { inputSanitizer: true }' });
      const rr = /\b(?:rrweb\.)?record\s*\(\s*\{[^}]*\bemit\b/.exec(text);
      if (rr && /\brrweb\b/.test(text) && !/\bmaskAllInputs\s*:\s*true\b/.test(text)) out.push({ at: rr.index, snippet: 'rrweb record({ emit ... }) with no maskAllInputs: true' });
    }
    return out.sort((a, b) => a.at - b.at).slice(0, 3);
  },
};
