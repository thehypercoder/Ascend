// The 3D figure must look right: no arm through the body, nobody inside a bench, no weight in a chest,
// hands that stay on the bar and forearms that turn like real ones. Every exercise, five moments of a rep.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { rig } from './rig.mjs';
import { Kit } from '../src/three/kit.js';
import { createHead } from '../src/three/head.js';
import { MOVEMENTS } from '../src/three/movements.js';

const V = THREE.Vector3, CELL = 0.05, SIDES = ['Left', 'Right'], cell = (v) => Math.floor(v / CELL), key = (a, b, c) => ((a + 128) * 256 + b + 128) * 256 + c + 128;
const RIGID = ['bench_press', 'lat_pulldown', 'tbar_row', 'cable_row', 'pull_up', 'straight_arm_pulldown', 'preacher_curl', 'triceps_pushdown', 'hanging_leg_raise', 'db_overhead_extension', 'seated_db_extension', 'weighted_crunch'];
const partOf = (b) => (/Thumb|Fingers|Hand/.test(b) ? 'hand' : /ForeArm/.test(b) ? 'fore' : /Arm/.test(b) ? 'upper' : /Shoulder|Spine|Hips/.test(b) ? 'torso' : /Head|Neck/.test(b) ? 'head' : /UpLeg/.test(b) ? 'thigh' : /Foot|Toe/.test(b) ? 'foot' : 'shin');

/** The skin of the figure as points with an outward direction, sorted by body part. */
function skin(scene, bones) {
  const at = {}, all = {}, parts = {}; for (const [k, b] of bones) at[k] = b.getWorldPosition(new V());
  const line = { torso: ['Hips', 'Neck'], head: ['Neck', 'Head'], upper: ['Arm', 'ForeArm'], fore: ['ForeArm', 'Hand'], hand: ['Hand', 'Fingers2'], thigh: ['UpLeg', 'Leg'], shin: ['Leg', 'Foot'], foot: ['Foot', 'ToeBase'] }, v = new V();
  scene.traverse((m) => {
    if (!m.isSkinnedMesh) return; const { position, skinIndex, skinWeight, normal } = m.geometry.attributes, names = m.skeleton.bones.map((b) => b.name), s = 1 / (m.skeleton.boneInverses[0].getMaxScaleOnAxis() || 1);
    for (let i = 0; i < position.count; i += 4) {
      let w = 0, b = 0; for (let k = 0; k < 4; k++) { const q = skinWeight.getComponent(i, k); if (q > w) { w = q; b = skinIndex.getComponent(i, k); } }
      const name = names[b]; if (name === 'Head') continue; const part = partOf(name), side = name.startsWith('Left') ? 'Left' : name.startsWith('Right') ? 'Right' : '', mid = part === 'torso' || part === 'head';
      m.getVertexPosition(i, v); const [A, B] = line[part].map((n) => at[(mid ? '' : side) + n]), d = B.clone().sub(A), t = v.clone().sub(A).dot(d) / d.lengthSq(), r = v.clone().sub(A.clone().addScaledVector(d, mid ? t : Math.max(0, Math.min(1, t))));
      const len = r.length(), bin = `${Math.round(t * (mid ? 45 : 26))}|${Math.round(Math.atan2(r.x, r.z) / (Math.PI / (mid ? 26 : 14)))}`; (all[part + (mid ? '' : side)] ||= []).push({ m, i, s, len, bin, n0: new V().fromBufferAttribute(normal, i), P: new V(), N: new V() });
    }
  });
  for (const [k, list] of Object.entries(all)) { const far = {}; for (const o of list) far[o.bin] = Math.max(far[o.bin] || 0, o.len); parts[k] = list.filter((o) => o.len > far[o.bin] - 0.004); }      // only the outer shell
  bones.get('Head').traverse((m) => { if (m.isMesh && !m.isSkinnedMesh) for (let i = 0; i < m.geometry.attributes.position.count; i += 7) (parts.head ||= []).push({ m, i, rigid: true, n0: new V().fromBufferAttribute(m.geometry.attributes.normal, i), P: new V(), N: new V() }); });
  return parts;
}
const p1 = new V(), p2 = new V();
function place(o) {
  const pos = o.m.geometry.attributes.position; p1.fromBufferAttribute(pos, o.i);
  if (o.rigid) { o.P.copy(p1).applyMatrix4(o.m.matrixWorld); o.N.copy(o.n0).transformDirection(o.m.matrixWorld); return; }
  p2.copy(p1).addScaledVector(o.n0, 0.01 * o.s); o.m.applyBoneTransform(o.i, p1); o.m.applyBoneTransform(o.i, p2); o.P.copy(p1).applyMatrix4(o.m.matrixWorld); o.N.copy(p2).applyMatrix4(o.m.matrixWorld).sub(o.P).normalize();
}
const grid = (list) => { const h = new Map(), box = new THREE.Box3(); for (const o of list) { const k = key(cell(o.P.x), cell(o.P.y), cell(o.P.z)); (h.get(k) || h.set(k, []).get(k)).push(o); box.expandByPoint(o.P); } h.box = box; return h; };
/** How deep point p is inside the part (0 = outside). The six nearest skin points vote. */
function inside(h, p) {
  if (!h.box.containsPoint(p)) return 0; const near = [], x = cell(p.x), y = cell(p.y), z = cell(p.z);
  for (let R = 1; R <= 2 && !near.length; R++) for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) for (let k = -R; k <= R; k++) for (const o of h.get(key(x + i, y + j, z + k)) || []) near.push([o.P.distanceToSquared(p), o]);
  if (!near.length) return 0; near.sort((a, b) => a[0] - b[0]); let vote = 0, depth = 0; const n = Math.min(6, near.length);
  for (let q = 0; q < n; q++) { const [d2, o] = near[q], e = Math.sqrt(d2) || 1e-6, c = p2.copy(p).sub(o.P).dot(o.N) / e; vote += c / n; depth += c * e / n; }
  return vote < -0.45 ? -depth : 0;
}

