// The README an app builder wrote, never replaced: "Welcome to your Lovable project", a lovable.dev/projects/ link,
// v0's "Automatically synced with your v0.dev deployments" or "Continue building your app on v0.dev/chat/...".
// It tells a visitor how to edit the app in the builder, not what the app is. Code spans and blocks are skipped.
import { proseOf } from '../text.mjs';

const BOILER = /Welcome to your Lovable project|https?:\/\/lovable\.dev\/projects\/[\w-]+|Automatically synced with your \[?v0\.dev|v0\.dev\/chat\/(?:projects\/)?[\w-]+|(?:Built|Generated|Created) (?:with|by|using) \[?bolt\.new\]?(?:\([^)]*\))?\.?\s*$/gim;

export default {
  id: 'builder-readme',
  severity: 'P2',
  category: 'tool-files',
  since: '0.3.0',
  what: 'The README an AI app builder wrote, never replaced: "Welcome to your Lovable project", a lovable.dev/projects/ or v0.dev/chat/ link.',
  fix: 'Rewrite it: what the app is, how to run it, how to deploy it.',
  files: /(?:^|\/)README(?:\.[\w-]+)?\.(?:md|mdx|markdown)$/i,
  check: (file) => [...proseOf(file.text).matchAll(BOILER)].map((m) => ({ at: m.index, snippet: m[0].trim() })),
};
