// Tiny on-screen meter, shown only with ?stats in the URL: fps, worst frame, draw calls.
export function maybeStats(stage) {
  if (!location.search.includes('stats')) return;
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;left:env(safe-area-inset-left);top:0;z-index:9;font:12px monospace;background:#0008;color:#fff;padding:2px 6px;pointer-events:none';
  document.body.appendChild(el);
  let frames = 0, time = 0, worst = 0;
  stage.onTick((dt) => {
    frames++; time += dt; worst = Math.max(worst, dt);
    if (time >= 1) {
      const info = stage.renderer.info.render;
      el.textContent = `${Math.round(frames / time)} fps · worst ${Math.round(worst * 1000)} ms · ${info.calls} draws · ${Math.round(info.triangles / 1000)}k tris`;
      frames = 0; time = 0; worst = 0;
    }
  });
}
