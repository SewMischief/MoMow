import { createGround } from '../../core/ground.js';
import { PALETTE } from '../../library/palette.js';
import { FIELD, halfWidth, endLineX } from './dimensions.js';

// Builds the football arena into the stage. Returns arena info the core can use.
export function buildFootball(stage) {
  const margin = FIELD.borderWidth + 4;
  const ground = createGround({
    x0: -endLineX - margin, x1: endLineX + margin,
    z0: -halfWidth - margin, z1: halfWidth + margin,
    stripe: 5, colorA: PALETTE.grassA, colorB: PALETTE.grassB, outside: PALETTE.grassOut,
  });
  stage.scene.add(...ground);

  return {
    // Approved review shot: behind and above the 5-yard line, end zone ahead-left.
    startView: { position: [37.4, 8, -7], target: [50.6, 0, 3.2] },
  };
}
