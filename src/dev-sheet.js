// Development only: every exercise at its start, middle and end, on one sheet. /sheet.html?ids=a,b&az=90
import { stage } from './three/stage.js';
import { MOVEMENTS } from './three/movements.js';
import { EXERCISES } from './data/exercises.js';
const q = new URLSearchParams(location.search), W = +(q.get('w') || 300), H = +(q.get('h') || 330);
const ids = q.get('ids')?.split(',') || Object.keys(MOVEMENTS), steps = (q.get('s') || '0,0.5,1').split(',').map(Number), cols = +(q.get('cols') || 2);
const host = document.createElement('div'); host.style.cssText = `width:${W}px;height:${H}px;position:fixed;left:-9999px`; document.body.append(host);
const out = document.createElement('canvas'); out.width = W * steps.length * cols; out.height = H * Math.ceil(ids.length / cols); document.body.append(out);
document.body.style.cssText = 'margin:0;background:#0a0909'; const g = out.getContext('2d');
stage.mount(host); await stage.load(); stage.x.stop(); await stage.x._ensureDeep();
stage.x.setSize(W, H, 1);
const info = {};
for (const [i, id] of ids.entries()) {
  await stage.exercise(id, EXERCISES[id], { animate: false });
  if (q.has('az')) stage.frame({ ...MOVEMENTS[id].cam, az: +q.get('az') }, 0);
  for (const [j, s] of steps.entries()) {
    const M = stage.solver.solve(MOVEMENTS[id].pose(s));
    info[`${id}@${s}`] = [M.miss, M.legMiss, M.pron].map((o) => o && Object.values(o).map((v) => +v.toFixed(3)));
    stage.x.driver.dirty = false; stage.x.driver.pose(s);
    stage.x._shared.pulse.value = 0.7; stage.x._needsRender = true; stage.x.update(0.001, 0.4);
    const x = ((i % cols) * steps.length + j) * W, y = Math.floor(i / cols) * H;
    g.drawImage(stage.canvas, x, y, W, H);
    if (!j) { g.fillStyle = '#fff'; g.font = '13px sans-serif'; g.fillText(id, x + 8, y + 18); }
  }
}
window.info = info; document.title = 'done';
// Thumbnails for the app: await window.thumbs(async (id, blob) => ...)
window.thumbs = async (save) => {
  const N = 360, c = document.createElement('canvas'); c.width = c.height = N; const k = c.getContext('2d');
  stage.host = null; stage.ro.disconnect(); stage.x.setSize(N, N, 2);
  for (const id of Object.keys(MOVEMENTS)) {
    await stage.exercise(id, EXERCISES[id], { animate: false }); stage.frame({ ...MOVEMENTS[id].cam, r: MOVEMENTS[id].cam.r * (+(q.get('k') || 0.68)) }, 0);
    stage.x.setInsets({}); stage.x.driver.dirty = false; stage.x.driver.pose(0.72); stage.x._shared.pulse.value = 0.8; stage.x._needsRender = true; stage.x.update(0.001, 0.4);
    const bg = k.createRadialGradient(N / 2, N * 0.45, 0, N / 2, N * 0.45, N * 0.7); bg.addColorStop(0, '#3a0f15'); bg.addColorStop(1, '#120a0b'); k.fillStyle = bg; k.fillRect(0, 0, N, N);
    k.drawImage(stage.canvas, 0, 0, N, N);
    await save(id, await new Promise((r) => c.toBlob(r, 'image/webp', 0.86)));
  }
};
