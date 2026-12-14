// The calm score at the end of a job: neatness (paint inside the guides),
// coverage (how much of the guides got painted), and straightness (how close
// line strokes stayed to the guide's centre). Each is 0..1 and gets 1 to 3 stars.
// Touch-up spray and the optional mower never lower the score.
const STRAIGHT_TOL = 0.12; // yards from the centre line

export const stars = (v) => (v >= 0.9 ? 3 : v >= 0.75 ? 2 : 1);

export function scoreJob({ painting, marks, segments }) {
  const coverage = marks.length ? marks.reduce((s, id) => s + Math.min(1, painting.progress(id)), 0) / marks.length : 1;
  const neatness = painting.neatness();
  let near = 0, all = 0;
  for (const { stroke } of painting.history) {
    if (stroke.tool !== 'line') continue;
    const p = stroke.points;
    for (let i = 0; i + 1 < p.length; i += 2) { all++; if (distance(segments, p[i], p[i + 1]) <= STRAIGHT_TOL) near++; }
  }
  const straightness = all ? near / all : 1;
  const total = (neatness + coverage + straightness) / 3;
  return { neatness, coverage, straightness, stars: stars(total) };
}

function distance(segments, x, z) {
  let best = Infinity;
  for (const [ax, az, bx, bz] of segments) {
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
    const t = l2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)) : 0;
    best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return best;
}
