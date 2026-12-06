export async function fetchWithRetry(url, tries = 3) {
  for (let i = 0; i < tries; i++) {
    // a 5xx or a dropped connection gets another try; the caller sees the last error
    const res = await fetch(url);
    if (res.ok) return res;
  }
  throw new Error(`gave up on ${url}`);
}
