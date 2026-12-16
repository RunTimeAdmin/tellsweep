// Helpers the compliance rules share (src/rules/ with category 'compliance'). These rules are off unless asked for,
// with --preset compliance or tellsweep audit --compliance. They point at code that often sits under a privacy or
// consumer-protection law (GDPR, California's wiretap and auto-renewal laws, CAN-SPAM). They are engineering triage:
// whether a law applies turns on facts a repository can't show, such as who the visitors are and where they live.
import { codeOf, NOT_APP } from './security.mjs';

export { NOT_APP };

const blank = (s) => s.replace(/[^\n]/g, ' ');

/* the text with comments blanked. HTML and CSS by hand: in CSS a // is not a comment, and an unquoted
   url(https://...) would lose its address to the shared comment reader */
export function uncommented(path, text) {
  if (/\.(?:html?|css|scss|sass|less)$/i.test(path)) return text.replace(/<!--[\s\S]*?(?:-->|$)|\/\*[\s\S]*?(?:\*\/|$)/g, blank);
  return codeOf(path, text);
}
