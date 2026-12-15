// Jobs refer to markings by id. A job lists which marks start done and which are tasks.
// (Task order, tools and completion come in the jobs milestone.)
export const SUNDAY_SETUP = {
  id: 'sunday-setup',
  name: 'Sunday Setup',
  // Work area for paint and coverage, in yards (the home 10 yards, end zone, and borders).
  area: { x0: 37, z0: -29, x1: 63, z1: 29, res: 16 },
  // Marks still to paint when the job starts.
  todo: ['yard-45', 'hash-44', 'hash-43', 'hash-42', 'hash-41', 'tick-44', 'tick-43', 'tick-42', 'tick-41', 'yard-40', 'num-40', 'endzone-home'],
};
