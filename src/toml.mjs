// A small TOML reader, for the one TOML file the MCP rules need: Codex's .codex/config.toml. A line-by-line regex
// won't do there, because the same server can be written as a table, a dotted key or an inline table, with bare or
// quoted keys and four kinds of string. This reads all of TOML 1.0, and the newlines and trailing comma TOML 1.1
// allows in an inline table. Numbers and dates come back as the text they were written as, since no rule reads them.
// It throws on text that isn't TOML, as Codex does. A key given twice, which TOML forbids, keeps the last value.

const BARE = /[A-Za-z0-9_-]+/y;
const SPACE = /[ \t]*/y;
const BLANK = /(?:[ \t\r\n]+|#[^\n]*)*/y; // whitespace, newlines and comments
const SCALAR = /[^\s,\]}#=]+(?: \d{2}:[^\s,\]}#=]+)?/y; // a number, true, false, or a date with a space before its time
const ESCAPE = { b: '\b', t: '\t', n: '\n', f: '\f', r: '\r', e: '\u001b', '"': '"', '\\': '\\' };
const MAX_DEPTH = 100;

/* { data, at }: data is the file as plain objects and arrays; at(object) is where the key that made that table sits
   in the text, or null */
export function parseToml(text) {
  let i = text.startsWith('\ufeff') ? 1 : 0;
  const where = new WeakMap();
  const fail = (what) => { throw new SyntaxError(`TOML: ${what} at ${i}`); };
  const eat = (re) => { re.lastIndex = i; const m = re.exec(text); if (m) i = re.lastIndex; return m ? m[0] : null; };
  const isTable = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  const get = (t, k) => (Object.hasOwn(t, k) ? t[k] : undefined);
  // defineProperty, so a key called __proto__ is a key like any other
  const set = (t, k, value) => Object.defineProperty(t, k, { value, enumerable: true, configurable: true, writable: true });

  function escape() {
    const c = text[i++];
    if (Object.hasOwn(ESCAPE, c ?? '')) return ESCAPE[c];
    const n = { x: 2, u: 4, U: 8 }[c];
    const hex = n ? text.slice(i, i + n) : '';
    if (!n || hex.length !== n || /[^0-9a-fA-F]/.test(hex) || parseInt(hex, 16) > 0x10ffff) fail('a bad escape');
    i += n;
    return String.fromCodePoint(parseInt(hex, 16));
  }

  function string() {
    const q = text[i], basic = q === '"', long = text.startsWith(q.repeat(3), i);
    i += long ? 3 : 1;
    if (long) { if (text[i] === '\r') i++; if (text[i] === '\n') i++; }
    const parts = [];
    for (let from = i; ; ) {
      const c = text[i];
      if (c === undefined || (c === '\n' && !long)) fail('a string with no end');
      if (c === q && (!long || text.startsWith(q.repeat(3), i))) {
        // up to two quotes can sit right before the closing three
        if (long) for (let n = 0; n < 2 && text[i + 3] === q; n++) i++;
        parts.push(text.slice(from, i));
        i += long ? 3 : 1;
        return parts.join('');
      }
      if (c !== '\\' || !basic) { i++; continue; }
      parts.push(text.slice(from, i++));
      // a backslash at the end of a line joins it to the next text
      const join = long && /[ \t]*\r?\n\s*/y;
      if (!join || eat(join) === null) parts.push(escape());
      from = i;
    }
  }

  /* a, "b", 'c' in a."b".'c', each with where it starts */
  function keys() {
    const out = [];
    do {
      eat(SPACE);
      const at = i, c = text[i];
      const name = c === '"' || c === "'" ? string() : eat(BARE);
      if (name === null) fail('no key');
      out.push({ name, at });
      eat(SPACE);
    } while (text[i] === '.' && ++i);
    return out;
  }

  /* the table under a key, made if it isn't there; the last one of an array of tables */
  function child(table, { name, at }) {
    let t = get(table, name);
    if (Array.isArray(t)) t = t[t.length - 1];
    if (t === undefined) { t = {}; where.set(t, at); set(table, name, t); }
    if (!isTable(t)) fail(`${name} is not a table`);
    return t;
  }

  function pair(table, depth) {
    const path = keys(), last = path.pop();
    if (text[i++] !== '=') fail('no =');
    eat(SPACE);
    const v = value(depth);
    if (isTable(v)) where.set(v, last.at);
    set(path.reduce(child, table), last.name, v);
  }

  function value(depth) {
    if (depth > MAX_DEPTH) fail('too deep');
    const c = text[i];
    if (c === '"' || c === "'") return string();
    if (c === '[' || c === '{') {
      const list = c === '[', close = list ? ']' : '}', out = list ? [] : {};
      i++;
      for (eat(BLANK); text[i] !== close; eat(BLANK)) {
        if (list) out.push(value(depth + 1)); else pair(out, depth + 1);
        eat(BLANK);
        if (text[i] === ',') i++; else if (text[i] !== close) fail('no comma');
      }
      i++;
      return out;
    }
    const s = eat(SCALAR);
    if (s === null) fail('no value');
    return s === 'true' ? true : s === 'false' ? false : s;
  }

  const data = {};
  let table = data;
  for (eat(BLANK); i < text.length; eat(BLANK)) {
    if (text[i] === '[') {
      const array = text[i + 1] === '[';
      i += array ? 2 : 1;
      const path = keys(), last = path.pop();
      if (!text.startsWith(array ? ']]' : ']', i)) fail('a table header with no end');
      i += array ? 2 : 1;
      const parent = path.reduce(child, data);
      if (array) {
        if (!Array.isArray(get(parent, last.name))) set(parent, last.name, []);
        table = {};
        where.set(table, last.at);
        parent[last.name].push(table);
      } else table = child(parent, last);
    } else pair(table, 0);
    eat(SPACE);
    if (i < text.length && !/[\r\n#]/.test(text[i])) fail('more on the line');
  }
  return { data, at: (t) => where.get(t) ?? null };
}
