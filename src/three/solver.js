// Pose solver: turns "where the hands, feet and hips are" into bone rotations.
// A JavaScript port of the two-bone IK in Fitnit Anatomy (pipeline/clips.py + animate.py, MIT, (c) 2026 Caden Burleson),
// extended with handle-based grips: you say where a handle is and which way it points, the wrist stays straight.
//
// Axes: +X = the figure's left, -Y = front, +Z = up. Metres, radians.
import * as THREE from 'three';

const { PI } = Math;
const ARM_ROLLS = 4, FORE_ROLLS = 6;
const NEUTRAL_ABDUCT = 6 * PI / 180, NEUTRAL_FORE = [9 * PI / 180, 10 * PI / 180];
const PALM = 0.075, PALM_DEPTH = 0.026;        // wrist -> centre of a gripped handle: along the hand, out of the palm

export const v3 = (x, y, z) => (Array.isArray(x) ? new THREE.Vector3(...x) : x?.isVector3 ? x.clone() : new THREE.Vector3(x, y, z));
const mirror = (v) => v3(-v.x, v.y, v.z);
const Rx = (a) => new THREE.Matrix4().makeRotationX(a);
const Ry = (a) => new THREE.Matrix4().makeRotationY(a);
const Rz = (a) => new THREE.Matrix4().makeRotationZ(a);
const T = (v) => new THREE.Matrix4().makeTranslation(v.x, v.y, v.z);
const mul = (...m) => m.reduce((a, b) => a.multiply(b), new THREE.Matrix4());
const inv = (m) => m.clone().invert();
const rot = (m) => new THREE.Matrix4().extractRotation(m);
const pos = (m) => new THREE.Vector3().setFromMatrixPosition(m);
const Q = (flex = 0, side = 0, twist = 0) => mul(Rz(twist), Ry(side), Rx(flex));
const dir = (m, v) => v.clone().transformDirection(m);
const wrap = (a) => ((a + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI;

function orthogonal(v) {
  return Math.abs(v.x) < 0.9 ? v3(1, 0, 0).cross(v).normalize() : v3(0, 1, 0).cross(v).normalize();
}
function frame(origin, ydir, xhint) {
  const y = ydir.clone().normalize();
  let z = xhint.clone().cross(y);
  if (z.length() < 1e-8) z = orthogonal(y);
  z.normalize();
  return new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z).setPosition(origin);
}
function twoBone(p0, target, pole, L1, L2) {
  const a = target.clone().sub(p0);
  const d = Math.max(Math.abs(L1 - L2) + 1e-4, Math.min(a.length(), L1 + L2 - 1e-4));
  const ah = a.normalize();
  const k = pole.clone().addScaledVector(ah, -pole.dot(ah));
  if (k.length() < 1e-6) k.copy(orthogonal(ah));
  k.normalize();
  const h = ah.clone().cross(k).normalize();
  const ca = (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d);
  const sa = Math.sqrt(Math.max(0, 1 - ca * ca));
  return { mid: p0.clone().addScaledVector(ah, L1 * ca).addScaledVector(k, L1 * sa), end: p0.clone().addScaledVector(ah, d), h };
}

// glTF (Y up) <-> solver (Z up)
const TO_GLTF = new THREE.Matrix4().set(1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1);

export class PoseSolver {
  /** @param {THREE.Skeleton} skeleton  any skinned mesh's skeleton, while the figure stands in its stored neutral pose */
  constructor(skeleton) {
    const bones = skeleton.bones;
    this.bones = new Map(bones.map((b) => [b.name, b]));
    this.parent = {}; this.P = {}; this.R = {};
    const ibm = new Map(bones.map((b, i) => [b.name, skeleton.boneInverses[i]]));
    const hips = this.bones.get('Hips');
    hips.updateMatrix();
    this.R.Hips = mul(inv(TO_GLTF), hips.matrix);
    this.order = [];
    const walk = (b) => {
      this.order.push(b.name);
      for (const c of b.children) {
        if (!c.isBone || !ibm.has(c.name)) continue;
        this.parent[c.name] = b.name;
        // rest offset from the bind matrices; the mesh's own scale cancels between parent and child
        const p = mul(ibm.get(b.name), inv(ibm.get(c.name)));
        const t = pos(p);
        const s = new THREE.Vector3(), q = new THREE.Quaternion();
        p.decompose(new THREE.Vector3(), q, s);
        this.P[c.name] = new THREE.Matrix4().makeRotationFromQuaternion(q).setPosition(t);
        this.R[c.name] = mul(this.R[b.name], this.P[c.name]);
        walk(c);
      }
    };
    walk(hips);
    this.Rr = Object.fromEntries(this.order.map((n) => [n, rot(this.R[n])]));
    this.head = Object.fromEntries(this.order.map((n) => [n, pos(this.R[n])]));
    const dist = (a, b) => this.head[a].distanceTo(this.head[b]);
    this.L1 = dist('LeftArm', 'LeftForeArm');
    this.L2 = dist('LeftForeArm', 'LeftHand');
    this.rollAt = dist('LeftForeArm', 'LeftForeArmRoll');
    this.thigh = dist('LeftUpLeg', 'LeftLeg');
    this.shin = dist('LeftLeg', 'LeftFoot');

    const SH = this.head.LeftArm;
    const [ab, fl] = NEUTRAL_FORE;
    const EL = SH.clone().addScaledVector(v3(Math.sin(NEUTRAL_ABDUCT), 0, -Math.cos(NEUTRAL_ABDUCT)), this.L1);
    const WR = EL.clone().addScaledVector(v3(Math.sin(ab), -Math.sin(fl), -Math.cos(ab) * Math.cos(fl)).normalize(), this.L2);
    this.hang = WR.clone().sub(SH);
    this.elbow0 = EL.clone().sub(SH);
    this.restTwist = {};
    for (const S of ['Left', 'Right']) {
      const z = new THREE.Vector3().setFromMatrixColumn(mul(inv(this.Rr[S + 'ForeArm']), this.Rr[S + 'ForeArmRoll']), 2);
      this.restTwist[S] = Math.atan2(z.x, z.z);
    }
    this.Rref = { ...this.Rr };
    const M = this.solve({});
    for (const S of ['Left', 'Right']) this.Rref[S + 'Hand'] = rot(M[S + 'Hand']);
  }

  /** @returns {Record<string, THREE.Matrix4>} bone matrices in solver axes, plus .grips = {Left, Right} handle frames */
  solve(p) {
    const { P, Rr } = this;
    const M = {};
    const root = p.root;
    const G = root ? mul(T(v3(root.at)), Rx(root.pitch || 0), T(v3(root.pivot).negate())) : new THREE.Matrix4();
    const Gr = rot(G);
    const fkd = p.fk || {};
    const fkq = (b) => {
      if (fkd[b]) return Q(...fkd[b]);
      const S = b.startsWith('Left') ? 'Left' : b.startsWith('Right') ? 'Right' : null;
      const f = S && fkd[b.slice(S.length)];
      return f ? (S === 'Left' ? Q(...f) : Q(f[0], -(f[1] || 0), -(f[2] || 0))) : null;
    };
    const fk = (b, q = fkq(b)) => {
      const base = mul(M[this.parent[b]], P[b]);
      M[b] = q ? mul(base, inv(Rr[b]), q, Rr[b]) : base;
    };
    const hp = p.hips || {};
    const at = hp.at ? v3(hp.at) : this.head.Hips.clone().add(v3(hp.d || [0, 0, 0]));
    M.Hips = mul(G, T(at), Q(...(hp.rot || [0, 0, 0])), Rr.Hips);
    for (const b of ['Spine', 'Spine1', 'Spine2', 'Neck', 'Head']) fk(b);
    M.grips = {};

    for (const [S, sgn] of [['Left', 1], ['Right', -1]]) {
      // ---- arm
      let spec = p['arm' + S], mirrored = false;
      if (!spec && p.arms) { spec = p.arms; mirrored = sgn < 0; }
      spec = { ...(spec || {}) };
      if (!spec.wrist && !spec.handle && !spec.u) {
        const R = Ry(-(fkd.Arm?.[1] || 0));
        spec.wrist = dir(R, this.hang).multiplyScalar(this.hang.length());
        spec.elbowAt = dir(R, this.elbow0).multiplyScalar(this.elbow0.length());
        spec.space = 'shoulder';
        mirrored = sgn < 0;
      }
      const mv = (v) => (mirrored ? mirror(v3(v)) : v3(v));
      const [elev, protr] = spec.sh || [0, 0];
      fk(S + 'Shoulder', mul(Rz(-sgn * protr), Ry(-sgn * elev)));
      const p0 = pos(mul(M[S + 'Shoulder'], P[S + 'Arm']));
      const space = spec.space || (spec.handle || spec.u ? 'world' : 'shoulder');
      const toDir = space === 'world' ? (v) => v : (v) => (v.lengthSq() ? dir(Gr, v).multiplyScalar(v.length()) : v);
      const toPt = space === 'world' ? (v) => v : space === 'rest' ? (v) => v.applyMatrix4(G) : (v) => toDir(v).add(p0);
      const pole = spec.elbowAt ? toPt(mv(spec.elbowAt)).sub(p0) : toDir(mv(spec.pole || [0, 1, 0]));

      let tgt, Hd = null, ik;
      if (spec.u) {
        // arm by direction: `u` upper arm, `f` forearm (optionally relative to the chest), holding a handle along `bar`
        const C = spec.rel === 'chest' ? mul(rot(M.Spine2), inv(Rr.Spine2)) : null;
        const d = (v) => { const w = mv(v).normalize(); return C ? dir(C, w) : w; };
        const u = d(spec.u), f = d(spec.f);
        const mid = p0.clone().addScaledVector(u, this.L1), end = mid.clone().addScaledVector(f, this.L2);
        let h = f.clone().cross(u);
        if (h.length() < 0.05) { const a = end.clone().sub(p0).normalize(); h = a.clone().cross(pole.clone().addScaledVector(a, -pole.dot(a))); }
        ik = { mid, end, h: h.normalize() };
        tgt = end;
        if (spec.turn !== undefined) spec.pron = spec.turn * PI / 180;      // the forearm's own turn: -30 palm up, 60 hammer, 95 palm down
        else {
        const bar = d(spec.bar || [-1, 0, 0]);
        const g = f.clone().addScaledVector(bar, -f.dot(bar)).normalize();
        const x = bar.clone().multiplyScalar(sgn), z = g.negate(), y = z.clone().cross(x);
        Hd = mul(new THREE.Matrix4().makeBasis(x, y, z), this.Rref[S + 'Hand']); }
      } else if (spec.handle) {
        // hold a handle: `handle` is its centre, `bar` the direction of the thumb side along it
        const C = spec.rel === 'chest' ? mul(M.Spine2, inv(this.R.Spine2)) : null;      // a point on the standing figure's chest, carried along
        const h = mv(spec.handle), bar = mv(spec.bar || [-1, 0, 0]).normalize(); if (C) { h.applyMatrix4(C); bar.copy(dir(C, bar)); pole.copy(dir(C, pole)); }
        tgt = h.clone();
        for (let i = 0; i < 6; i++) {
          ik = twoBone(p0, tgt, pole, this.L1, this.L2);
          const f = ik.end.clone().sub(ik.mid).normalize();
          f.addScaledVector(bar, -f.dot(bar));
          if (f.length() < 1e-4) f.copy(orthogonal(bar));
          f.normalize();
          if (spec.cock) f.applyAxisAngle(bar, sgn * spec.cock);
          const x = bar.clone().multiplyScalar(sgn), z = f.clone().negate(), y = z.clone().cross(x);   // -y = palm
          Hd = mul(new THREE.Matrix4().makeBasis(x, y, z), this.Rref[S + 'Hand']);
          tgt = h.clone().addScaledVector(f, -PALM).addScaledVector(y, PALM_DEPTH);
        }
        ik = twoBone(p0, tgt, pole, this.L1, this.L2);
      } else {
        tgt = toPt(mv(spec.wrist));
        ik = twoBone(p0, tgt, pole, this.L1, this.L2);
        if (spec.handAbs) {
          let [rx, ry, rz] = spec.handAbs;
          if (mirrored) { ry = -ry; rz = -rz; }
          Hd = mul(Rz(rz), Ry(ry), Rx(rx), this.Rref[S + 'Hand']);
        }
      }
      const { mid, end, h } = ik;
      (M.miss ||= {})[S] = end.distanceTo(tgt);
      M[S + 'Arm'] = frame(p0, mid.clone().sub(p0), h);
      M[S + 'ForeArm'] = frame(mid, end.clone().sub(mid), h);
      const yf = end.clone().sub(mid).normalize();
      const roll0 = frame(mid.clone().addScaledVector(yf, this.rollAt), yf, h);
      let phi;
      if (Hd) {
        const q = new THREE.Quaternion().setFromRotationMatrix(mul(Hd, inv(rot(mul(roll0, P[S + 'Hand'])))));
        phi = 2 * Math.atan2(v3(q.x, q.y, q.z).dot(yf), q.w);
        phi = sgn * ((((sgn * phi + 1.6) % (2 * PI)) + 2 * PI) % (2 * PI) - 1.6);      // a forearm turns about 170 degrees, never past its limit and round
        M[S + 'ForeArmRoll'] = mul(roll0, Ry(phi));
        M[S + 'Hand'] = Hd.clone().setPosition(end);
      } else {
        phi = sgn * (spec.pron || 0);
        M[S + 'ForeArmRoll'] = mul(roll0, Ry(phi));
        const [ext, dev] = spec.hand || [0, 0];
        fk(S + 'Hand', mul(Ry(sgn * dev), Rx(ext)));
      }
      (M.pron ||= {})[S] = sgn * phi;
      const dphi = phi - this.restTwist[S];
      for (let k = 1; k < FORE_ROLLS; k++) M[S + 'ForeArmRoll' + k] = mul(M[S + 'ForeArm'], P[S + 'ForeArmRoll' + k], Ry(dphi * k / FORE_ROLLS));
      const twist = this.armTwist(S, sgn, M);
      M[S + 'ArmRoll'] = mul(M[S + 'Arm'], Ry(-twist));
      for (let k = 1; k < ARM_ROLLS; k++) M[S + 'ArmRoll' + k] = mul(M[S + 'Arm'], P[S + 'ArmRoll' + k], Ry(-twist * (1 - k / ARM_ROLLS)));
      const g = spec.grip ?? (spec.handle || spec.u ? 1 : 0), flat = spec.flat || 0;
      for (const [b, a, f] of [['Fingers1', 1.15, 0.2], ['Fingers2', 1.5, 0.6], ['Fingers3', 0.85, 0.12]]) {
        M[S + b] = mul(M[this.parent[S + b]], P[S + b], Rx(-a * g + f * flat));
      }
      fk(S + 'Thumb1', Q(0, sgn * 0.25 * g, -sgn * 0.75 * g));
      fk(S + 'Thumb2', Q(0, 0, -sgn * 0.55 * g));
      fk(S + 'Thumb3', Q(0, 0, -sgn * 0.55 * g));
      // where a held handle really is (x axis = along the handle), for the equipment to follow
      const hr = mul(rot(M[S + 'Hand']), inv(this.Rref[S + 'Hand']));
      const hx = new THREE.Vector3(), hy = new THREE.Vector3(), hz = new THREE.Vector3();
      hr.extractBasis(hx, hy, hz);
      M.grips[S] = new THREE.Matrix4().makeBasis(hx, hy, hz).setPosition(end.clone().addScaledVector(hz, -PALM).addScaledVector(hy, -PALM_DEPTH));

      // ---- leg
      spec = p['leg' + S]; mirrored = false;
      if (!spec && p.legs) { spec = p.legs; mirrored = sgn < 0; }
      spec = spec || {};
      const ml = (v) => (mirrored ? mirror(v3(v)) : v3(v));
      if (spec.ankle) {
        const h0 = pos(mul(M.Hips, P[S + 'UpLeg']));
        let t = ml(spec.ankle), pl = ml(spec.pole || [0, -1, 0]);
        if (spec.space === 'rest') { t = t.applyMatrix4(G); pl = dir(Gr, pl); }
        const L = twoBone(h0, t, pl, this.thigh, this.shin);
        (M.legMiss ||= {})[S] = L.end.distanceTo(t);
        M[S + 'UpLeg'] = frame(h0, L.mid.clone().sub(h0), L.h);
        M[S + 'Leg'] = frame(L.mid, L.end.clone().sub(L.mid), L.h);
      } else { fk(S + 'UpLeg'); fk(S + 'Leg'); }
      const [pitch, yaw = 0] = spec.footAbs || [null, 0];
      if (pitch !== null) M[S + 'Foot'] = mul(Rz(sgn * yaw), Rx(pitch), Rr[S + 'Foot']).setPosition(pos(mul(M[S + 'Leg'], P[S + 'Foot'])));
      else fk(S + 'Foot');
      if (spec.toeAbs) M[S + 'ToeBase'] = mul(Rz(sgn * yaw), Rr[S + 'ToeBase']).setPosition(pos(mul(M[S + 'Foot'], P[S + 'ToeBase'])));
      else fk(S + 'ToeBase');
    }
    return M;
  }

  armTwist(S, sgn, M) {
    const Lm = rot(mul(inv(mul(M[S + 'Shoulder'], this.P[S + 'Arm'])), M[S + 'Arm']));
    const Y = v3(0, 1, 0);
    const r = dir(inv(this.Rr[S + 'Arm']), v3(sgn, 0, 0));
    const d = dir(Lm, Y);
    const F0 = new THREE.Quaternion().setFromUnitVectors(r, d).multiply(new THREE.Quaternion().setFromUnitVectors(Y, r));
    const q = F0.invert().multiply(new THREE.Quaternion().setFromRotationMatrix(Lm));
    return wrap(2 * Math.atan2(q.y, q.w));
  }

  /** Write a solved pose onto the three.js bones. */
  apply(M) {
    const loc = new THREE.Vector3(), s = new THREE.Vector3();
    for (const n of this.order) {
      const b = this.bones.get(n);
      const local = this.parent[n] ? mul(inv(M[this.parent[n]]), M[n]) : mul(TO_GLTF, M[n]);
      local.decompose(loc, b.quaternion, s);
      b.position.copy(loc);
    }
  }
}

const smoother = (u) => u * u * u * (u * (u * 6 - 15) + 10);
/** Timing curve [(seconds, progress, phase)] -> {s, phase} at time t. */
export function sampleCurve(curve, t) {
  for (let i = 1; i < curve.length; i++) {
    const [t0, s0] = curve[i - 1], [t1, s1, phase] = curve[i];
    if (t <= t1 + 1e-9) return { s: t1 > t0 ? s0 + (s1 - s0) * smoother((t - t0) / (t1 - t0)) : s1, phase };
  }
  return { s: curve.at(-1)[1], phase: curve.at(-1)[2] };
}
