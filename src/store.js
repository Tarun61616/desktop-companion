// Tiny localStorage wrapper. All app data lives under the "dc:" prefix.
const Store = {
  get(key, fallback) {
    try {
      const raw = localStorage.getItem('dc:' + key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    localStorage.setItem('dc:' + key, JSON.stringify(value));
  },
};

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}
