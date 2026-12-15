// Guide assist: when the nozzle is near a guide line and heading roughly along it,
// gently pull it onto the line and line up the heading. Returns a correction.
const REACH = 0.75;                 // yards
const MAX_ANGLE = Math.cos(0.6);    // about 35 degrees
const PULL = 5;                     // yards per second per yard of error
const out = { pullX: 0, pullZ: 0, dirX: 0, dirZ: 0, on: false };

export function guideAssist(segments, nx, nz, hx, hz) {
  out.on = false; out.pullX = out.pullZ = 0;
  let best = REACH;
  for (let i = 0; i < segments.length; i++) {
    const [ax, az, bx, bz] = segments[i];
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
    const ux = dx / len, uz = dz / len;
    const along = (nx - ax) * ux + (nz - az) * uz;
    if (along < -0.3 || along > len + 0.3) continue;
    const dot = hx * ux + hz * uz;
    if (Math.abs(dot) < MAX_ANGLE) continue;
    const px = ax + ux * along, pz = az + uz * along;
    const err = Math.hypot(nx - px, nz - pz);
    if (err >= best) continue;
    best = err;
    out.on = true;
    out.pullX = (px - nx) * PULL; out.pullZ = (pz - nz) * PULL;
    const sign = dot < 0 ? -1 : 1;
    out.dirX = ux * sign; out.dirZ = uz * sign;
  }
  return out;
}
