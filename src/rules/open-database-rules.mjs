// Database or storage security rules that let anyone in. Firebase's "test mode" rules (allow read, write: if
// request.time < timestamp.date(...)), a write allowed "if true", an allow with no condition, or a Realtime Database
// ".write": true or a top-level ".read": true all let any visitor read or change data straight from the browser, with the key the page already
// ships. Reading public content with "if true" is a normal choice and is left alone.
import { balanced } from '../security.mjs';

const FILES = /(?:^|\/)(?:firestore|storage|database)[\w.-]*\.rules$|(?:^|\/)[\w.-]*\.rules$|(?:^|\/)database\.rules\.json$|(?:^|\/)firebase\.rules\.json$/i;

export default {
  id: 'open-database-rules',
  severity: 'P1',
  category: 'security',
  since: '0.16.0',
  what: 'Firebase security rules that let anyone write (if true, or no condition), or the test-mode rules that open the whole database until a date, including Realtime Database rules that only check the date, so any visitor can read or change the data from the browser.',
  fix: 'Write rules per collection that check request.auth (request.auth != null && request.auth.uid == userId), and test them in the Firebase emulator before you deploy.',
  files: FILES,
  check(file) {
    const text = file.text.replace(/\/\/[^\n]*/g, (c) => c.replace(/[^\n]/g, ' ')), out = [];
    if (/\.json$/i.test(file.path)) {
      for (const m of text.matchAll(/"\.write"\s*:\s*(?:true|"true")/g)) out.push({ at: m.index, snippet: m[0] });
      // Realtime Database's own test mode: ".read": "now < 1767225600000"
      for (const m of text.matchAll(/"\.(?:read|write)"\s*:\s*"\s*now\s*<=?\s*\d+\s*"/g)) out.push({ at: m.index, snippet: m[0] });
      // a read open at the top is the whole database; further down it is one public path, which can be a choice
      const top = /"rules"\s*:\s*\{/.exec(text), body = top && balanced(text, top.index + top[0].length - 1);
      if (body) {
        let depth = 0;
        for (const m of body.matchAll(/"(?:[^"\\]|\\.)*"|[{}]/g)) {
          if (m[0] === '{') depth++; else if (m[0] === '}') depth--;
          else if (depth === 1 && m[0] === '".read"' && /^\s*:\s*(?:true|"true")/.test(body.slice(m.index + 7))) out.push({ at: top.index + top[0].length - 1 + m.index, snippet: '".read": true for the whole database' });
        }
      }
      return out;
    }
    if (!/\bservice\s+(?:cloud\.firestore|firebase\.storage)|rules_version/.test(text)) return [];
    for (const m of text.matchAll(/\bif\s+request\.time\s*<\s*timestamp\.date\([^)]*\)/g)) out.push({ at: m.index, snippet: m[0] });
    for (const m of text.matchAll(/\ballow\s+([\w\s,]+?)\s*(?::\s*if\s+true\s*;|;)/g)) {
      const ops = m[1].split(/[\s,]+/).filter(Boolean);
      // "allow read: if true" on public content is a choice; anything that writes is not
      if (ops.some((op) => /^(?:write|create|update|delete)$/.test(op))) out.push({ at: m.index, snippet: m[0] });
      // read of everything at once: match /{document=**} { allow read: if true; }
      else if (/\{\s*\w+\s*=\s*\*\*\s*\}\s*\{[^}]*$/.test(text.slice(Math.max(0, m.index - 120), m.index))) out.push({ at: m.index, snippet: m[0] });
    }
    return out;
  },
};
