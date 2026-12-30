// The picture you can share after a workout: your figure, what you trained, and three numbers. Drawn on this phone.
import { stage } from '../three/stage.js';

export async function shareCard({ word, title, stats, records }) {
  const W = 1080, H = 1350, c = document.createElement('canvas'), g = c.getContext('2d'), F = '"Archivo Variable"'; c.width = W; c.height = H;
  await Promise.all(['900 extra-condensed 200px', '700 40px'].map((f) => document.fonts.load(`${f} ${F}`))); await stage.load();
  const bg = g.createRadialGradient(W / 2, H * 0.4, 0, W / 2, H * 0.4, H * 0.72); bg.addColorStop(0, '#4a0d15'); bg.addColorStop(0.5, '#1d080b'); bg.addColorStop(1, '#070606'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.fillStyle = '#f8f3f1'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; const up = word.toUpperCase(); g.font = `900 extra-condensed 100px ${F}`; const wide = g.measureText(up).width, size = Math.min(460, (100 * (W - 90)) / wide); g.font = `900 extra-condensed ${size}px ${F}`; g.fillText(up, W / 2, 150 + size * 0.7);
  const x = stage.x, host = stage.host, view = stage.view; if (!host || !view) return null;
  x.stop(); x.setSize(W, H, 1); x.setInsets({ top: 40, bottom: 330 }); x._needsRender = true; x.update(0.001, 0.4); g.drawImage(stage.canvas, 0, 0, W, H); stage.resize(); x.start();
  const fade = g.createLinearGradient(0, H * 0.58, 0, H * 0.86); fade.addColorStop(0, 'rgba(7,6,6,0)'); fade.addColorStop(1, '#070606'); g.fillStyle = fade; g.fillRect(0, H * 0.58, W, H * 0.42);
  g.textAlign = 'left'; g.fillStyle = '#f8f3f1'; g.font = `900 extra-condensed 92px ${F}`; if (title.toUpperCase() !== up) g.fillText(title.toUpperCase(), 64, H - 232, W - 128);
  let at = 64; for (const [n, unit] of stats) { g.fillStyle = '#f8f3f1'; g.font = `800 condensed 78px ${F}`; g.fillText(String(n), at, H - 122); at += g.measureText(String(n)).width + 12; g.fillStyle = '#b8adab'; g.font = `600 34px ${F}`; g.fillText(unit, at, H - 122); at += g.measureText(unit).width + 46; }
  g.fillStyle = '#ff2232'; g.save(); g.translate(W - 128, H - 180); g.scale(2.5, 2.5); g.fill(new Path2D('M16 6 27 26h-6l-5-9.6L11 26H5z')); g.restore();
  if (records) { g.font = `700 34px ${F}`; g.fillStyle = '#ff6a73'; g.fillText(records === 1 ? '1 new record' : `${records} new records`, 64, H - 48); }
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.92)); return new File([blob], 'ascend-workout.jpg', { type: 'image/jpeg' });
}
