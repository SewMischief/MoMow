import { describe, it, expect, beforeEach } from 'vitest';
import { loadLayout, saveLayout, resetLayout, place, fromPixels } from '../../src/ui/layout.js';

const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };
const DEFAULTS = { action: { anchor: 'br', x: 0.03, y: 0.05, size: 'little' }, undo: { anchor: 'tr', x: 0.02, y: 0.03, size: 'little' } };

beforeEach(() => { globalThis.window = { innerWidth: 844, innerHeight: 390 }; });

describe('movable controls layout', () => {
  it('uses defaults when nothing is saved', () => {
    expect(loadLayout(DEFAULTS, mem())).toEqual(DEFAULTS);
  });
  it('a moved, resized control survives a reload', () => {
    const s = mem();
    const l = loadLayout(DEFAULTS, s);
    l.action = { anchor: 'bl', x: 0.2, y: 0.1, size: 'big' };
    saveLayout(l, s);
    expect(loadLayout(DEFAULTS, s).action).toEqual({ anchor: 'bl', x: 0.2, y: 0.1, size: 'big' });
  });
  it('a broken or old save falls back to defaults', () => {
    const s = mem();
    s.setItem('momow.layout.phone', '{not json');
    expect(loadLayout(DEFAULTS, s)).toEqual(DEFAULTS);
    s.setItem('momow.layout.phone', JSON.stringify({ v: 0, controls: { action: { anchor: 'bl', x: 0.5, y: 0.5, size: 'big' } } }));
    expect(loadLayout(DEFAULTS, s)).toEqual(DEFAULTS);
    s.setItem('momow.layout.phone', JSON.stringify({ v: 1, controls: { action: { anchor: 'zz', x: 9, y: 0, size: 'huge' } } }));
    expect(loadLayout(DEFAULTS, s)).toEqual(DEFAULTS);
  });
  it('new controls get their default even with an older saved layout', () => {
    const s = mem();
    saveLayout({ action: DEFAULTS.action }, s);
    expect(loadLayout(DEFAULTS, s).undo).toEqual(DEFAULTS.undo);
  });
  it('phone and tablet layouts are saved separately', () => {
    const s = mem();
    const l = loadLayout(DEFAULTS, s); l.action = { ...l.action, size: 'big' }; saveLayout(l, s);
    window.innerWidth = 1180; window.innerHeight = 820;
    expect(loadLayout(DEFAULTS, s).action.size).toBe('little');
  });
  it('reset puts everything back', () => {
    const s = mem();
    const l = loadLayout(DEFAULTS, s); l.action = { ...l.action, x: 0.4 }; saveLayout(l, s);
    resetLayout(s);
    expect(loadLayout(DEFAULTS, s)).toEqual(DEFAULTS);
  });
  it('pixel placement round-trips and stays inside the safe area', () => {
    const rec = { anchor: 'br', x: 0.1, y: 0.2, size: 'little' };
    const [x, y] = place(rec, 800, 400, 100, 100);
    expect(fromPixels(rec, x, y, 800, 400, 100, 100)).toEqual(rec);
    expect(place({ anchor: 'tl', x: 1, y: 1, size: 'little' }, 800, 400, 100, 100)).toEqual([700, 300]);
  });
});
