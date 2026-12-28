// One shared 3D stage. Screens borrow its canvas, so the model loads once and moves between them.
import * as THREE from 'three';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { MuscleExplorer } from './engine/index.js';
import { PoseSolver, sampleCurve } from './solver.js';
import { MOVEMENTS } from './movements.js';
import { Kit } from './kit.js';
import { createHead } from './head.js';
import { asset } from '../api.js';
import { AREAS, DEFAULT_GOAL } from '../data/plan.js';

const THEME = { primary: '#ff1a28', secondary: '#ff8a4c', stabilizer: '#7d7d88', deep: '#ff8a4c', selected: '#ffffff', hover: '#ffffff', rim: '#ff3a44' };
const RAD = Math.PI / 180;
/** The demo figure is an athlete, not a skeleton with straps: part of the goal muscle is always on it. */
const ATHLETE = new Map(Object.entries(AREAS).flatMap(([id, a]) => a.muscles.map((m) => [m, a.grow * Math.max(0.35, DEFAULT_GOAL[id]) * 0.7])));

class Driver {
  constructor(id, move, solver, kit, onFrame) {
    Object.assign(this, { id, move, solver, onFrame, time: 0, speed: 1, playing: true, phase: null, dirty: true });
    this.duration = move.curve.at(-1)[0];
    this.follow = kit ? move.build(kit) : () => {};
  }
  update(dt) {
    if (this.playing) this.time = (this.time + dt * this.speed) % this.duration;
    else if (!this.dirty) return false;
    this.dirty = false;
    const { s, phase } = sampleCurve(this.move.curve, this.time);
    this.phase = phase;
    this.pose(s);
    return true;
  }
  pose(s) {
    const M = this.solver.solve(this.move.pose(s));
    this.solver.apply(M);
    this.follow({ grips: M.grips, s, M });
  }
}

