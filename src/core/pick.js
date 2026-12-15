import { Raycaster, Vector2, Plane, Vector3 } from 'three';

// Screen point -> ground point (x, z) in yards, or null when looking at the sky.
const ray = new Raycaster(), ndc = new Vector2(), ground = new Plane(new Vector3(0, 1, 0), 0), hit = new Vector3();
export function groundPoint(stage, clientX, clientY) {
  const r = stage.renderer.domElement.getBoundingClientRect();
  ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, stage.camera);
  return ray.ray.intersectPlane(ground, hit) ? [hit.x, hit.z] : null;
}
