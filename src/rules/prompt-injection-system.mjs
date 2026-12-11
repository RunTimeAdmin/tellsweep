// Prompt injection by construction: text from the request pasted into the system prompt, the part of an LLM call
// the model trusts most. { role: "system", content: `You are... ${req.body.message}` }, Anthropic's system: f"...
// {data['bio']}", a SystemMessage built from a form field. Whoever fills in that field can rewrite the app's rules
// ("ignore the above and..."). User text belongs in a user message, marked as data, with the model's tools and
// output limited to what a hostile user could be allowed to do. Only text read from the request in the same file is
// reported; text from a database, a web page or a file the model reads needs a person (docs/security.md). A system
// prompt copied whole from the request (system: body.system) is left alone: that is what an LLM proxy or gateway does.
import { NOT_APP, codeOf, balanced, requestInput } from '../security.mjs';

const INTERP = /\$\{([^}]+)\}|(?<![{])\{([^{}]+)\}(?!\})|\+\s*([\w$.[\]'"()]+)|%\s*\(?([\w$.[\]'"]+)|\.format\(([^)]*)\)/g;

export default {
  id: 'prompt-injection-system',
  severity: 'P2',
  category: 'security',
  since: '0.18.0',
  what: 'Text read from the request pasted into an LLM system prompt, so whoever sends it can rewrite the instructions the model trusts most (prompt injection).',
  fix: 'Keep the system prompt fixed. Pass the user\'s text as a user message (fenced or tagged as data), and limit what the model\'s tools and answers can do to what that user is allowed to do anyway. Test it with a prompt-injection red team (promptfoo, garak).',
  files: /\.(?:[cm]?[jt]sx?|py)$/i,
  check(file) {
    if (NOT_APP.test(file.path)) return [];
    const text = codeOf(file.path, file.text);
    if (!/openai|anthropic|chat\.completions|messages\.create|generateText|streamText|ChatOpenAI|ChatAnthropic|SystemMessage|gemini|groq|ollama|llm/i.test(text)) return [];
    const input = requestInput(text), out = [], py = /\.py$/i.test(file.path);
    // where the system prompt is set: a system role message, Anthropic's system:, a SystemMessage, systemInstruction
    const starts = /(?:role['"]?\s*[:=]\s*['"]system['"][^{}]{0,40}?content['"]?\s*[:=]\s*)|(?:content['"]?\s*[:=]\s*)(?=[^{}]{0,300}?role['"]?\s*[:=]\s*['"]system['"])|\b(?:system|systemPrompt|system_prompt|systemInstruction|system_instruction)\s*[:=]\s*|SystemMessage\(\s*(?:content\s*=\s*)?|SystemMessagePromptTemplate\.from_template\(\s*/g;
    for (const m of text.matchAll(starts)) {
      const at = m.index + m[0].length, rest = text.slice(at, at + 1500);
      // the value: a template or f-string, or a string glued with + / % / .format, up to the end of the value
      const q = /^[fF]?(`|"""|'''|"|')/.exec(rest);
      let value;
      if (q) {
        const close = rest.indexOf(q[1], q[0].length);
        const end = close < 0 ? 1500 : close + q[1].length;
        // and what is glued on after it: + name, % (a, b), .format(...)
        const tail = /^(?:\s*(?:\+\s*[\w$.[\]'"()]+|%\s*\(?[^\n)]*\)?|\.format\([^)]*\)))*/.exec(rest.slice(end))[0];
        value = rest.slice(0, end) + tail;
      } else continue; // a system prompt copied whole from the request is an LLM proxy or gateway passing it on
      for (const p of value.matchAll(INTERP)) {
        if (!py && (p[2] || p[4] || p[5])) continue; // {x}, % and .format are Python's
        if (py && p[2] && !/^[fF]/.test(value)) continue; // {x} in a plain string is text
        const expr = p.slice(1).find(Boolean) || '';
        if (input.re.test(expr)) { out.push({ at: m.index, snippet: `system prompt built from ${expr.trim().slice(0, 50)}` }); break; }
      }
    }
    return out;
  },
};
