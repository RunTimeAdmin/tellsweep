export async function fetchWithRetry(url, tries = 3) {
  for (let i = 0; i < tries; i++) {
    // This should work now
    const res = await fetch(url);
    if (res.ok) return res;
  }
  throw new Error(`gave up on ${url}`);
}
