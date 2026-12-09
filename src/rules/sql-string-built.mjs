// SQL built by pasting values into the query text, which is how SQL injection happens: a template literal or
// f-string with a ${value} or {value} in it, "..." + value, "..." % value, .format(value), or fmt.Sprintf with %s,
// handed to a database call or written as a query. Tagged templates (sql`...`, Prisma's $queryRaw`...`) and
// placeholders (?, $1, %s with the values passed apart) are the safe way and are left alone. Pieces that are almost
// always built from the code itself (a list of placeholders, column or table names, an ORDER BY) pass.
import { CODE } from '../text.mjs';
import { NOT_APP, codeOf } from '../security.mjs';

const SQL = /^\s*(?:SELECT\s[\s\S]*?\sFROM\s|INSERT\s+(?:OR\s+\w+\s+)?INTO\s|UPDATE\s+[\w."`\[\]]+\s+SET\s|DELETE\s+FROM\s|REPLACE\s+INTO\s)/i;
// what goes in a ${...} or {...} that is not a value someone typed
const STRUCTURE = /^(?:[\w.]*\.)?(?:placeholders?|params?Placeholders?|qs|marks|columns?|cols|col|fields?|field_?names?|keys|table(?:_?name)?|tbl|schema|sets?|set_?clause|clauses?|where\w*|conditions?|conds|filters?|joins?|order\w*|sort\w*|direction|dir|limit\w*|offset\w*|group\w*|fragment|sql\w*|query\w*|returning|on_?conflict|i|idx|index|n|len|length|count|placeholder_?str|values?_?placeholders?|update_?str|insert_?str|\w*(?:Clause|Sql|SQL|Columns|Placeholders)|\w*_(?:sql|clause|where|cols|columns|filters?|order|limit))$/;
const DB_CALL = /(?:\.|\b)(?:query|execute|executemany|exec|raw|run|all|get|prepare|unsafe|\$queryRawUnsafe|\$executeRawUnsafe|queryRawUnsafe|executeRawUnsafe|whereRaw|orderByRaw|havingRaw|selectRaw|text|Query|QueryRow|QueryContext|Exec|ExecContext|mysqli_query|pg_query)\s*\(\s*$/;

const VALUE_SLOT = /(?:[=<>]|\bIN\s*\(|\bLIKE|\bVALUES\s*\(|\bBETWEEN)\s*['"]?(?:%[sdr]|\{[\w.]*\})/i;
/* whether a ${...} or {...} at offset i of a query sits where a value goes (= x, > x, LIKE x, VALUES (x, 'y'), a
   quoted string), rather than where a table, a column list or a built-up clause goes */
const inValueSlot = (query, i) => /(?:[=<>]|\bLIKE|\bVALUES\s*\(|\bBETWEEN|\bAND)\s*['%]*$|'%?$/i.test(query.slice(Math.max(0, i - 40), i));
/* the pieces pasted in, and whether any is not plainly structure */
const valuesIn = (pieces) => pieces.map((p) => p.trim()).filter((p) => p && !/\.join\(|['"]\?['"]|placeholder/i.test(p) && !STRUCTURE.test(p.replace(/\(\)$/, '')) && !/^\d+$/.test(p) && !/^(?:[\w$]+\.)*_?[A-Z][A-Z0-9_]*$/.test(p)); // CONSTANTS are the code's own

export default {
  id: 'sql-string-built',
  severity: 'P1',
  category: 'security',
  since: '0.16.0',
  what: 'A SQL query built by pasting values into its text (a template literal, an f-string, + or %, .format, Sprintf) instead of passing them as parameters, the opening for SQL injection.',
  fix: 'Use placeholders and pass the values apart: db.query("SELECT * FROM users WHERE id = $1", [id]), cursor.execute("... WHERE id = %s", (id,)), or a tagged sql`...` template.',
  files: CODE,
  check(file) {
    if (NOT_APP.test(file.path) || /\.sql$/i.test(file.path)) return [];
    const text = codeOf(file.path, file.text), out = [], at = new Set();
    const add = (i, snippet) => { if (!at.has(i)) { at.add(i); out.push({ at: i, snippet }); } };
    // `SELECT ... ${x}` not tagged: the character before the backtick is not part of a name
    for (const m of text.matchAll(/(?<![\w$.)\]])`([^`]*)`/g)) {
      if (!SQL.test(m[1])) continue;
      const pieces = [...m[1].matchAll(/\$\{([^}]*)\}/g)].filter((x) => inValueSlot(m[1], x.index)).map((x) => x[1]);
      if (valuesIn(pieces).length) add(m.index, m[0].slice(0, 80));
    }
    // f"SELECT ... {x}" in Python
    for (const m of text.matchAll(/(?<![\w])[fF][rR]?("""|'''|"|')([\s\S]*?)\1/g)) {
      if (!SQL.test(m[2])) continue;
      const pieces = [...m[2].matchAll(/(?<!\{)\{([^{}:!]+)(?:[:!][^{}]*)?\}/g)].filter((x) => inValueSlot(m[2], x.index)).map((x) => x[1]);
      if (valuesIn(pieces).length) add(m.index, m[0].slice(0, 80));
    }
    // "SELECT ... '" + x   or   "SELECT ..." % x   or   "SELECT ...".format(x)   or   Sprintf("SELECT ... %s", x)
    for (const m of text.matchAll(/(["'])((?:(?!\1)[^\\\n]|\\.)*)\1(\s*(?:\+|%(?!\s*\()|\.format\s*\())/g)) {
      if (!SQL.test(m[2])) continue;
      // % and .format: only a placeholder where a value goes (= x, IN (x), LIKE x, VALUES (x)); FROM %s is a table name
      if (m[3].trim() !== '+' && !VALUE_SLOT.test(m[2])) continue;
      if (m[3].trim() === '+') {
        const next = /^\s*\+\s*([\w$.[\]()'"]+)/.exec(text.slice(m.index + m[0].length - m[3].length));
        if (!next || /^["']/.test(next[1]) || !valuesIn([next[1]]).length) continue;
      }
      add(m.index, m[0].slice(0, 80));
    }
    for (const m of text.matchAll(/\bSprintf\(\s*"((?:[^"\\]|\\.)*)"/g)) {
      if (SQL.test(m[1]) && /%[sv]/.test(m[1].replace(/'%[sv]%'/g, ''))) add(m.index, m[0].slice(0, 80));
    }
    // a PHP request variable inside the query text
    for (const m of text.matchAll(/(["'])(?:(?!\1)[^\\\n]|\\.)*\$_(?:GET|POST|REQUEST|COOKIE)\b(?:(?!\1)[^\\\n]|\\.)*\1/g)) {
      if (SQL.test(m[0].slice(1))) add(m.index, m[0].slice(0, 80));
    }
    // keep only queries that a database call takes or that are named like a query
    return out.filter((h) => {
      const before = text.slice(Math.max(0, h.at - 120), h.at).replace(/\bfmt\.$/, '');
      return DB_CALL.test(before) || /(?:sql|query|stmt|statement|q)\w*\s*[:=]\s*$/i.test(before) || /\b(?:sql|query|stmt)\w*\s*\+?=\s*$/i.test(before);
    });
  },
};
