import { describe, it, expect } from 'vitest';
import { createJobRunner, DONE_AT } from '../../src/core/jobs.js';
import { SUNDAY_SETUP, todoMarks } from '../../src/arenas/football/jobs.js';
import { footballMarks } from '../../src/arenas/football/markings.js';

const fake = () => { const p = {}; return { p, of: (id) => p[id] || 0 }; };

describe('jobs', () => {
  it('Sunday Setup starts on the 5-yard line with goal line and hashes 1–4 done', () => {
    const f = fake(), job = createJobRunner(SUNDAY_SETUP, f.of);
    expect(job.current.id).toBe('yard-5');
    expect(job.tasks.filter((t) => t.done).map((t) => t.id)).toEqual(['goal-line', 'hashes-1-4']);
  });
  it('every task mark exists on the field', () => {
    const ids = new Set(footballMarks().map((m) => m.id));
    for (const id of SUNDAY_SETUP.tasks.filter((t) => t.tool !== 'mower').flatMap((t) => t.marks)) expect(ids.has(id), id).toBe(true);
  });
  it('a task completes at 95% and moves on to the next open task', () => {
    const f = fake(), job = createJobRunner(SUNDAY_SETUP, f.of);
    f.p['yard-45'] = DONE_AT - 0.01;
    expect(job.check()).toBeNull();
    f.p['yard-45'] = DONE_AT;
    expect(job.check()).toBe('done');
    expect(job.tasks.find((t) => t.id === 'yard-5').done).toBe(true);
    expect(job.current.id).toBe('hashes-6-9');
  });
  it('multi-mark tasks average their marks', () => {
    const f = fake(), job = createJobRunner(SUNDAY_SETUP, f.of);
    job.select('hashes-6-9');
    for (const id of job.current.marks.slice(0, 4)) f.p[id] = 1;
    job.check();
    expect(job.current.progress).toBeCloseTo(0.5);
  });
  it('touch-ups never complete, and the job is finished when the rest are', () => {
    const f = fake(), job = createJobRunner(SUNDAY_SETUP, f.of);
    for (const id of todoMarks(SUNDAY_SETUP)) f.p[id] = 1;
    for (const t of job.tasks) { if (job.select(t.id)) job.check(); }
    expect(job.finished).toBe(true);
    expect(job.current.id).toBe('touch-ups');
    expect(job.check()).toBeNull();
  });
  it('unavailable tasks cannot be picked', () => {
    const f = fake(), job = createJobRunner(SUNDAY_SETUP, f.of, { available: (t) => t.tool === 'line' || t.always });
    expect(job.select('otters')).toBe(false);
    expect(job.select('yard-10')).toBe(true);
  });
  it('the Mow task is hidden until added, and skipping it still finishes the job', () => {
    const f = fake(), job = createJobRunner(SUNDAY_SETUP, f.of);
    const mow = job.tasks.find((t) => t.id === 'mow');
    expect(mow.hidden).toBe(true);
    expect(job.select('mow')).toBe(false);
    expect(job.add('mow')).toBe(true);
    expect(job.select('mow')).toBe(true);
    f.p['@mow'] = 0.96;
    expect(job.check()).toBe('done');
    expect(job.current.id).toBe('yard-5');
    for (const t of job.tasks) if (t.id !== 'mow' && !t.always) t.done = true;
    const g = createJobRunner(SUNDAY_SETUP, f.of);
    for (const t of g.tasks) if (!t.optional && !t.always) t.done = true;
    expect(g.finished).toBe(true);
  });
});
