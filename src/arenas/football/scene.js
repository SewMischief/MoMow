import { createGround } from '../../core/ground.js';
import { createLean } from '../../core/lean.js';
import { buildMarkings } from '../../core/markings.js';
import { PALETTE, PAINTS } from '../../library/palette.js';
import { TEAMS } from '../../library/teams.js';
import { goalPost, cone, pylon, paintCan, stands, rng } from '../../library/models.js';
import { FIELD, halfWidth as HW, endLineX } from './dimensions.js';
import { footballMarks, PYLONS } from './markings.js';

// Builds the football arena into the stage.
// `guides` = ids of markings not painted yet (from the current job).
export function buildFootball(stage, { guides = new Set(), team = TEAMS.otters } = {}) {
  const add = (o, x = 0, y = 0, z = 0, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; stage.scene.add(o); return o; };
  const margin = FIELD.borderWidth + 4;

  const box = { x0: -endLineX - margin, x1: endLineX + margin, z0: -HW - margin, z1: HW + margin };
  const lean = createLean(box);
  lean.striped(5);
  stage.onTick(() => lean.flush());
  stage.scene.add(...createGround({ ...box, color: PALETTE.grass, outside: PALETTE.grassOut, lean }));
  stage.scene.add(...buildMarkings(footballMarks(), guides));

  for (const s of [1, -1]) add(goalPost(FIELD.goalPost), s * endLineX, 0, 0, s > 0 ? 0 : Math.PI);
  for (const [x, z] of PYLONS) add(pylon(), x, 0, z);

  const r = rng(7);
  for (const side of [1, -1]) add(stands({ x0: -70, x1: 70, d0: HW + 6, side, colors: team.crowd, rng: r }));

  // Props near the work area (home end).
  for (const [x, z] of [[51.5, 24], [37.5, 25], [47.8, -7.5]]) add(cone(), x, 0, z);
  const cans = [PAINTS.white, PAINTS.red, PAINTS.white, PAINTS.red, PAINTS.white];
  cans.forEach((c, i) => add(paintCan(c), 51.6 + Math.cos(i * 1.3) * 0.25, 0, 1 + Math.sin(i * 1.3) * 0.25));
  add(paintCan(PAINTS.navy), 51.6, 0.32, 1);

  return {
    lean,
    // Approved review shot: behind and above the 5-yard line, end zone ahead-left.
    startView: { position: [37.4, 8, -7], target: [50.6, 0, 3.2] },
    // Where the groundskeeper starts: on the 5-yard line near the near sideline, facing across the field (+z).
    startPose: { x: 45, z: -20, dirX: 0, dirZ: 1 },
  };
}
