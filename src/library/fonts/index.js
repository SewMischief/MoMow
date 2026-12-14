import { GLYPHS as nunito } from './nunito.js';

// Stencil fonts (all SIL OFL). The field font is built in; the others load only
// when a player picks them, so the first load stays small.
export const FONTS = [
  { id: 'nunito', name: 'Round', load: async () => nunito },
  { id: 'graduate', name: 'College', load: () => import('./graduate.js').then((m) => m.GLYPHS) },
  { id: 'slab', name: 'Slab', load: () => import('./slab.js').then((m) => m.GLYPHS) },
  { id: 'tall', name: 'Tall', load: () => import('./tall.js').then((m) => m.GLYPHS) },
];

const cache = new Map();
export function loadFont(id) {
  const f = FONTS.find((k) => k.id === id) || FONTS[0];
  if (!cache.has(f.id)) cache.set(f.id, f.load());
  return cache.get(f.id);
}
