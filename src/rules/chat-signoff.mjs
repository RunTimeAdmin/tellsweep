// The chatbot's closing line: an offer of more help, or a question back to the person who asked, and its
// "Great question!" opener. Phrases partly from soundshuman's chatbot-artifact pattern (MIT). "You're absolutely
// right" and a line that is nothing but "Want me to ...?" come from Humanizer's chatbot residue list (MIT); the
// "Want me to" line has to start with a capital and stand alone, so a CLI prompt such as "want me to do it for you
// [Y/n]?" is left alone. The apology for "the confusion" is the model owning up to a mistake mid-chat.
// tellsweep-ok-file chat-signoff: the pattern names the phrases on purpose
import { PROSE, CODE, wordsOf, hits, dropLines, onlyCommentLine, quoted, isTranscript } from '../text.mjs';

// a sentence that is a sign-off from its first word
const LEAD = /(?:I hope this helps|Hope this helps|I hope that helps|Let me know if you|Would you like me to|Shall I (?:also|go ahead|continue)|Is there anything else|(?:That['’]s an? )?(?:Great|Excellent|Good) (?:question|point)[!.]|Happy coding[!.]|You['’]re absolutely right\b|I apologi[sz]e for (?:the|any) (?:confusion|oversight|misunderstanding)|(?:My )?apologies for (?:the|any) confusion|Sorry for the confusion|Want me to [^\n?]{1,80}\?)/;
const SIGNOFF = /\b(?:I hope this helps|Hope this helps|I hope that helps|Let me know if you(?:'d| would)? (?:have any (?:other |more |further )?questions|need (?:any )?(?:more|further|anything|help)|want me to|would like (?:me to|any))|Would you like me to|Shall I (?:also|go ahead|continue)|Is there anything else (?:I can|you(?:'d| would) like)|(?:That['’]s an? )?(?:Great|Excellent|Good) (?:question|point)(?=[!.])|You['’]re absolutely right(?=[!.,:]| (?:that|about)\b)|I apologi[sz]e for (?:the|any) (?:confusion|oversight|misunderstanding)|(?:My )?apologies for (?:the|any) confusion|Sorry for the confusion)\b[^\n]{0,60}/gi;
// a line that holds only the offer, capital W: "Want me to pull the logs too?"
const OFFER = /^[ \t]*(?:(?:[-*>]|\/\/+|#+)[ \t]*)?Want me to [^\n?]{1,80}\?[ \t]*$/gm;

// The question closes a quotation that opened in an earlier paragraph, as a skill's script for the agent does:
// **Would you like me to plan the others too?**"
const closesQuote = (file, at) => PROSE.test(file.path) && /^[^"“”\n]{1,400}[?.!][*_]*["”][ \t]*$/.test(file.text.slice(at, (file.text.indexOf('\n', at) + 1 || file.text.length + 1) - 1).trimEnd());

export default {
  id: 'chat-signoff',
  severity: 'P1',
  category: 'chat',
  since: '0.1.0',
  what: 'A chatbot\'s sign-off or flattery left in the text ("I hope this helps", "Would you like me to...", "Great question!").',
  fix: 'Delete it.',
  files: new RegExp(`${PROSE.source}|${CODE.source}`, 'i'),
  // a sign-off in double quotes is being named ('Skip "Great question!"'), as in a prompt that forbids it
  check: (file) => {
    const w = wordsOf(file), found = [...hits(w, SIGNOFF), ...hits(w, OFFER)].filter((h) => !quoted(file.text, h.at, 1, 400) && !closesQuote(file, h.at)).sort((a, b) => a.at - b.at);
    return found.length && isTranscript(file) ? [] : found;
  },
  // debris: a line that holds nothing but sign-off sentences goes. A sign-off inside a real sentence or paragraph
  // is only reported, since cutting it could take something a person wrote.
  remove(file, keep) {
    const lines = [];
    for (const h of this.check(file)) {
      if (keep(h.at)) continue;
      // in code, a line that is only a comment: "* Hope this helps */ init();" ends a block comment and holds code
      if (CODE.test(file.path) && !onlyCommentLine(file.text, h.at)) continue;
      const a = file.text.lastIndexOf('\n', h.at - 1) + 1, e = file.text.indexOf('\n', h.at), b = e < 0 ? file.text.length : e;
      const body = file.text.slice(a, b).replace(/^\s*(?:\/\/+|#+|\*|--|>)?\s*/, '');
      const sentences = body.split(/(?<=[.!?])\s+/).filter(Boolean);
      if (sentences.length && sentences.every((x) => new RegExp(`^${LEAD.source}`, 'i').test(x))) lines.push(h.at);
    }
    return dropLines(file.text, [...new Set(lines)]);
  },
};
