// Every check that reads one file at a time. To add one: write src/rules/<rule-id>.mjs (see CONTRIBUTING.md),
// import it here, and add it to the list. The order here is the order they run in; findings are sorted afterwards.
import chatPreamble from './chat-preamble.mjs';
import chatSignoff from './chat-signoff.mjs';
import aiSelfReference from './ai-self-reference.mjs';
import chatgptCitation from './chatgpt-citation.mjs';
import aiToolFile from './ai-tool-file.mjs';
import elidedCode from './elided-code.mjs';
import stubComment from './stub-comment.mjs';
import proseAiPhrases from './prose-ai-phrases.mjs';
import mdEmojiHeading from './md-emoji-heading.mjs';

export default [
  // left behind by AI tools
  chatPreamble,
  chatSignoff,
  aiSelfReference,
  chatgptCitation,
  aiToolFile,
  // code
  elidedCode,
  stubComment,
  // prose
  proseAiPhrases,
  mdEmojiHeading,
];
