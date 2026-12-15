import { describe, it, expect } from 'vitest';
import { footballMarks } from '../../src/arenas/football/markings.js';
import { SUNDAY_SETUP } from '../../src/arenas/football/jobs.js';
import { GLYPHS } from '../../src/library/glyphs.js';
import { FIELD } from '../../src/arenas/football/dimensions.js';

const marks = footballMarks();

describe('football markings', () => {
  it('every job todo id exists', () => {
    const ids = new Set(marks.map((m) => m.id));
    for (const id of SUNDAY_SETUP.todo) expect(ids.has(id), id).toBe(true);
  });
  it('has 19 yard lines, 2 goal lines, and 2 x 80 hash marks', () => {
    expect(marks.filter((m) => m.id.startsWith('yard-')).length).toBe(19);
    expect(marks.filter((m) => m.id.startsWith('goal-')).length).toBe(2);
    expect(marks.filter((m) => m.id.startsWith('hash-')).length).toBe(160);
  });
  it('hash marks sit 70 ft 9 in from each sideline', () => {
    const h = marks.find((m) => m.id === 'hash-1' && m.z0 >= 0);
    expect(FIELD.width / 2 - h.z0).toBeCloseTo(FIELD.hash.fromSideline);
  });
  it('every text mark uses glyphs we have', () => {
    for (const m of marks.filter((k) => k.kind === 'text')) for (const ch of m.text) expect(GLYPHS[ch], ch).toBeTruthy();
  });
});