test('nothing goes through anything in the 3D exercises', async () => {
  const { scene, solver } = await rig(); scene.updateMatrixWorld(true); createHead(solver.bones.get('Head'), solver.bones.get('Head').getWorldPosition(new V())); scene.updateMatrixWorld(true);
  const parts = skin(scene, solver.bones), skeletons = new Set(); scene.traverse((m) => m.isSkinnedMesh && skeletons.add(m.skeleton));
  const bad = [], inv = new THREE.Matrix4(), q = new V(), c = new V();
  for (const [id, move] of Object.entries(MOVEMENTS)) {
    const kit = new Kit(), follow = move.build(kit), worst = {}, note = (what, d, s) => { if (d > (worst[what]?.d || 0)) worst[what] = { d, s }; }; let width;
    for (const s of [0, 0.25, 0.5, 0.75, 1]) {
      const M = solver.solve(move.pose(s)); solver.apply(M); scene.updateMatrixWorld(true); skeletons.forEach((k) => k.update()); follow({ grips: M.grips, s }); kit.root.updateMatrixWorld(true);
      for (const list of Object.values(parts)) list.forEach(place);
      const body = Object.fromEntries(['torso', 'head', 'thighLeft', 'thighRight', 'shinLeft', 'shinRight'].map((k) => [k, grid(parts[k])]));
      for (const S of SIDES) for (const a of ['upper', 'fore', 'hand']) { const joint = solver.bones.get(`${S}Arm`).getWorldPosition(c); for (let i = 0; i < parts[a + S].length; i += 2) { const P = parts[a + S][i].P; if (a === 'upper' && P.distanceTo(joint) < 0.17) continue; for (const [k, h] of Object.entries(body)) note(`${a} arm in ${k}`, inside(h, P), s); } }
      kit.root.traverse((m) => {
        if (!m.isMesh || m.geometry.type === 'TorusGeometry' || m.geometry.type === 'SphereGeometry') return; const g = m.geometry, cyl = g.type === 'CylinderGeometry', r = g.parameters.radiusTop; g.boundingBox || g.computeBoundingBox(); const b = g.boundingBox.max, sc = p1.setFromMatrixScale(m.matrixWorld).y;
        if (cyl && r < 0.03) { for (let i = 0; i <= 24; i++) { q.set(0, (i / 24 - 0.5) * g.parameters.height, 0).applyMatrix4(m.matrixWorld); for (const [k, h] of Object.entries(body)) note(`${r < 0.006 ? 'cable' : 'bar'} through ${k}`, inside(h, q), s); } return; }
        inv.copy(m.matrixWorld).invert(); const reach = cyl ? Math.hypot(r, b.y * sc) : b.length(); c.setFromMatrixPosition(m.matrixWorld);
        for (const [k, list] of Object.entries(parts)) { if (k.startsWith('hand')) continue; for (const o of list) { if (o.P.distanceToSquared(c) > reach * reach) continue; q.copy(o.P).applyMatrix4(inv); note(`${k} in ${cyl ? 'weight' : 'equipment'}`, cyl ? Math.min(r - Math.hypot(q.x, q.z), (b.y - Math.abs(q.y)) * sc) : Math.min(b.x - Math.abs(q.x), b.y - Math.abs(q.y), b.z - Math.abs(q.z)), s); } }
      });
      for (const list of Object.values(parts)) for (const o of list) note('below the floor', -o.P.y, s);
      const L = c.setFromMatrixPosition(M.grips.Left).distanceTo(q.setFromMatrixPosition(M.grips.Right)); width ??= L; if (RIGID.includes(id)) note('hands slide along the bar', Math.abs(L - width), s);
    }
    kit.dispose(); for (const [what, { d, s }] of Object.entries(worst)) if (d > 0.018) bad.push(`${id}: ${what} ${(d * 100).toFixed(1)} cm at ${s}`);
  }
  assert.deepEqual(bad, []);
});

test('forearms turn like real ones, hands and feet get where they should', async () => {
  const { solver } = await rig(), bad = [];
  for (const [id, move] of Object.entries(MOVEMENTS)) { let was = {}; for (let i = 0; i <= 40; i++) { const M = solver.solve(move.pose(i / 40)); for (const S of SIDES) {
    const turn = M.pron[S] * 180 / Math.PI; if (turn < -60 || turn > 160) bad.push(`${id}: forearm at ${turn.toFixed(0)}°`); if (was[S] !== undefined && Math.abs(turn - was[S]) > 20) bad.push(`${id}: forearm jumps ${Math.abs(turn - was[S]).toFixed(0)}°`); was[S] = turn;
    if (M.miss[S] > 0.01) bad.push(`${id}: hand ${(M.miss[S] * 100).toFixed(1)} cm off`); if (M.legMiss?.[S] > 0.01) bad.push(`${id}: foot ${(M.legMiss[S] * 100).toFixed(1)} cm off`); } } }
  assert.deepEqual([...new Set(bad)], []);
});
