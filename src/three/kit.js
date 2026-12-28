// Gym equipment, built from simple solids in the solver's axes (Z up). Dark steel, black pads, red moving parts.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { v3 } from './solver.js';

const M = {
  frame: new THREE.MeshStandardMaterial({ color: 0x3a3a41, roughness: 0.34, metalness: 0.8 }),
  pad: new THREE.MeshStandardMaterial({ color: 0x1d1a1e, roughness: 0.5, metalness: 0.05 }),
  arm: new THREE.MeshStandardMaterial({ color: 0xc4141f, roughness: 0.38, metalness: 0.45 }),
  chrome: new THREE.MeshStandardMaterial({ color: 0xc9cbd1, roughness: 0.22, metalness: 1 }),
  rubber: new THREE.MeshStandardMaterial({ color: 0x1f1f23, roughness: 0.45, metalness: 0.3 }),
  mat: new THREE.MeshStandardMaterial({ color: 0x2c0a0e, roughness: 0.9, metalness: 0 }),
  cable: new THREE.MeshStandardMaterial({ color: 0x9a9aa2, roughness: 0.4, metalness: 0.6 }),
};
const Z = new THREE.Vector3(0, 1, 0);

export class Kit {
  constructor() {
    this.root = new THREE.Group();
    this.root.rotation.x = -Math.PI / 2;      // solver Z-up -> three Y-up
    this.geos = [];
  }
  add(geo, mat, parent = this.root) {
    this.geos.push(geo);
    const m = new THREE.Mesh(geo, M[mat] || mat);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  group() { const g = new THREE.Group(); this.root.add(g); return g; }

  /** Upholstered pad: size [x, y, z], centre, tilt about X. */
  pad(size, at, tilt = 0, mat = 'pad', parent) {
    const m = this.add(new RoundedBoxGeometry(...size, 4, Math.min(...size) * 0.38), mat, parent);
    m.position.set(...at); m.rotation.x = tilt;
    return m;
  }
  box(size, at, tilt = 0, mat = 'frame', parent) {
    const m = this.add(new RoundedBoxGeometry(...size, 2, Math.min(0.012, Math.min(...size) * 0.3)), mat, parent);
    m.position.set(...at); m.rotation.x = tilt;
    return m;
  }
  /** Tube from a to b. Returns a mesh with .set(a, b) so it can be moved every frame. */
  tube(a, b, r = 0.025, mat = 'frame', parent) {
    const m = this.add(new THREE.CylinderGeometry(r, r, 1, 20), mat, parent);
    m.set = (p, q) => {
      const A = v3(p), d = v3(q).sub(A), L = d.length() || 1e-6;
      m.scale.set(1, L, 1);
      m.position.copy(A).addScaledVector(d, 0.5);
      m.quaternion.setFromUnitVectors(Z, d.divideScalar(L));
      return m;
    };
    return m.set(a, b);
  }
  path(points, r = 0.03, mat = 'frame') { return points.slice(1).map((p, i) => { this.ball(p, r, mat); return this.tube(points[i], p, r, mat); }); }
  ball(at, r, mat = 'frame', parent) { const m = this.add(new THREE.SphereGeometry(r, 18, 12), mat, parent); m.position.copy(v3(at)); return m; }
  /** Roller pad along X. */
  roller(at, len, r = 0.055, parent) { return this.tube([at[0] - len / 2, at[1], at[2]], [at[0] + len / 2, at[1], at[2]], r, 'pad', parent); }
  cable(a, b) { return this.tube(a, b, 0.0045, 'cable'); }
  plate(x, r, t, parent, mat = 'rubber') {
    const g = this.group(); parent?.add(g);
    const d = this.add(new THREE.CylinderGeometry(r, r, t, 48), mat, g); d.rotation.z = Math.PI / 2;
    const ring = this.add(new THREE.TorusGeometry(r * 0.8, t * 0.16, 8, 48), 'frame', g); ring.rotation.y = Math.PI / 2; ring.position.x = Math.sign(x || 1) * t * 0.5;
    const hub = this.add(new THREE.CylinderGeometry(r * 0.24, r * 0.24, t * 1.12, 24), 'arm', g); hub.rotation.z = Math.PI / 2;
    g.position.x = x;
    return g;
  }

  // ---- things held in the hands: groups whose X axis is the handle
  dumbbell(r = 0.062, w = 0.075) {
    const g = this.group();
    this.tube([-0.075, 0, 0], [0.075, 0, 0], 0.015, 'chrome', g);
    for (const s of [-1, 1]) {
      const h = this.add(new THREE.CylinderGeometry(r, r, w, 6), 'rubber', g); h.rotation.set(0, 0, Math.PI / 2); h.position.x = s * (0.07 + w / 2);
      const c = this.add(new THREE.CylinderGeometry(r * 0.55, r * 0.55, w * 1.04, 24), 'arm', g); c.rotation.z = Math.PI / 2; c.position.x = h.position.x;
    }
    return g;
  }
  barbell(len = 2.0, plates = [0.21, 0.17]) {
    const g = this.group();
    this.tube([-len / 2, 0, 0], [len / 2, 0, 0], 0.014, 'chrome', g);
    const inner = len / 2 - 0.36;
    for (const s of [-1, 1]) {
      this.tube([s * inner, 0, 0], [s * len / 2, 0, 0], 0.024, 'chrome', g);
      plates.forEach((r, i) => this.plate(s * (inner + 0.045 + i * 0.056), r, 0.05, g));
    }
    return g;
  }
  ezbar() {
    const g = this.group();
    const x = [0, 0.07, 0.15, 0.24, 0.36], z = [0, 0, 0.03, 0, 0];
    for (const s of [-1, 1]) {
      for (let i = 1; i < x.length; i++) this.tube([s * x[i - 1], 0, z[i - 1]], [s * x[i], 0, z[i]], 0.0135, 'chrome', g);
      this.plate(s * 0.4, 0.13, 0.045, g); this.tube([s * 0.36, 0, 0], [s * 0.5, 0, 0], 0.022, 'chrome', g);
    }
    return g;
  }
  latbar(half = 0.55) {
    const g = this.group();
    this.tube([-half + 0.12, 0, 0], [half - 0.12, 0, 0], 0.014, 'chrome', g);
    for (const s of [-1, 1]) { this.tube([s * (half - 0.12), 0, 0], [s * half, 0, -0.07], 0.014, 'chrome', g); this.ball([s * half, 0, -0.07], 0.018, 'rubber', g); }
    this.tube([0, 0, 0], [0, 0, 0.07], 0.01, 'chrome', g);
    return g;
  }
  handle(len = 0.13) { const g = this.group(); this.tube([-len / 2, 0, 0], [len / 2, 0, 0], 0.016, 'rubber', g); return g; }
  /** Rope: two tails from a joint to the hands. */
  rope() {
    const t = [0, 1].map(() => this.tube([0, 0, 0], [0, 0, 1], 0.013, 'rubber')), e = [0, 1].map(() => this.ball([0, 0, 0], 0.023, 'rubber'));
    return { set: (joint, grips) => ['Left', 'Right'].forEach((S, i) => { const p = gp(grips, S), d = p.clone().sub(joint).normalize(); p.addScaledVector(d, 0.05); t[i].set(joint, p); e[i].position.copy(p); }) };
  }

  // ---- stations
  /** Yoga mat, long side along Y. */
  mat(y = 0, len = 1.85) { return this.box([0.68, len, 0.012], [0, y, 0.006], 0, 'mat'); }
  /** Flat or inclined bench. `angle` = back rest above horizontal; hinge at y. */
  bench({ seat = 0.45, angle = 0, hinge = 0.1, back = 0.82, seatLen = 0.36 }) {
    const c = Math.cos(angle), s = Math.sin(angle), t = 0.075;
    this.pad([0.29, seatLen, t], [0, hinge - seatLen / 2 - 0.01, seat - t / 2]);
    const mid = [0, hinge + c * back / 2 + s * t / 2, seat + s * back / 2 - c * t / 2];
    this.pad([0.29, back, t], mid, angle);
    this.box([0.07, seatLen + 0.5, 0.06], [0, hinge + 0.05, seat - 0.13]);
    this.tube([0, hinge + 0.2, seat - 0.13], [0, hinge + c * back * 0.62, seat + s * back * 0.62 - 0.09], 0.024);
    for (const [y, w] of [[hinge - seatLen + 0.02, 0.5], [hinge + 0.5, 0.6]]) { this.box([w, 0.07, 0.05], [0, y, 0.03]); this.box([0.07, 0.07, seat - 0.13], [0, y > hinge ? hinge + 0.27 : y, (seat - 0.13) / 2]); }
    this.box([0.06, 0.6, 0.045], [0, hinge + 0.2, 0.03]);
  }
  /** Cable column with a weight stack; the pulley sits at `pulley`. */
  column({ at, pulley, h = 2.25, face = 0 }) {
    const g = this.group(); g.position.set(at[0], at[1], 0); g.rotation.z = face;
    for (const x of [-0.13, 0.13]) this.box([0.05, 0.07, h], [x, 0.1, h / 2], 0, 'frame', g);
    this.box([0.34, 0.12, 0.07], [0, 0.1, h], 0, 'frame', g); this.box([0.42, 0.5, 0.05], [0, 0.08, 0.025], 0, 'frame', g);
    for (const x of [-0.06, 0.06]) this.tube([x, 0.12, 0.1], [x, 0.12, h - 0.05], 0.009, 'chrome', g);
    const stack = this.group(); g.add(stack);
    for (let i = 0; i < 9; i++) this.box([0.2, 0.11, 0.034], [0, 0.12, 0.6 + i * 0.038], 0, i === 0 ? 'arm' : 'rubber', stack);
    for (let i = 0; i < 12; i++) this.box([0.2, 0.11, 0.034], [0, 0.12, 0.09 + i * 0.038], 0, 'rubber', g);
    const p = this.group(); p.position.set(...pulley); p.rotation.z = face;
    const w = this.add(new THREE.CylinderGeometry(0.048, 0.048, 0.022, 28), 'arm', p); w.rotation.z = Math.PI / 2;
    this.box([0.05, 0.12, 0.04], [0, 0.07, 0], 0, 'frame', p);
    return { lift: (d) => { stack.position.z = d; } };
  }
  plates(at, axis = 1, n = 2, r = 0.2) { for (let i = 0; i < n; i++) { const p = this.plate(0, r, 0.05, null); p.position.set(at[0] + axis * i * 0.056, at[1], at[2]); } }
  /** Plate-loaded arm: group that carries plates and can be moved. */
  horn(r = 0.2, n = 2, side = 1) {
    const g = this.group();
    this.tube([0, 0, 0], [side * (0.08 + n * 0.056), 0, 0], 0.022, 'chrome', g);
    for (let i = 0; i < n; i++) this.plate(side * (0.05 + i * 0.056), r, 0.05, g);
    return g;
  }
  dispose() { this.root.removeFromParent(); this.geos.forEach((g) => g.dispose()); }
}

/** Centre of a gripped handle. */
export const gp = (grips, S) => new THREE.Vector3().setFromMatrixPosition(grips[S]);
export const midGrip = (grips) => gp(grips, 'Left').add(gp(grips, 'Right')).multiplyScalar(0.5);
/** Put a held object into a hand. */
export function hold(obj, grips, S) { obj.position.setFromMatrixPosition(grips[S]); obj.quaternion.setFromRotationMatrix(grips[S]); }