export class Stage {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'stage-canvas';
    this.canvas.setAttribute('role', 'img');
    this.job = 0; this.progress = 0;
  }
  load() {
    return (this.ready ||= (async () => {
      const muscles = await (await fetch(asset('/anatomy/muscles.json'))).json();
      const ex = await (await fetch(asset('/anatomy/exercises.json'))).json();
      const x = (this.x = new MuscleExplorer({ canvas: this.canvas, data: { muscles, exercises: ex, clips: [] }, theme: THEME,
        assets: { baseUrl: asset('/anatomy/'), lod: 'high', meshoptDecoder: MeshoptDecoder } }));
      x.on('progress', (p) => { this.progress = Math.min(1, p.loaded / (p.total || 5e6)); });
      this.muscles = new Map(muscles.muscles.map((m) => [m.id, m]));
      await x.load();
      let skinned; x.model.traverse((n) => { if (n.isSkinnedMesh && !skinned) skinned = n; });
      x.scene.updateMatrixWorld(true); const hb = x._bones.get('Head'); createHead(hb, hb.getWorldPosition(new THREE.Vector3()));
      this.solver = new PoseSolver(skinned.skeleton);
      // floor: a dark platform with a thin lit edge
      const floor = new THREE.Group();
      const disc = new THREE.Mesh(new THREE.CircleGeometry(1.5, 96), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: radial() }));
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.36, 1.366, 128), new THREE.MeshBasicMaterial({ color: 0xff1a28, transparent: true, opacity: 0.55, depthWrite: false }));
      const shade = new THREE.Mesh(new THREE.CircleGeometry(1.5, 64), new THREE.ShadowMaterial({ opacity: 0.6, depthWrite: false })); shade.receiveShadow = true; shade.position.z = 0.003; shade.renderOrder = -1;
      floor.add(disc, ring, shade); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.004; floor.renderOrder = -2; disc.renderOrder = -3; ring.renderOrder = -2;
      x.scene.add(floor);
      this.floor = floor;
      this._input(); this._tune();
      // phones drop the 3D picture of an app in the background: draw it again on return
      const again = () => { if (!document.hidden && this.host) { x._needsRender = true; this.resize(); x.start(); } };
      this.canvas.addEventListener('webglcontextrestored', again); document.addEventListener('visibilitychange', again);
      return this;
    })().catch((e) => { this.ready = null; throw e; }));      // let the next screen try again
  }
  mount(el) {
    this.host = el;
    el.appendChild(this.canvas);
    this.ro?.disconnect();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(el);
    this.load().then(() => { if (this.host === el) { this.resize(); this.x.start(); } }, () => {});
  }
  unmount(el) { if (this.host === el) { this.ro?.disconnect(); this.x?.stop(); this.host = null; this.canvas.remove(); } }
  resize() {
    const w = this.host?.clientWidth, h = this.host?.clientHeight;
    if (this.x && w && h) { this.x.setSize(w, h, devicePixelRatio); if (this.view) this.frame(this.view, 0); }
  }
  _clear() {
    this.kit?.dispose(); this.kit = null;
    this.x.driver = null; this.grow(ATHLETE); this.x.rig.autoRotate = 0;
    this.solver.apply(this.solver.solve({}));
  }
  frame(view, time = 0.7) {
    const { az, pol, r, at } = view, x = this.x;
    this.view = view;
    const target = new THREE.Vector3(at[0], at[2], -at[1]);
        x._userMovedCamera = true;           // framing is ours, not the engine's
    x.setInsets({ bottom: this.kit ? Math.min(130, x._size.h * 0.3) : this.host?.classList.contains('hero') ? Math.min(150, x._size.h * 0.26) : 0 });      // room for the player controls
    const distance = x._fit(r);
    x.rig.maxDistance = distance * 2;
    x.rig.animateTo({ target, distance, azimuth: az * RAD, polar: pol * RAD }, time);
    x._needsRender = true;
  }
  /** Play an exercise. `highlight` = {primary: [ids], secondary: [ids]}. */
  async exercise(id, highlight, { camera = true, animate = true } = {}) {
    const job = ++this.job; await this.load(); if (job !== this.job) return;
    this._clear();
    const move = MOVEMENTS[id];
    this.kit = new Kit();
    this.x.scene.add(this.kit.root);
    this.x.driver = new Driver(id, move, this.solver, this.kit);
    if (!animate) this.x.driver.playing = false;
    this.home = move.cam;
    this.highlight(highlight);
    if (camera) this.frame(move.cam, 0);
  }
  /** Standing figure with muscles lit. growth: Map(muscle id -> metres) for the goal body. */
  async body({ highlight, growth = ATHLETE, spin = 0, view = { az: 24, pol: 84, r: 0.96, at: [0, -0.03, 0.88] }, time = 0 }) {
    const job = ++this.job; await this.load(); if (job !== this.job) return;
    this._clear();
    this.grow(growth);
    this.solver.apply(this.solver.solve({ arms: { wrist: [0.15, -0.1, -0.49], pole: [0.4, 1, 0], pron: 1.1, grip: 0.35 }, legs: { ankle: [0.13, -0.08, 0.063], pole: [0.15, -1, 0], footAbs: [0, 0.2], toeAbs: true }, hips: { d: [0, 0, -0.006] } }));
    this.home = view;
    this.highlight(highlight);
    this.x.rig.autoRotate = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : spin;
    this.frame(view, time);
  }
  /** Slow phone? Drop resolution first, then shadows, until it runs smoothly. */
  _tune() {
    let last = 0, n = 0, sum = 0, step = 0;
    this.x.o.onAfterRender = () => {
      const now = performance.now(), dt = now - last; last = now;
      if (dt > 120 || step > 1) return;
      sum += dt; if (++n < 50) return;
      const avg = sum / n; n = sum = 0;
      if (avg < 30) return;
      if (step++ === 0) this.x.o.maxPixelRatio = 1.5; else { this.x.keyLight.castShadow = false; this.x.o.maxPixelRatio = 1.25; }
      this.resize();
    };
  }
  grow(growth) {
    if (!growth) this.x.growth = null;
    else { const m = new Map(); growth.forEach((v, id) => { for (const s of ['', '_left', '_right']) m.set(id + s, v); }); this.x.growth = m; }
    this.x._needsRender = true;
  }
  highlight({ primary = [], secondary = [] } = {}) {
    const map = {};
    const has = (id) => this.muscles.has(id);
    secondary.filter(has).forEach((m) => { map[m] = 'secondary'; }); primary.filter(has).forEach((m) => { map[m] = 'primary'; });
    this.x.highlightMuscles(map);
  }
  play(on) { const d = this.x?.driver; if (d) { d.playing = on; d.dirty = true; } }
  seek(f) { const d = this.x?.driver; if (d) { d.time = Math.min(f, 0.999) * d.duration; d.dirty = true; } }
  speed(v) { if (this.x?.driver) this.x.driver.speed = v; }
  look(az) { this.frame({ ...this.home, az: az === null ? this.home.az : az, pol: az === null ? this.home.pol : 80 }); }
  on(ev, cb) { let off = () => {}, dead = false; this.load().then(() => { if (!dead) off = this.x.on(ev, cb); }); return () => { dead = true; off(); }; }
  nameOf(node) { const m = this.muscles.get(node) || this.muscles.get(node.replace(/_(left|right)$/, '')); return m; }

  _input() {
    const c = this.canvas, pts = new Map(); let gap = 0, moved = 0;
    const rig = () => this.x.rig;
    c.addEventListener('pointerdown', (e) => { c.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; gap = 0; rig().interacting = true; rig().autoRotate = 0; });
    c.addEventListener('pointermove', (e) => {
      const p = pts.get(e.pointerId); if (!p) return;
      const dx = e.clientX - p[0], dy = e.clientY - p[1];
      pts.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy);
      if (pts.size === 1) rig().rotate(-dx * 0.008, this.touchScroll && e.pointerType === 'touch' ? 0 : -dy * 0.006);
      else { const [a, b] = [...pts.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) rig().zoom(gap / g); gap = g; }
      this.x._needsRender = true;
    });
    const up = (e) => {
      if (!pts.delete(e.pointerId)) return; gap = 0; rig().interacting = pts.size > 0;
      if (e.type === 'pointerup' && moved < 6) { const r = c.getBoundingClientRect(); const id = this.x.pick(e.clientX - r.left, e.clientY - r.top); this.onPick?.(id ? this.nameOf(id) : null); }
    };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', (e) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); rig().zoom(Math.exp(e.deltaY * 0.01)); this.x._needsRender = true; }, { passive: false });
  }
}

function radial() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  const r = g.createRadialGradient(256, 256, 0, 256, 256, 256);
  r.addColorStop(0, 'rgba(70,16,20,.75)'); r.addColorStop(0.45, 'rgba(34,14,16,.6)'); r.addColorStop(1, 'rgba(10,8,8,0)');
  g.fillStyle = r; g.fillRect(0, 0, 512, 512);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export const stage = new Stage();
if (import.meta.env?.DEV) window.stage = stage;      // for checking views while developing
