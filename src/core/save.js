// One save slot per job, kept on the device (localStorage) as versioned JSON with
// a checksum. A broken, tampered, or unknown save is ignored (the job starts fresh).
export const SAVE_VERSION = 1;
const key = (jobId) => `momow.save.${jobId}`;

// Upgrades from older save versions: MIGRATE[n] turns version n into n + 1.
const MIGRATE = {};

// FNV-1a, 32 bit: cheap and good enough to catch damaged saves.
export function checksum(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16);
}

export function encode(state) {
  const body = JSON.stringify({ v: SAVE_VERSION, ...state });
  return JSON.stringify({ sum: checksum(body), body });
}

export function decode(text) {
  try {
    const { sum, body } = JSON.parse(text);
    if (typeof body !== 'string' || checksum(body) !== sum) return null;
    let s = JSON.parse(body);
    while (s.v < SAVE_VERSION && MIGRATE[s.v]) s = MIGRATE[s.v](s);
    return s.v === SAVE_VERSION ? s : null;
  } catch { return null; }
}

export function saveGame(jobId, state, store = globalThis.localStorage) {
  try { store.setItem(key(jobId), encode(state)); return true; } catch { return false; }
}
export function loadGame(jobId, store = globalThis.localStorage) {
  try { const t = store.getItem(key(jobId)); return t ? decode(t) : null; } catch { return null; }
}
export function clearGame(jobId, store = globalThis.localStorage) {
  try { store.removeItem(key(jobId)); } catch { /* private mode */ }
}
export { MIGRATE as _MIGRATE };
