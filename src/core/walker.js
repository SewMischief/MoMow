import { Group } from 'three';
import { painter, striper, sprayCan, mower } from '../library/models.js';

// The groundskeeper pushing a machine. Moves by a steer vector in world x,z,
// turns smoothly, swings legs while walking, and reports the nozzle position.
const SPEED = 2.2;          // yards per second at full stick
const TURN = 6;             // how fast the heading follows the stick (per second)
// Per tool: how far ahead of the walker's centre the paint lands, and where the
// painter stands (behind the line machine, or in the middle with a spray can).
const RIGS = {
  line: { nozzle: 0.35, back: 1.55, machine: 'striper' },
  mower: { nozzle: 0.35, back: 1.6, machine: 'mower' },
  hand: { nozzle: 0.75, back: 0, machine: null },
};

export function createWalker(stage, { x, z, dirX, dirZ }, paint = '#c8402e') {
  const root = new Group();
  const body = painter();
  const machine = striper(paint);
  const mowerModel = mower();
  const can = sprayCan();
  can.position.set(0.27, 1.24, -0.64); can.rotation.x = -0.5; // in the right hand, aimed down
  body.group.add(can);
  root.add(body.group, machine, mowerModel);
  stage.scene.add(root);
  let rig = RIGS.line;

  const state = { x, z, hx: dirX, hz: dirZ, speed: 0, phase: 0, bounds: null };
  const nozzle = { x: 0, z: 0 };

  function place() {
    root.position.set(state.x, 0, state.z);
    root.rotation.y = Math.atan2(-state.hx, -state.hz); // models face -z
    nozzle.x = state.x + state.hx * rig.nozzle;
    nozzle.z = state.z + state.hz * rig.nozzle;
  }
  function setTool(tool) {
    rig = RIGS[tool] || RIGS.hand;
    machine.visible = rig.machine === 'striper';
    mowerModel.visible = rig.machine === 'mower';
    can.visible = !rig.machine;
    body.group.position.z = rig.back;
    body.arms[1].rotation.x = rig.machine ? 0.95 : 1.35; // spray arm reaches forward
    place();
  }
  setTool('line');

  return {
    root, state, nozzle, setTool,
    // steer: world direction (sx, sz), length 0..1. pull: optional sideways correction in yards/s.
    update(dt, sx, sz, pullX = 0, pullZ = 0) {
      const amount = Math.min(1, Math.hypot(sx, sz));
      if (amount > 0.05) {
        const k = Math.min(1, TURN * dt);
        let hx = state.hx + (sx / amount - state.hx) * k, hz = state.hz + (sz / amount - state.hz) * k;
        const l = Math.hypot(hx, hz) || 1;
        state.hx = hx / l; state.hz = hz / l;
      }
      state.speed = amount * SPEED;
      state.x += state.hx * state.speed * dt + pullX * dt;
      state.z += state.hz * state.speed * dt + pullZ * dt;
      if (state.bounds) {
        const b = state.bounds;
        state.x = Math.min(b.x1, Math.max(b.x0, state.x));
        state.z = Math.min(b.z1, Math.max(b.z0, state.z));
      }
      // walk cycle
      state.phase += state.speed * dt * 3.2;
      const swing = Math.sin(state.phase) * 0.45 * Math.min(1, state.speed);
      body.legs[0].rotation.x = swing;
      body.legs[1].rotation.x = -swing;
      place();
    },
  };
}
