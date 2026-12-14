import {
  WebGLRenderer, Scene, PerspectiveCamera, Color, Fog, HemisphereLight, DirectionalLight,
  SphereGeometry, MeshBasicMaterial, Mesh, Float32BufferAttribute, BackSide,
  ACESFilmicToneMapping, PCFShadowMap, MathUtils,
} from 'three';
import { PALETTE } from '../library/palette.js';

const MAX_DPR = 2;
const SHADOW_SIZE = 2048;
const SHADOW_SPAN = 20; // half-width in yards (covers ~40 yd around the focus point)

// The stage owns the renderer, scene, camera, lights and the frame loop.
// It knows nothing about any sport.
export function createStage(canvas) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, stencil: true, powerPreference: 'high-performance' }) // stencil: masks stencil paint;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_DPR));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const scene = new Scene();
  scene.background = new Color(PALETTE.sky);
  scene.fog = new Fog(PALETTE.fog, 110, 300);

  const camera = new PerspectiveCamera(42, 1, 0.1, 400);

  scene.add(new HemisphereLight(PALETTE.hemiSky, PALETTE.hemiGround, 0.9));
  const sun = new DirectionalLight(PALETTE.sun, 3.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(SHADOW_SIZE, SHADOW_SIZE);
  Object.assign(sun.shadow.camera, { left: -SHADOW_SPAN, right: SHADOW_SPAN, top: SHADOW_SPAN, bottom: -SHADOW_SPAN, near: 1, far: 120 });
  sun.shadow.bias = -0.0004;
  scene.add(sun, sun.target);
  const sunOffset = [-22, 10, -6].map((v) => v * 2.5);

  scene.add(skyDome());

  // Keep the sun's shadow box centred on what the player is looking at.
  function focus(x, z) {
    sun.target.position.set(x, 0, z);
    sun.position.set(x + sunOffset[0], sunOffset[1], z + sunOffset[2]);
  }
  focus(0, 0);

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  const tickers = [];
  let last = 0;
  function frame(t) {
    const dt = Math.min((t - last) / 1000, 0.1);
    last = t;
    for (let i = 0; i < tickers.length; i++) tickers[i](dt);
    renderer.render(scene, camera);
  }
  renderer.setAnimationLoop(frame);

  return { renderer, scene, camera, focus, onTick: (fn) => tickers.push(fn) };
}

function skyDome() {
  const geo = new SphereGeometry(300, 24, 12);
  const pos = geo.attributes.position;
  const top = new Color(PALETTE.skyTop), bottom = new Color(PALETTE.sky), c = new Color();
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    c.copy(bottom).lerp(top, MathUtils.clamp(pos.getY(i) / 180, 0, 1));
    c.toArray(colors, i * 3);
  }
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return new Mesh(geo, new MeshBasicMaterial({ vertexColors: true, side: BackSide, fog: false, depthWrite: false }));
}
