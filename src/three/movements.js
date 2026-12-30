// Every exercise in the plan as a movement: a pose for rep progress s (0 = muscle stretched, 1 = contracted),
// the equipment around the figure, and the camera that shows the working muscle best.
import * as THREE from 'three';
import { v3 } from './solver.js';
import { gp, hold, midGrip } from './kit.js';

const PI = Math.PI;
const l = (a, b, s) => a + (b - a) * s;
const lv = (a, b, s) => a.map((x, i) => l(x, b[i], s));
/** Keyframed direction: k([[0, v], [0.5, v], [1, v]], s), blended smoothly. */
function k(keys, s) {
  if (!Array.isArray(keys[0])) return keys;
  if (keys.length === 2) return lv(keys[0], keys[1], s);
  const [a, m, b] = keys;          // three keys at 0, 0.5, 1: quadratic through all of them
  const w0 = 2 * (s - 0.5) * (s - 1), w1 = -4 * s * (s - 1), w2 = 2 * s * (s - 0.5);
  return a.map((_, i) => a[i] * w0 + m[i] * w1 + b[i] * w2);
}
const arm = (u, f, bar, extra = {}) => (s) => ({ u: k(u, s), f: k(f, s), bar: k(bar, s), ...extra, ...(extra.shk ? { sh: k(extra.shk, s) } : {}) });

// concentric first, controlled 2-3 s negative
const LIFT = [[0, 0], [1.1, 1, 'concentric'], [1.5, 1, 'hold'], [3.6, 0, 'eccentric'], [3.9, 0, 'stretch']];
const LOWER = [[0, 0], [2.1, 1, 'eccentric'], [2.4, 1, 'stretch'], [3.6, 0, 'concentric'], [3.9, 0, 'hold']];
const FLAT = { footAbs: [0, 0.22], toeAbs: true };
const A = { y: -0.08, z: 0.063 };          // ankle of a standing foot
const stand = (w = 0.12) => ({ ankle: [w, A.y, A.z], pole: [0.2, -1, 0], ...FLAT });
const seated = (y, w = 0.2) => ({ ankle: [w, y, A.z], pole: [0.25, -0.6, 1], ...FLAT });
const twoDumbbells = (kit, r) => { const d = { Left: kit.dumbbell(r), Right: kit.dumbbell(r) }; return ({ grips }) => { hold(d.Left, grips, 'Left'); hold(d.Right, grips, 'Right'); }; };
const between = (obj, grips) => { obj.position.copy(midGrip(grips)); };
const deg = (d) => d * PI / 180;
/** Forearm on an arc from angle a to b (0 = straight down, 90 = forward), hands always at the same width: they never slide along a bar. */
const arc = (from, a, b, to = from) => (s) => { const t = deg(l(a, b, s)), x = l(from, to, s), r = Math.sqrt(1 - x * x); return [x, -Math.sin(t) * r, -Math.cos(t) * r]; };
/** Kneeling with the knees planted: the hips follow from how far the thighs lean back. */
function kneel(lean, turn, y = -0.02, z = 0.1) {
  const off = v3(0.088, -0.006, -0.055).applyAxisAngle(v3(1, 0, 0), turn), h = v3(0.1, y + Math.sin(lean) * 0.4239, z + Math.cos(lean) * 0.4239).sub(off);
  return { hips: { at: [0, h.y, h.z], rot: [turn, 0, 0] }, legs: { ankle: [0.1, y + 0.392, z - 0.012], pole: [0, -1, -0.4], footAbs: [2.95, 0] } };
}

/** Face down, straight from the toes to the shoulders, body tilted t above the floor. */
function prone(t) {
  const a = 1.25, v = v3(0, 0.092, 0.052).applyAxisAngle(v3(1, 0, 0), a), y = 0.95 + v.y, z = 0.022 + v.z;
  return { hips: { at: [0, y - Math.cos(t) * 0.866, z + Math.sin(t) * 0.866], rot: [PI / 2 - t, 0, 0] }, legs: { ankle: [0.09, y, z], pole: [0, 0, -1], footAbs: [a, 0], toeAbs: true } };
}
/** On your back on the mat, knees bent. */
const supine = () => ({ hips: { at: [0, 0, 0.13], rot: [-PI / 2, 0, 0] }, legs: { ankle: [0.15, -0.5, A.z + 0.012], pole: [0.08, -0.3, 1], ...FLAT } });

