import { FIELD, halfWidth as HW, goalX, endLineX } from './dimensions.js';

// Every painted marking on the football field, as plain data with an id.
// Jobs refer to these ids; the core draws them (and later uses them as paint targets).
// rect: x0,z0,x1,z1 in yards. text: centre x,z, height h, rot (0 = reads toward +x, letter tops toward -z).
const W = FIELD.minDrawWidth;
const lineW = (w) => Math.max(w, W);

export function footballMarks() {
  const m = [];
  const rect = (id, x0, z0, x1, z1, color = 'white') => m.push({ id, kind: 'rect', x0, z0, x1, z1, color });
  const B = FIELD.borderWidth;

  // Border outside the sidelines and end lines.
  rect('border-far', -endLineX - B, HW, endLineX + B, HW + B);
  rect('border-near', -endLineX - B, -HW - B, endLineX + B, -HW);
  rect('border-end-home', endLineX, -HW, endLineX + B, HW);
  rect('border-end-away', -endLineX - B, -HW, -endLineX, HW);

  // Goal lines and yard lines.
  for (const s of [1, -1]) {
    const gw = lineW(FIELD.goalLineWidth) / 2;
    rect(`goal-${s > 0 ? 'home' : 'away'}`, s * goalX - gw, -HW, s * goalX + gw, HW);
  }
  for (let x = -45; x <= 45; x += FIELD.yardLineEvery) {
    const w = lineW(FIELD.yardLineWidth) / 2;
    rect(`yard-${x}`, x - w, -HW, x + w, HW);
  }

  // Hash marks and sideline ticks every yard (skip the 5-yard lines).
  const { length: hl, width: hw, fromSideline, apart } = FIELD.hash;
  const t = FIELD.sidelineTick;
  for (let x = -49; x <= 49; x++) {
    if (x % 5 === 0) continue;
    const w = lineW(hw) / 2;
    for (const s of [1, -1]) {
      const hz = s * (apart / 2);
      rect(`hash-${x}`, x - w, hz - (s > 0 ? 0 : hl), x + w, hz + (s > 0 ? hl : 0));
      const ez = s * (HW - t.gap);
      rect(`tick-${x}`, x - w, ez, x + w, ez - s * t.length);
    }
  }

  // Yard numbers: bottoms 12 yd in from each sideline, tops toward the field centre.
  const N = FIELD.numbers;
  for (let x = -40; x <= 40; x += N.every) {
    const value = String(50 - Math.abs(x));
    for (const s of [1, -1]) {
      const zc = s * (HW - N.bottomFromSideline - N.height / 2);
      m.push({ id: `num-${x}-${s > 0 ? 'far' : 'near'}`, kind: 'text', text: value, x, z: zc, h: N.height, rot: s > 0 ? 0 : Math.PI, gap: 1.2, color: 'white' });
    }
  }

  // Home end zone lettering.
  m.push({ id: 'endzone-home', kind: 'text', text: 'OTTERS', x: (goalX + endLineX) / 2, z: 0, h: 5, rot: Math.PI / 2, gap: 0.5, color: 'red', outline: 'white', outlineW: 0.35 });

  return m;
}

// Pylons at the four corners of each end zone.
export const PYLONS = [goalX, endLineX].flatMap((x) => [[x, HW], [x, -HW], [-x, HW], [-x, -HW]]);
