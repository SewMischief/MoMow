import { MathUtils } from 'three';

// Third-person follow camera: orbit (yaw, pitch) and zoom (yards across the view)
// around a target that trails the player with gentle lag.
export const ZOOM_MIN = 3, ZOOM_MAX = 30;      // yards across
const PITCH_MIN = MathUtils.degToRad(25), PITCH_MAX = MathUtils.degToRad(80);
const LAG = 4;                                  // follow speed (per second)

export function createFollowCamera(stage, { yaw = 0, pitch = 0.62, across = 18 } = {}) {
  const cam = stage.camera;
  const s = { yaw, pitch, across, tx: 0, tz: 0, ready: false };

  function distance() {
    const hfov = 2 * Math.atan(Math.tan(MathUtils.degToRad(cam.fov / 2)) * cam.aspect);
    return s.across / (2 * Math.tan(hfov / 2));
  }

  return {
    state: s,
    orbit(dYaw, dPitch) {
      s.yaw += dYaw;
      s.pitch = MathUtils.clamp(s.pitch + dPitch, PITCH_MIN, PITCH_MAX);
    },
    zoom(factor) { s.across = MathUtils.clamp(s.across * factor, ZOOM_MIN, ZOOM_MAX); },
    // Unit vectors for "screen up" and "screen right" on the ground, for camera-relative steering.
    forward() { return [-Math.sin(s.yaw), -Math.cos(s.yaw)]; },
    update(dt, x, z) {
      if (!s.ready) { s.tx = x; s.tz = z; s.ready = true; }
      const k = 1 - Math.exp(-LAG * dt);
      s.tx += (x - s.tx) * k; s.tz += (z - s.tz) * k;
      const d = distance(), h = Math.cos(s.pitch) * d;
      cam.position.set(s.tx + Math.sin(s.yaw) * h, Math.sin(s.pitch) * d + 0.4, s.tz + Math.cos(s.yaw) * h);
      cam.lookAt(s.tx, 0.4, s.tz);
      stage.focus(s.tx, s.tz);
    },
  };
}
