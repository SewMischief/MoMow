// Runs one job: which task is current, how far along each task is, and when tasks
// finish. A task is done at 95% coverage. Tasks marked `always` never finish
// (free touch-ups). Pure logic: the HUD reads `tasks` and listens for events.
export const DONE_AT = 0.95;
export const TOOL_ACTION = { line: 'PAINT', stencil: 'PAINT', spray: 'SPRAY', mower: 'MOW' };

export function createJobRunner(job, progressOf, { available = () => true } = {}) {
  const tasks = job.tasks.map((t) => ({ ...t, progress: t.startDone ? 1 : 0, done: !!t.startDone }));
  let current = tasks.find((t) => !t.done && available(t)) || tasks[tasks.length - 1];

  function measure(t) {
    if (!t.marks.length) return 0;
    let sum = 0;
    for (const id of t.marks) sum += progressOf(id);
    return sum / t.marks.length;
  }

  return {
    tasks,
    get current() { return current; },
    get finished() { return tasks.every((t) => t.done || t.always); },
    select(id) {
      const t = tasks.find((k) => k.id === id);
      if (!t || t.done || !available(t)) return false;
      current = t;
      return true;
    },
    // Re-measure the current task. Returns 'done' the moment it completes.
    check() {
      const t = current;
      if (t.done || t.always) return null;
      t.progress = measure(t);
      if (t.progress < DONE_AT) return null;
      t.done = true; t.progress = 1;
      const next = tasks.find((k) => !k.done && !k.always && available(k)) || tasks.find((k) => k.always);
      if (next) current = next;
      return 'done';
    },
  };
}
