// Read-through cache: callers never see a miss.
export function get(store, key, load) {
  if (store.has(key)) return store.get(key);
  // On a miss, load it once and keep it.
  const value = load(key);
  store.set(key, value);
  return value;
}
