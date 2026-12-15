// Jobs are data. A job lists its tasks in order; each task names the tool it uses,
// the paint colour it wants, and the marking ids it covers.
const hashes = (a, b) => { const ids = []; for (let x = a; x >= b; x--) ids.push(`hash-${x}`, `tick-${x}`); return ids; };

export const SUNDAY_SETUP = {
  id: 'sunday-setup',
  name: 'Sunday Setup',
  // Work area for paint and coverage, in yards (the home 10 yards, end zone, and borders).
  area: { x0: 37, z0: -29, x1: 63, z1: 29, res: 16 },
  tasks: [
    // Optional: added by "Mow first" on the start card, or later from the clipboard.
    { id: 'mow', name: 'Mow the field', tool: 'mower', color: null, marks: ['@mow'], optional: true, region: { x0: 40, z0: -26.667, x1: 60, z1: 26.667 } },
    { id: 'goal-line', name: 'Goal line', tool: 'line', color: 'white', marks: ['goal-home'], startDone: true },
    { id: 'hashes-1-4', name: 'Hashes 1–4', tool: 'line', color: 'white', marks: hashes(49, 46), startDone: true },
    { id: 'yard-5', name: '5-yard line', tool: 'line', color: 'white', marks: ['yard-45'] },
    { id: 'hashes-6-9', name: 'Hashes 6–9', tool: 'line', color: 'white', marks: hashes(44, 41) },
    { id: 'yard-10', name: '10-yard line', tool: 'line', color: 'white', marks: ['yard-40'] },
    { id: 'tens', name: 'Both "10" numbers', tool: 'stencil', color: 'white', marks: ['num-40-near', 'num-40-far'] },
    { id: 'otters', name: 'End zone: OTTERS', tool: 'stencil', color: 'red', marks: ['endzone-home'] },
    { id: 'touch-ups', name: 'Touch-ups', tool: 'spray', color: 'white', marks: [], always: true },
  ],
};

// Marks still to paint when the job starts (everything in tasks not done at start).
export const todoMarks = (job) => job.tasks.filter((t) => !t.startDone && t.tool !== 'mower').flatMap((t) => t.marks);
