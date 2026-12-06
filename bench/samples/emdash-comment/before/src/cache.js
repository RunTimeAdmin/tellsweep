// Read-through cache — callers never see a miss.
export function get(store, key, load) {
  // Hit — return the stored value as is.
  if (store.has(key)) return store.get(key);
  // Miss — load it once and keep it.
  const value = load(key);
  store.set(key, value);
  return value;
}
