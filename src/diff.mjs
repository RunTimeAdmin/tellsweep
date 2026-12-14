// A unified diff of two texts, for --fix --diff: what --fix changes (or would change, with --dry-run), shown the way
// git shows it, without running git (a folder that isn't a checkout gets one too).
//
// Lines are compared with Myers' algorithm (the one behind git diff), which finds the longest run of lines the two
// texts share. The work grows with the number of lines that differ, not the file's size, and --fix only removes a
// few lines, so this stays fast. Past MAX_EDITS differing lines it stops looking and shows the changed middle of
// the file as one block: still a correct diff, only a longer one.

const MAX_EDITS = 1000;

/* the lines of a text, and whether its last line ends in a newline */
function linesOf(text) {
  const lines = text.split('\n'), eol = lines[lines.length - 1] === '';
  if (eol) lines.pop();
  return { lines, eol };
}

/* [op, line] pairs turning a into b: ' ' kept, '-' removed, '+' added. null past maxEdits. */
function myers(a, b, maxEdits) {
  const n = a.length, m = b.length, max = Math.min(n + m, maxEdits), off = max + 1;
  const v = new Int32Array(2 * max + 3), trace = [];
  for (let d = 0; d <= max; d++) {
    trace.push(v.slice());
    for (let k = -d; k <= d; k += 2) {
      let x = k === -d || (k !== d && v[off + k - 1] < v[off + k + 1]) ? v[off + k + 1] : v[off + k - 1] + 1;
      let y = x - k;
      while (x < n && y < m && a[x] === b[y]) { x++; y++; }
      v[off + k] = x;
      if (x >= n && y >= m) return backtrack(a, b, trace, d, off);
    }
  }
  return null;
}

function backtrack(a, b, trace, dEnd, off) {
  const ops = [];
  let x = a.length, y = b.length;
  for (let d = dEnd; d > 0; d--) {
    const v = trace[d], k = x - y;
    const prevK = k === -d || (k !== d && v[off + k - 1] < v[off + k + 1]) ? k + 1 : k - 1;
    const px = v[off + prevK], py = px - prevK;
    while (x > px && y > py) ops.push([' ', a[--x]]), y--;
    if (x === px) ops.push(['+', b[--y]]);
    else ops.push(['-', a[--x]]);
  }
  while (x > 0) ops.push([' ', a[--x]]), y--;
  return ops.reverse();
}

/* every line's op, a to b. Lines shared at the start and the end are set aside first. */
function edits(a, b) {
  let pre = 0, post = 0;
  while (pre < a.length && pre < b.length && a[pre] === b[pre]) pre++;
  while (post < a.length - pre && post < b.length - pre && a[a.length - 1 - post] === b[b.length - 1 - post]) post++;
  const am = a.slice(pre, a.length - post), bm = b.slice(pre, b.length - post);
  const mid = myers(am, bm, MAX_EDITS) ?? [...am.map((l) => ['-', l]), ...bm.map((l) => ['+', l])];
  return [...a.slice(0, pre).map((l) => [' ', l]), ...mid, ...a.slice(a.length - post).map((l) => [' ', l])];
}

/* the unified diff from before to after, labelled with path, as { text, lines, truncated }: text is '' when nothing
   changed. maxLines caps the lines shown (the --- and +++ lines count); a cut diff ends with a line that says so. */
export function unifiedDiff(path, before, after, { context = 3, maxLines = 200 } = {}) {
  if (before === after) return { text: '', lines: 0, truncated: false };
  const A = linesOf(before), B = linesOf(after);
  // a last line that gains or loses its newline differs, as in git
  const a = A.lines.map((l, i) => (i === A.lines.length - 1 && !A.eol ? l + '\0' : l));
  const b = B.lines.map((l, i) => (i === B.lines.length - 1 && !B.eol ? l + '\0' : l));
  const ops = edits(a, b);
  const out = [`--- a/${path}`, `+++ b/${path}`];
  // hunks: runs of changes with up to `context` kept lines around them, joined when they come close
  const changed = ops.map((o, i) => (o[0] !== ' ' ? i : -1)).filter((i) => i >= 0);
  let i = 0;
  while (i < changed.length) {
    let start = Math.max(0, changed[i] - context), end = changed[i];
    while (i + 1 < changed.length && changed[i + 1] - end <= 2 * context) end = changed[++i];
    end = Math.min(ops.length - 1, end + context);
    i++;
    let aLine = 1, bLine = 1;
    for (let j = 0; j < start; j++) { if (ops[j][0] !== '+') aLine++; if (ops[j][0] !== '-') bLine++; }
    const hunk = ops.slice(start, end + 1);
    const aCount = hunk.filter((o) => o[0] !== '+').length, bCount = hunk.filter((o) => o[0] !== '-').length;
    const range = (from, count) => `${count === 0 ? from - 1 : from}${count === 1 ? '' : ',' + count}`;
    out.push(`@@ -${range(aLine, aCount)} +${range(bLine, bCount)} @@`);
    for (const [op, line] of hunk) {
      if (line.endsWith('\0')) out.push(op + line.slice(0, -1), '\\ No newline at end of file');
      else out.push(op + line);
    }
  }
  const truncated = out.length > maxLines;
  const shown = truncated ? [...out.slice(0, maxLines), `... diff truncated: ${out.length - maxLines} more lines`] : out;
  return { text: shown.join('\n') + '\n', lines: out.length, truncated };
}
