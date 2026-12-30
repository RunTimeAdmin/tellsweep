// The question --fix puts before it writes: yes or no, on the terminal it was started from.
import { createInterface } from 'node:readline';

/* is there a person to answer? The question goes to stderr, so a report sent down a pipe stays clean. Some CI systems
   attach a terminal that nobody watches, and a question there would hang the job, so CI (set by all the common ones)
   counts as nobody. */
export const someoneThere = ({ stdin = process.stdin, stderr = process.stderr, env = process.env } = {}) => !!(stdin.isTTY && stderr.isTTY) && !(env.CI && env.CI !== 'false');

/* asks, and returns true only for y or yes. Enter on its own, anything else, and a closed input (Ctrl-D) are a no. */
export function askYesNo(question, { input = process.stdin, output = process.stderr } = {}) {
  return new Promise((done) => {
    const rl = createInterface({ input, output });
    let answer = null;
    rl.on('SIGINT', () => { output.write('\nnothing changed\n'); process.exit(130); }); // Ctrl-C
    rl.on('close', () => { if (answer === null) output.write('\n'); done(/^\s*y(?:es)?\s*$/i.test(answer ?? '')); });
    rl.question(question, (a) => { answer = a; rl.close(); });
  });
}
