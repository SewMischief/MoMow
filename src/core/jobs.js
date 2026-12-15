// Runs one job: which task is current, how far along each task is, and when tasks
// finish. A task is done at 95% coverage. Tasks marked `always` never finish
// (free touch-ups). Optional tasks (the mower) start hidden until the player adds
// them, and never count against finishing. Pure logic: the HUD reads `tasks`.
export const DONE_AT = 0.95;
export const TOOL_ACTION = { line: 'PAINT', stencil: 'PAINT', spray: 'SPRAY', mower: 'MOW' };

export function createJobRunner(job, progressOf, { available = () => true } = {}) {
  const tasks = job.tasks.map((t) => ({ ...t, progress: t.startDone ? 1 : 0, done: !!t.startDone, hidden: !!t.optional }));
  const open = (t) => !t.done && !t.hidden && available(t);
  let current = tasks.find(open) || tasks[tasks.length - 1];

  function measure(t) {
    if (!t.marks.length) return 0;
    let sum = 0;
    for (const id of t.marks) sum += progressOf(id);
    return sum / t.marks.length;
  }

  return {
    tasks,
    get current() { return current; },
    get finished() { return tasks.every((t) => t.done || t.always || t.optional); },
    // Put an optional task on the clipboard (it does not become current by itself).
    add(id) { const t = tasks.find((k) => k.id === id && k.optional); if (t) t.hidden = false; return !!t; },
    select(id) {
      const t = tasks.find((k) => k.id === id);
      if (!t || !open(t)) return false;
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
      const next = tasks.find((k) => open(k) && !k.always) || tasks.find((k) => k.always);
      if (next) current = next;
      return 'done';
    },
  };
}