/** Leg machine geometry: knee fixed in front of the hip, shin swinging by t. */
function shin(hips, lean, t, w = 0.1) {
  const off = v3(0.088, -0.006, -0.055).applyAxisAngle(v3(1, 0, 0), -lean);
  const knee = v3(...hips).add(off).add(v3(0.03, -1, 0.02).normalize().multiplyScalar(0.4239));
  return { knee, ankle: knee.clone().add(v3(0, -Math.sin(t) * 0.3945, -Math.cos(t) * 0.3945)) };
}
export const MOVEMENTS = {
  // ------------------------------------------------------------------ chest
  incline_db_press: (() => {
    const lean = deg(56);
    return {
      curve: LIFT, cam: { az: 40, pol: 74, r: 0.98, at: [0, 0.12, 0.8] },
      pose: (s) => ({ hips: { at: [0, 0, 0.585], rot: [-lean, 0, 0] }, fk: { Spine1: [-0.05], Spine2: [-0.05], Neck: [0.12], Head: [0.1] },
        legs: seated(-0.42, 0.24),
        arms: arm([[0.84, -0.22, -0.42], [0.86, -0.42, 0.3], [0.16, -0.24, 0.96]], [[-0.02, -0.12, 1], [-0.3, -0.05, 1], [-0.2, -0.02, 1]], [-1, 0.2, 0], { shk: [[0, -0.18], [0, 0.02]] })(s) }),
      build(kit) { kit.bench({ seat: 0.455, angle: PI / 2 - lean, hinge: 0.04 }); return twoDumbbells(kit, 0.075); },
    };
  })(),

  machine_chest_press: {
    curve: LIFT, cam: { az: 48, pol: 76, r: 1.02, at: [0, -0.02, 0.92] },
    pose: (s) => ({ hips: { at: [0, 0.12, 0.62], rot: [-0.24, 0, 0] }, fk: { Spine2: [-0.05], Neck: [0.08], Head: [0.08] }, legs: seated(-0.36, 0.23),
      arms: arm([[0.78, 0.36, -0.42], [0.82, -0.62, -0.28], [0.2, -0.97, -0.1]], [[-0.05, -1, 0.02], [-0.3, -1, 0.04], [-0.22, -1, 0.05]], [-1, 0.05, -0.12], { shk: [[0, -0.2], [0, 0.06]] })(s) }),
    build(kit) {
      kit.pad([0.42, 0.42, 0.09], [0, 0.04, 0.4]); kit.pad([0.3, 0.09, 0.82], [0, 0.36, 0.9], -0.24);
      kit.box([0.08, 0.08, 1.24], [0, 0.6, 0.62]); kit.box([1.08, 0.08, 0.06], [0, 0.72, 0.03]); kit.box([0.5, 0.07, 0.05], [0, -0.17, 0.03]);
      kit.box([0.08, 0.92, 0.06], [0, 0.2, 0.03]); kit.box([0.07, 0.07, 0.36], [0, 0.05, 0.2]); kit.tube([0, 0.6, 1.2], [0, 0.42, 1.12], 0.025); kit.tube([0, 0.6, 0.62], [0, 0.32, 0.6], 0.025);
      const arms = [1, -1].map((x) => ({ x, a: kit.tube([0, 0, 0], [0, 0, 1], 0.028, 'arm'), b: kit.tube([0, 0, 0], [0, 0, 1], 0.024, 'arm'), j: kit.ball([0, 0, 0], 0.03, 'arm'), h: kit.handle(0.15), w: kit.horn(0.17, 2, x) }));
      for (const x of [1, -1]) { kit.box([0.07, 0.07, 0.4], [x * 0.5, 0.72, 0.22]); kit.ball([x * 0.5, 0.72, 0.44], 0.04); }
      return ({ grips }) => arms.forEach((o) => {
        const S = o.x > 0 ? 'Left' : 'Right', g = gp(grips, S); hold(o.h, grips, S);
        const low = v3(o.x * 0.5, 0.72, 0.44), elbow = v3(o.x * 0.5, g.y + 0.02, g.z - 0.24);
        o.a.set(low, elbow); o.b.set(elbow, g.clone().add(v3(o.x * 0.07, 0, 0))); o.j.position.copy(elbow);
        o.w.position.copy(low.lerp(elbow, 0.3));
      });
    },
  },

  cable_fly: {
    curve: LIFT, cam: { az: 26, pol: 78, r: 1.12, at: [0, -0.02, 1.0] },
    pose: (s) => ({ hips: { d: [0, 0.03, -0.03], rot: [0.13, 0, 0] }, fk: { Spine2: [l(-0.04, 0.05, s)], Neck: [-0.06], Head: [-0.04] },
      legLeft: { ankle: [0.1, -0.27, A.z], pole: [0.1, -1, 0], ...FLAT }, legRight: { ankle: [-0.12, 0.2, A.z + 0.03], pole: [-0.1, -1, 0], footAbs: [0.3, 0.15], toeAbs: true },
      arms: arm([[0.93, 0.28, -0.12], [0.82, -0.6, -0.3], [0.24, -0.92, -0.38]], [[0.9, -0.3, 0.08], [0.25, -1, -0.02], [-0.42, -0.9, 0.0]], [[0, 0.12, 1], [0, 0.05, 1]], { shk: [[0, -0.2], [0, 0.2]] })(s) }),
    build(kit) {
      const c = [1, -1].map((x) => ({ x, p: [x * 1.12, 0.3, 1.5], col: kit.column({ at: [x * 1.22, 0.3], pulley: [x * 1.12, 0.3, 1.5], face: x > 0 ? -PI / 2 : PI / 2 }), h: kit.handle(), c: kit.cable([0, 0, 0], [0, 0, 1]) }));
      kit.box([2.5, 0.07, 0.07], [0, 0.32, 2.28]);
      return ({ grips, s }) => c.forEach((o) => { const S = o.x > 0 ? 'Left' : 'Right'; hold(o.h, grips, S); o.c.set(o.p, gp(grips, S)); o.col.lift(s * 0.5); });
    },
  },

  bench_press: {
    curve: LIFT, cam: { az: 48, pol: 70, r: 1.02, at: [0, 0.08, 0.68] },
    pose: (s) => ({ hips: { at: [0, -0.065, 0.636], rot: [-PI / 2, 0, 0] }, fk: { Spine1: [-0.07], Spine2: [-0.05], Neck: [0.14], Head: [0.1] },
      legs: { ankle: [0.22, -0.5, A.z], pole: [0.18, -0.3, 1], ...FLAT },
      arms: { handle: lv([0.35, 0.25, 0.875], [0.35, 0.35, 1.155], s), bar: [-1, 0, 0], pole: lv([1, -0.5, -0.85], [1, -0.2, -0.3], s), sh: [0, l(-0.2, -0.05, s)] } }),
    build(kit) {
      kit.bench({ seat: 0.51, angle: 0, hinge: -0.1, back: 0.98, seatLen: 0.2 });
      for (const x of [-0.56, 0.56]) { kit.box([0.07, 0.07, 1.25], [x, 0.62, 0.625]); kit.box([0.07, 0.6, 0.05], [x, 0.5, 0.03]); kit.box([0.05, 0.1, 0.03], [x, 0.56, 1.12], 0, 'arm'); }
      kit.box([1.12, 0.06, 0.06], [0, 0.66, 0.25]);
      const b = kit.barbell(2.05, [0.215, 0.215]);
      return ({ grips }) => between(b, grips);
    },
  },

  // ------------------------------------------------------------------ back
  lat_pulldown: {
    curve: LIFT, cam: { az: 146, pol: 76, r: 1.12, at: [0, 0.0, 1.14] },
    pose: (s) => ({ hips: { at: [0, 0.05, 0.645], rot: [l(-0.12, -0.3, s), 0, 0] }, fk: { Spine2: [-0.1 * s], Neck: [0.05], Head: [-0.05] }, legs: { ankle: [0.18, -0.27, A.z], pole: [0.2, -0.6, 1], ...FLAT },
      arms: { handle: k([[0.41, -0.02, 1.645], [0.41, 0.0, 1.43], [0.41, 0.118, 1.168]], s), bar: [-1, 0, 0], pole: lv([1, -0.35, -0.3], [1, 0.25, -1.1], s), sh: lv([0.34, 0], [-0.08, -0.16], s) } }),
    build(kit) {
      kit.pad([0.38, 0.4, 0.09], [0, 0.0, 0.418]); kit.box([0.08, 0.08, 0.38], [0, 0.02, 0.19]); kit.box([0.08, 1.3, 0.06], [0, -0.35, 0.03]); kit.box([0.6, 0.07, 0.05], [0, 0.25, 0.03]);
      kit.roller([0, -0.24, 0.745], 0.5, 0.06); kit.tube([0, -0.24, 0.745], [0, -0.95, 0.66], 0.025);
      const col = kit.column({ at: [0, -1.05], pulley: [0, -0.2, 2.42], h: 2.45, face: PI }); kit.box([0.07, 0.95, 0.07], [0, -0.7, 2.47]);
      const bar = kit.latbar(0.6), c = kit.cable([0, 0, 0], [0, 0, 1]);
      return ({ grips, s }) => { between(bar, grips); c.set([0, -0.2, 2.4], bar.position.clone().add(v3(0, 0, 0.07))); col.lift(s * 0.55); };
    },
  },

  tbar_row: {
    curve: LIFT, cam: { az: 128, pol: 68, r: 1.0, at: [0, 0.02, 0.86] },
    pose: (s) => ({ hips: { at: [0, 0.3, 0.915], rot: [0.92, 0, 0] }, fk: { Spine2: [l(0.06, -0.1, s)], Neck: [-0.35], Head: [-0.25] }, legs: { ankle: [0.17, 0.42, 0.13], pole: [0.2, -1, 0], ...FLAT },
      arms: { handle: k([[0.3, -0.125, 0.575], [0.3, -0.06, 0.715], [0.3, 0.035, 0.99]], s), bar: [-1, -0.35, 0], pole: lv([1, 0.3, 0.3], [1, 0.75, 0.5], s), sh: [0, l(0.22, -0.26, s)] } }),
    build(kit) {
      kit.pad([0.27, 0.62, 0.09], [0, -0.09, 0.957], -(PI / 2 - 0.92)); kit.tube([0, 0.0, 0.85], [0, -0.42, 0.06], 0.035); kit.box([0.5, 0.3, 0.05], [0, 0.38, 0.045]); kit.box([0.08, 1.6, 0.06], [0, -0.1, 0.03]); kit.box([0.6, 0.08, 0.05], [0, -0.85, 0.03]);
      const piv = v3(0, 0.95, 0.12), DROP = 0.24; kit.box([0.12, 0.14, 0.14], [0, 0.95, 0.08], 0, 'frame'); kit.box([0.08, 0.5, 0.05], [0, 0.72, 0.03]);
      const bar = kit.tube([0, 0, 0], [0, 0, 1], 0.024, 'chrome'), pl = [0, 1].map(() => { const g = kit.group(), p = kit.plate(0, 0.17, 0.05, g); p.rotation.z = PI / 2; return g; });
      const hs = { Left: kit.handle(0.16), Right: kit.handle(0.16) }, yoke = [0, 1].map(() => kit.tube([0, 0, 0], [0, 0, 1], 0.018, 'arm')), cross = kit.tube([0, 0, 0], [0, 0, 1], 0.018, 'arm');
      return ({ grips }) => {      // the handles stand on a yoke, so the lever stays under the pad
        const m = midGrip(grips), d = m.clone().sub(piv), far = d.length(), at = d.normalize().applyAxisAngle(v3(1, 0, 0), Math.asin(DROP / far)), low = piv.clone().addScaledVector(at, Math.sqrt(far * far - DROP * DROP)), tip = piv.clone().addScaledVector(at, far + 0.5);
        bar.set(piv, tip);
        pl.forEach((g, i) => { g.position.copy(tip).addScaledVector(at, -0.04 - i * 0.056); g.quaternion.setFromUnitVectors(v3(0, 1, 0), at); });
        const x = Math.abs(gp(grips, 'Left').x) + 0.02; cross.set(low.clone().setX(-x), low.clone().setX(x));
        ['Left', 'Right'].forEach((S, i) => { hold(hs[S], grips, S); yoke[i].set(low.clone().setX(i ? -x : x), gp(grips, S)); });
      };
    },
  },

  cable_row: {
    curve: LIFT, cam: { az: 118, pol: 74, r: 1.02, at: [0, -0.12, 0.72] },
    pose: (s) => ({ hips: { at: [0, 0.3, 0.505], rot: [l(0.2, -0.1, s), 0, 0] }, fk: { Spine: [l(0.06, 0, s)], Spine2: [l(0.1, -0.12, s)], Neck: [-0.06], Head: [-0.04] },
      legs: { ankle: [0.13, -0.42, 0.33], pole: [0.25, -0.2, 1], footAbs: [-1.0, 0.1] },
      arms: { handle: lv([0.068, -0.45, 0.82], [0.068, 0.01, 0.755], s), bar: [0, 0.1, 1], pole: lv([0.4, 0.4, -1], [0.85, 1, -0.6], s), sh: [0, l(0.3, -0.26, s)] } }),
    build(kit) {
      kit.pad([0.34, 0.86, 0.08], [0, 0.32, 0.341]); kit.box([0.08, 1.75, 0.07], [0, -0.1, 0.2]); for (const y of [0.62, -0.35]) { kit.box([0.5, 0.07, 0.05], [0, y, 0.03]); kit.box([0.07, 0.07, 0.24], [0, y, 0.13]); }
      kit.box([0.56, 0.03, 0.26], [0, -0.588, 0.337], -0.55);
      const col = kit.column({ at: [0, -1.12], pulley: [0, -0.98, 0.62], h: 1.95, face: PI }), c = kit.cable([0, 0, 0], [0, 0, 1]);
      const v = [0, 1].map(() => kit.tube([0, 0, 0], [0, 0, 1], 0.012, 'chrome')), hs = { Left: kit.handle(0.12), Right: kit.handle(0.12) };
      return ({ grips, s }) => { const m = midGrip(grips), j = m.clone().add(v3(0, -0.13, -0.01)); c.set([0, -0.98, 0.62], j); ['Left', 'Right'].forEach((S, i) => { hold(hs[S], grips, S); v[i].set(j, gp(grips, S)); }); col.lift(s * 0.5); };
    },
  },

  pull_up: {
    curve: LIFT, cam: { az: 152, pol: 82, r: 1.22, at: [0, 0.05, 1.4] },
    pose: (s) => ({ hips: { at: [0, l(0.0, 0.11, s), l(1.153, 1.53, s)], rot: [l(0.0, -0.2, s), 0, 0] }, fk: { Spine1: [-0.05 * s], Spine2: [-0.12 * s], Neck: [-0.08 * s], Head: [-0.12 * s], UpLeg: [l(-0.05, -0.18, s)], Leg: [l(0.35, 0.8, s)], Foot: [0.45] },
      arms: { handle: [0.375, 0, 2.2], bar: [-1, 0, 0], pole: lv([1, 0.35, 0], [0.75, 0.3, -1], s), sh: [l(0.34, -0.06, s), l(0, -0.16, s)] } }),
    build(kit) {
      kit.tube([-0.68, 0, 2.2], [0.68, 0, 2.2], 0.016, 'chrome');
      for (const x of [-0.68, 0.68]) { kit.box([0.075, 0.075, 2.32], [x, 0, 1.16]); kit.box([0.075, 1.0, 0.06], [x, 0, 0.03]); }
      kit.box([1.36, 0.075, 0.075], [0, 0, 2.32]);
      return () => {};
    },
  },

  straight_arm_pulldown: {
    curve: LIFT, cam: { az: 122, pol: 80, r: 1.14, at: [0, -0.18, 1.06] },
    pose: (s) => ({ hips: { d: [0, 0.12, -0.04], rot: [l(0.42, 0.2, s), 0, 0] }, fk: { Neck: [-0.16], Head: [-0.08] }, legs: stand(0.13),
      arms: { handle: k([[0.23, -0.71, 1.53], [0.23, -0.585, 1.02], [0.23, -0.17, 0.765]], s), bar: [-1, 0, 0], pole: lv([1, 0.1, 0.8], [1, 0.8, 0.1], s), sh: lv([0.24, 0.08], [-0.06, -0.1], s) } }),
    build(kit) {
      const p = [0, -1.02, 2.05], col = kit.column({ at: [0, -1.16], pulley: p, face: PI }), b = kit.latbar(0.42), c = kit.cable([0, 0, 0], [0, 0, 1]);
      return ({ grips, s }) => { between(b, grips); c.set(p, b.position.clone().add(v3(0, 0, 0.07))); col.lift(s * 0.6); };
    },
  },

  // ------------------------------------------------------------------ shoulders
  db_shoulder_press: {
    curve: LIFT, cam: { az: 34, pol: 78, r: 1.06, at: [0, 0.05, 1.02] },
    pose: (s) => ({ hips: { at: [0, 0.06, 0.6], rot: [-0.2, 0, 0] }, fk: { Spine2: [-0.04], Neck: [0.05], Head: [0.05] }, legs: seated(-0.36, 0.23),
      arms: arm([[0.9, -0.28, -0.36], [0.95, -0.25, 0.42], [0.3, -0.06, 0.95]], [[0.0, -0.08, 1], [-0.22, 0, 1], [-0.24, 0.02, 1]], [-1, 0.1, 0], { shk: [[0.05, 0], [0.38, 0]] })(s) }),
    build(kit) { kit.bench({ seat: 0.45, angle: deg(78), hinge: 0.137, back: 0.8, seatLen: 0.36 }); return twoDumbbells(kit, 0.07); },
  },

  db_lateral_raise: {
    curve: LIFT, cam: { az: 24, pol: 80, r: 1.06, at: [0, -0.04, 0.98] },
    pose: (s) => ({ hips: { rot: [0.1, 0, 0], d: [0, 0.02, -0.006] }, fk: { Neck: [-0.05] }, legs: stand(0.13),
      arms: arm([[0.2, -0.04, -1], [0.86, -0.18, -0.58], [0.98, -0.22, 0.04]], [[0.1, -0.2, -1], [0.78, -0.36, -0.6], [0.94, -0.42, -0.02]], [0, -1, -0.08], { shk: [[0, 0], [0.13, 0]] })(s) }),
    build: (kit) => twoDumbbells(kit, 0.055),
  },

  cable_lateral_raise: {
    curve: LIFT, cam: { az: 18, pol: 80, r: 1.12, at: [-0.05, 0, 1.0] },
    pose: (s) => ({ hips: { rot: [0.05, -0.05, 0], d: [0, 0, -0.01] }, legs: stand(0.12),
      armLeft: arm([[0.15, -0.2, -1], [0.86, -0.26, -0.56], [0.98, -0.2, 0.06]], [[-0.04, -0.4, -1], [0.72, -0.46, -0.62], [0.95, -0.36, 0]], [0, -1, -0.05], { shk: [[0, 0], [0.13, 0]] })(s),
      armRight: { handle: [-0.62, -0.02, 1.2], bar: [0, 0, 1], pole: [-0.3, 0.6, -1] } }),
    build(kit) {
      const p = [-0.62, -0.32, 0.22], col = kit.column({ at: [-0.76, -0.32], pulley: p, face: PI / 2 }); kit.tube([-0.62, -0.02, 1.08], [-0.62, -0.02, 1.32], 0.016, 'rubber'); for (const z of [1.08, 1.32]) kit.tube([-0.62, -0.02, z], [-0.8, -0.02, z], 0.014);
      const h = kit.handle(), c = kit.cable([0, 0, 0], [0, 0, 1]);
      return ({ grips, s }) => { hold(h, grips, 'Left'); c.set(p, gp(grips, 'Left')); col.lift(s * 0.5); };
    },
  },

  face_pull: {
    curve: LIFT, cam: { az: 140, pol: 74, r: 1.12, at: [0, -0.2, 1.12] },
    pose: (s) => ({ hips: { rot: [l(0.04, -0.1, s), 0, 0], d: [0, 0.02, -0.01] }, legs: { ankle: [0.14, A.y, A.z], pole: [0.2, -1, 0], ...FLAT }, fk: { Spine2: [-0.06 * s] },
      arms: arm([[0.1, -1, 0.08], [0.9, -0.62, 0.1], [0.95, 0.16, 0.1]], [[-0.18, -1, 0.14], [-0.5, -0.9, 0.35], [-0.12, -0.62, 0.78]], [[0, 0.1, 1], [0, 0.6, 0.8], [0.05, 0.8, 0.6]], { shk: [[0, 0.24], [0.05, -0.24]] })(s) }),
    build(kit) {
      const p = [0, -1.2, 1.62], col = kit.column({ at: [0, -1.34], pulley: p, face: PI }), r = kit.rope(), c = kit.cable([0, 0, 0], [0, 0, 1]);
      return ({ grips, s }) => { const m = midGrip(grips), j = m.clone().lerp(v3(...p), 0.2); r.set(j, grips); c.set(p, j); col.lift(s * 0.45); };
    },
  },

  rear_delt_fly: {
    curve: LIFT, cam: { az: 142, pol: 62, r: 1.0, at: [0, 0.05, 0.8] },
    pose: (s) => ({ hips: { at: [0, 0.34, 0.80], rot: [1.02, 0, 0] }, fk: { Neck: [-0.35], Head: [-0.25] }, legs: { ankle: [0.24, 0.52, A.z + 0.03], pole: [0.35, -1, 0.1], footAbs: [0.25, 0.3], toeAbs: true },
      arms: arm([[0.14, -0.12, -1], [0.86, -0.16, -0.5], [0.97, -0.12, 0.22]], [[0.02, -0.18, -1], [0.72, -0.3, -0.64], [0.96, -0.28, 0.06]], [0, -1, 0.1], { shk: [[0, 0.22], [0, -0.1]] })(s) }),
    build(kit) {
      kit.pad([0.27, 0.72, 0.075], [0, -0.066, 0.832], -(PI / 2 - 1.02)); kit.pad([0.27, 0.3, 0.07], [0, 0.52, 0.5]);
      kit.box([0.07, 1.1, 0.06], [0, 0.1, 0.4]); kit.tube([0, -0.36, 0.4], [0, -0.25, 0.94], 0.025); kit.tube([0, 0.1, 0.4], [0, 0.12, 0.72], 0.025);
      for (const y of [-0.4, 0.62]) { kit.box([0.5, 0.07, 0.05], [0, y, 0.03]); kit.box([0.07, 0.07, 0.38], [0, y, 0.2]); }
      return twoDumbbells(kit, 0.05);
    },
  },

  // ------------------------------------------------------------------ arms
  incline_curl: (() => {
    const lean = deg(42);
    return {
      curve: LIFT, cam: { az: 52, pol: 78, r: 0.98, at: [0, 0.08, 0.78] },
      pose: (s) => ({ hips: { at: [0, 0, 0.6], rot: [-lean, 0, 0] }, fk: { Neck: [0.15], Head: [0.12] }, legs: seated(-0.42, 0.22),
        arms: arm([[0.4, 0.14, -1], [0.38, 0.04, -1]], [[0.3, -0.1, -1], [0.34, -1, -0.05], [0.16, -0.66, 0.78]], [1, 0.22, 0], { shk: [[0, -0.16], [0, -0.1]] })(s) }),
      build(kit) { kit.bench({ seat: 0.455, angle: PI / 2 - lean, hinge: 0.075 }); return twoDumbbells(kit, 0.055); },
    };
  })(),

  hammer_curl: {
    curve: LIFT, cam: { az: 42, pol: 80, r: 1.02, at: [0, -0.06, 0.98] },
    pose: (s) => ({ legs: stand(0.12), fk: { Spine2: [-0.02 * s] },
      arms: arm([[0.2, 0.04, -1], [0.2, -0.12, -1]], [[0.12, -0.18, -1], [0.08, -1, -0.05], [0.0, -0.58, 0.85]], [[0, -1, 0.1], [0, -0.1, 1], [0, 0.82, 0.55]])(s) }),
    build: (kit) => twoDumbbells(kit, 0.06),
  },

  preacher_curl: {
    curve: LIFT, cam: { az: 58, pol: 74, r: 0.95, at: [0, -0.1, 0.88] },
    pose: (s) => ({ hips: { at: [0, 0.27, 0.635], rot: [0.2, 0, 0] }, fk: { Spine1: [0.08], Neck: [-0.05] }, legs: { ankle: [0.24, -0.02, A.z], pole: [0.4, -0.7, 1], ...FLAT },
      arms: { u: [0.0, -0.74, -0.68], f: arc(-0.04, 55, 174, -0.015)(s), bar: [1, 0, 0.1], sh: [0, 0.2] } }),
    build(kit) {
      kit.pad([0.56, 0.42, 0.08], [0, -0.09, 0.712], 0.75); kit.pad([0.36, 0.34, 0.08], [0, 0.29, 0.432]); kit.box([0.08, 0.08, 0.62], [0, -0.07, 0.33]); kit.box([0.07, 0.07, 0.42], [0, 0.3, 0.21]);
      kit.box([0.07, 0.95, 0.06], [0, 0.08, 0.03]); for (const y of [-0.38, 0.5]) kit.box([0.55, 0.07, 0.05], [0, y, 0.03]);
      const b = kit.ezbar(); return ({ grips }) => between(b, grips);
    },
  },

  triceps_pushdown: {
    curve: LIFT, cam: { az: 118, pol: 78, r: 1.12, at: [0, -0.2, 1.08] },
    pose: (s) => ({ hips: { d: [0, 0.05, -0.012], rot: [0.17, 0, 0] }, fk: { Neck: [-0.08] }, legs: stand(0.12),
      arms: { u: [0.21, -0.04, -1], f: arc(-0.08, 128, 16)(s), bar: [-1, 0, 0], sh: [-0.04, 0] } }),
    build(kit) {
      const p = [0, -0.62, 2.08], col = kit.column({ at: [0, -0.84], pulley: p, face: PI }), b = kit.latbar(0.3), c = kit.cable([0, 0, 0], [0, 0, 1]);
      return ({ grips, s }) => { between(b, grips); c.set(p, b.position.clone().add(v3(0, 0, 0.07))); col.lift(s * 0.4); };
    },
  },

  overhead_triceps: {
    curve: LIFT, cam: { az: 128, pol: 78, r: 1.18, at: [0, 0.18, 1.12] },
    pose: (s) => ({ hips: { d: [0, 0.03, -0.04], rot: [0.24, 0, 0] }, fk: { Neck: [-0.02] },
      legLeft: { ankle: [0.1, -0.29, A.z], pole: [0.1, -1, 0], ...FLAT }, legRight: { ankle: [-0.12, 0.2, A.z + 0.04], pole: [-0.1, -1, 0], footAbs: [0.35, 0.1], toeAbs: true },
      arms: arm([0.2, -0.42, 0.89], [[-0.12, 0.86, -0.42], [-0.18, 0.72, 0.72], [-0.02, -0.3, 0.9]], [0, 0, 1], { sh: [0.32, 0], turn: l(60, 78, s) })(s) }),
    build(kit) {
      const p = [0, 1.1, 0.55], col = kit.column({ at: [0, 1.24], pulley: p }), r = kit.rope(), c = kit.cable([0, 0, 0], [0, 0, 1]);
      return ({ grips, s }) => { const m = midGrip(grips), j = m.clone().add(v3(...p).sub(m).normalize().multiplyScalar(0.13)); r.set(j, grips); c.set(p, j); col.lift(s * 0.45); };
    },
  },

  // ------------------------------------------------------------------ abs
  cable_crunch: {
    curve: LIFT, cam: { az: 62, pol: 78, r: 1.08, at: [0, -0.18, 0.86] },
    pose: (s) => ({ ...kneel(l(0.02, 0.2, s), l(0.08, 0.34, s)), fk: { Spine: [l(0, 0.3, s)], Spine1: [l(-0.04, 0.34, s)], Spine2: [l(-0.06, 0.3, s)], Neck: [l(0.05, 0.2, s)], Head: [0.1] },
      arms: { u: [0.42, -0.82, 0.28], f: [-0.42, -0.08, 0.95], bar: [0.1, 0.9, 0.1], rel: 'chest', sh: [0.1, 0.1] } }),
    build(kit) {
      kit.pad([0.55, 0.8, 0.045], [0, 0.25, 0.022]);
      const p = [0, -0.72, 2.0], col = kit.column({ at: [0, -0.86], pulley: p, face: PI }), r = kit.rope(), c = kit.cable([0, 0, 0], [0, 0, 1]);
      return ({ grips, s }) => { const m = midGrip(grips), j = m.clone().add(v3(...p).sub(m).normalize().multiplyScalar(0.14)); r.set(j, grips); c.set(p, j); col.lift(s * 0.35); };
    },
  },

  hanging_leg_raise: {
    curve: LIFT, cam: { az: 48, pol: 84, r: 1.24, at: [0, -0.1, 1.3] },
    pose: (s) => ({ hips: { at: [0, l(0.0, 0.05, s), l(1.15, 1.165, s)], rot: [l(0.04, -0.5, s), 0, 0] }, fk: { Spine: [l(0, 0.16, s)], Spine1: [l(0, 0.18, s)], Spine2: [l(0, 0.1, s)], Neck: [0.06], UpLeg: [l(0.02, -1.35, s)], Leg: [l(0.08, 0.3, s)], Foot: [0.4] },
      arms: { handle: [0.27, 0, 2.2], bar: [-1, 0, 0], pole: [1, 0.35, 0], sh: [0.28, 0] } }),
    build: (kit) => MOVEMENTS.pull_up.build(kit),
  },

  // ------------------------------------------------------------------ at home: two 15 kg dumbbells and a mat
  push_up: {
    curve: LOWER, cam: { az: 58, pol: 70, r: 0.94, at: [0, 0.1, 0.3] },
    pose: (s) => ({ ...prone(deg(l(24.5, 7, s))), fk: { Neck: [-0.18], Head: [-0.12] },
      arms: { handle: [0.27, -0.3, 0.075], bar: [-0.5, -1, 0], pole: lv([0.8, 0.8, 0.2], [0.9, 0.9, 0.5], s), sh: [0, l(0.12, -0.2, s)] } }),
    build(kit) { kit.mat(0.25); return twoDumbbells(kit, 0.07); },
  },

  plank: {
    curve: [[0, 0], [2.4, 1, 'hold'], [4.8, 0, 'hold']], cam: { az: 62, pol: 74, r: 0.92, at: [0, 0.12, 0.24] },
    pose: (s) => ({ ...prone(deg(l(9.7, 10.4, s))), fk: { Neck: [-0.12], Head: [-0.06] },
      arms: { u: [0.04, 0.04, -1], f: [-0.16, -1, -0.06], bar: [-0.05, 0, 1], sh: [0, 0.1] } }),
    build(kit) { kit.mat(0.25); return () => {}; },
  },

  db_floor_press: {
    curve: LIFT, cam: { az: 48, pol: 66, r: 0.8, at: [0, 0.08, 0.34] },
    pose: (s) => ({ ...supine(), arms: { handle: lv([0.44, 0.27, 0.385], [0.2, 0.37, 0.665], s), bar: [-1, 0.25, 0], pole: lv([1, -0.5, -0.85], [1, -0.2, -0.3], s), sh: [0, l(-0.16, -0.02, s)] } }),
    build(kit) { kit.mat(0.1); return twoDumbbells(kit, 0.07); },
  },

  db_row: {
    curve: LIFT, cam: { az: 126, pol: 72, r: 1.06, at: [0, -0.02, 0.84] },
    pose: (s) => ({ hips: { d: [0, 0.23, -0.1], rot: [1.02, 0, 0] }, fk: { Spine2: [l(0.05, -0.1, s)], Neck: [-0.35], Head: [-0.2] }, legs: stand(0.13),
      arms: arm([[0.14, 0.04, -1], [0.46, 0.5, -0.75], [0.46, 0.92, 0.1]], [[0.02, -0.16, -1], [-0.02, -0.14, -1], [-0.02, -0.12, -1]], [-0.35, -1, 0], { shk: [[0, 0.2], [0, -0.24]] })(s) }),
    build: (kit) => twoDumbbells(kit, 0.07),
  },

  db_standing_press: {
    curve: LIFT, cam: { az: 32, pol: 80, r: 1.18, at: [0, 0, 1.12] },
    pose: (s) => ({ hips: { rot: [-0.03, 0, 0] }, fk: { Neck: [0.03] }, legs: stand(0.15),
      arms: arm([[0.84, -0.4, -0.5], [0.95, -0.25, 0.42], [0.3, -0.06, 0.95]], [[0.0, -0.08, 1], [-0.22, 0, 1], [-0.24, 0.02, 1]], [-1, 0.1, 0], { shk: [[0.05, 0], [0.38, 0]] })(s) }),
    build: (kit) => twoDumbbells(kit, 0.07),
  },

  db_curl: {
    curve: LIFT, cam: { az: 36, pol: 80, r: 1.02, at: [0, -0.06, 0.98] },
    pose: (s) => ({ legs: stand(0.12), fk: { Spine2: [-0.02 * s] },
      arms: arm([[0.36, 0.05, -1], [0.24, -0.12, -1]], [[0.32, -0.16, -1], [0.16, -1, -0.05], [0.04, -0.58, 0.85]], [1, 0.1, 0])(s) }),
    build: (kit) => twoDumbbells(kit, 0.07),
  },

  db_overhead_extension: {
    curve: LIFT, cam: { az: 122, pol: 80, r: 1.18, at: [0, 0.04, 1.2] },
    pose: (s) => ({ hips: { rot: [0.03, 0, 0] }, fk: { Neck: [0.06] }, legs: stand(0.14),
      arms: { handle: k([[0.055, 0.24, 1.53], [0.055, 0.25, 1.78], [0.055, 0.02, 1.95]], s), bar: [0.75, 0.65, 0], pole: [0.45, -1, 0.7], sh: [0.3, 0] } }),
    build(kit) { const d = kit.dumbbell(0.07); d.rotation.y = PI / 2; return ({ grips }) => { d.position.copy(midGrip(grips)).add(v3(0, 0.0, -0.04)); }; },
  },

  seated_db_extension: {
    curve: LIFT, cam: { az: 122, pol: 78, r: 1.12, at: [0, 0.06, 0.95] },
    pose: (s) => ({ hips: { at: [0, 0.06, 0.6], rot: [-0.12, 0, 0] }, fk: { Neck: [0.08], Head: [0.04] }, legs: seated(-0.36, 0.23),
      arms: { handle: k([[0.055, 0.37, 1.18], [0.055, 0.38, 1.43], [0.055, 0.15, 1.6]], s), bar: [0.75, 0.65, 0], pole: [0.45, -1, 0.7], sh: [0.3, 0] } }),
    build(kit) { kit.bench({ seat: 0.45, angle: deg(83), hinge: 0.142, back: 0.42, seatLen: 0.36 }); const d = kit.dumbbell(0.075); d.rotation.y = PI / 2; return ({ grips }) => { d.position.copy(midGrip(grips)).add(v3(0, 0, -0.04)); }; },
  },

  one_arm_db_extension: {
    curve: LIFT, cam: { az: 142, pol: 78, r: 1.12, at: [0.04, 0.06, 0.95] },
    pose: (s) => ({ hips: { at: [0, 0.06, 0.6], rot: [-0.12, 0, 0] }, fk: { Neck: [0.08], Head: [0.04] }, legs: seated(-0.36, 0.23),
      armLeft: { handle: k([[0.13, 0.36, 1.27], [0.18, 0.37, 1.49], [0.19, 0.12, 1.68]], s), bar: k([[-0.95, -0.1, -0.3], [-0.95, 0.04, -0.3], [-0.95, 0.3, 0]], s), pole: [0.35, -1, 0.7], sh: [0.3, 0] },
      armRight: { u: [-0.2, -0.1, -1], f: [-0.02, -0.92, -0.4], bar: [0.95, -0.1, 0.1], grip: 0.12 } }),
    build(kit) { kit.bench({ seat: 0.45, angle: deg(83), hinge: 0.142, back: 0.42, seatLen: 0.36 }); const d = kit.dumbbell(0.06); return ({ grips }) => hold(d, grips, 'Left'); },
  },

  // ------------------------------------------------------------------ abs on the mat
  weighted_crunch: {
    curve: LIFT, cam: { az: 62, pol: 70, r: 0.72, at: [0, 0.06, 0.28] },
    pose: (s) => ({ ...supine(), fk: { Spine: [l(0, 0.24, s)], Spine1: [l(0, 0.3, s)], Spine2: [l(0, 0.26, s)], Neck: [l(0.05, 0.16, s)], Head: [0.06] },
      arms: { handle: [0.172, -0.284, 1.312], bar: [0, -0.25, 1], pole: [1, 0.1, -0.9], rel: 'chest', grip: 0.06 } }),
    build(kit) { kit.mat(0.1); const d = kit.dumbbell(0.07); return ({ grips }) => { d.position.copy(midGrip(grips)); }; },
  },

  reverse_crunch: {
    curve: LIFT, cam: { az: 66, pol: 72, r: 0.74, at: [0, 0.04, 0.36] },
    pose: (s) => ({ hips: { at: [0, l(0, 0.03, s), l(0.13, 0.235, s)], rot: [-PI / 2 - l(0, 0.78, s), 0, 0] },
      fk: { Spine: [l(0, 0.34, s)], Spine1: [l(0, 0.3, s)], Spine2: [l(0, 0.14, s)], Neck: [0.05], UpLeg: [l(-0.95, -1.75, s)], Leg: [l(1.75, 1.6, s)], Foot: [0.35] },
      arms: { u: [0.36, -1, -0.12], f: [0.12, -1, -0.04], bar: [-1, 0, 0], grip: 0 } }),
    build(kit) { kit.mat(0.1); return () => {}; },
  },
};
