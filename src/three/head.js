// A smooth sculpted head over the anatomy model's open face, so the figure reads as an athlete, not a skeleton.
import * as THREE from 'three';

// height above the Head bone, half width, back, front (metres, measured on the model)
const ROWS = [[-0.056, 0.012, 0.05, 0.088], [-0.051, 0.028, 0.018, 0.106], [-0.041, 0.041, -0.006, 0.116], [-0.026, 0.0525, -0.026, 0.119], [-0.008, 0.061, -0.044, 0.119], [0.012, 0.0665, -0.062, 0.12], [0.032, 0.07, -0.076, 0.121], [0.052, 0.0735, -0.086, 0.12], [0.072, 0.0765, -0.093, 0.1185], [0.092, 0.0782, -0.0965, 0.1175], [0.11, 0.0778, -0.0965, 0.115], [0.128, 0.0748, -0.0925, 0.1085], [0.146, 0.0685, -0.084, 0.0975], [0.162, 0.0585, -0.0705, 0.082], [0.175, 0.0445, -0.052, 0.0625], [0.184, 0.027, -0.028, 0.04], [0.189, 0.0005, 0.005, 0.006]];
const g = (x, m, s) => Math.exp(-(((x - m) / s) ** 2));

export function createHead(bone, bonePos) {
  const N = 112, curve = (k) => new THREE.CatmullRomCurve3(ROWS.map((r) => new THREE.Vector3(r[0], r[k], 0)));
  const c = [1, 2, 3].map(curve), rows = 120, pos = [], idx = [];
  for (let j = 0; j <= rows; j++) {
    const t = j / rows, [w, b, f] = c.map((q) => q.getPoint(t).y), y = c[0].getPoint(t).x, mid = b * 0.42 + f * 0.58;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2, s = Math.sin(a), k = Math.cos(a), e = 0.8;
      const x = Math.sign(s) * Math.abs(s) ** e * w; let z = mid + Math.sign(k) * Math.abs(k) ** e * (k > 0 ? f - mid : mid - b);
      if (k > 0) {      // brow, eye sockets, nose, lips, chin
        z += 0.019 * g(x, 0, 0.0095 + 0.004 * g(y, 0.026, 0.01)) * g(y, 0.03, y > 0.03 ? 0.028 : 0.01) + 0.006 * g(y, 0.076, 0.011) * g(Math.abs(x), 0.026, 0.026);
        z -= 0.0115 * g(y, 0.058, 0.011) * g(Math.abs(x), 0.031, 0.015) + 0.006 * g(y, 0.012, 0.02) * g(Math.abs(x), 0.05, 0.016);
        z += 0.0055 * g(y, 0.007, 0.005) * g(x, 0, 0.019) + 0.0055 * g(y, -0.006, 0.005) * g(x, 0, 0.017) - 0.004 * g(y, 0.0005, 0.0025) * g(x, 0, 0.021) + 0.006 * g(y, -0.034, 0.012) * g(x, 0, 0.02);
      }
      pos.push(x, y, z);
      if (j < rows) { const p = j * N + i, q = j * N + ((i + 1) % N); idx.push(p, q, p + N, q, q + N, p + N); }
    }
  }
  for (let i = 0; i < pos.length; i++) pos[i] = i % 3 === 1 ? pos[i] * (pos[i] > 0.09 ? 0.94 : 1) + (pos[i] > 0.09 ? 0.0054 : 0) : pos[i] * 0.96;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  bone.scale.setScalar(0.88); bone.updateWorldMatrix(true, true);      // the anatomy head shrinks out of sight inside
  geo.applyMatrix4(new THREE.Matrix4().makeTranslation(bonePos)).applyMatrix4(bone.matrixWorld.clone().invert());
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: new THREE.Color(0.085, 0.074, 0.075), roughness: 0.42, metalness: 0.15, envMapIntensity: 0.9 }));
  m.castShadow = m.receiveShadow = true; m.frustumCulled = false; bone.add(m);
  for (const side of [-1, 1]) {
    const ear = new THREE.TorusGeometry(0.0165, 0.0062, 10, 28); ear.scale(0.72, 1.22, 0.75); ear.rotateY(Math.PI / 2 - side * 0.38); ear.rotateX(-0.12);
    const core = new THREE.SphereGeometry(0.014, 16, 12); core.scale(0.3, 1.2, 0.8); core.translate(-side * 0.003, 0, 0);
    for (const q of [ear, core]) { q.translate(side * 0.0752, 0.047, 0.004).applyMatrix4(new THREE.Matrix4().makeTranslation(bonePos)).applyMatrix4(bone.matrixWorld.clone().invert()); const e = new THREE.Mesh(q, m.material); e.castShadow = e.receiveShadow = true; e.frustumCulled = false; bone.add(e); }
  }
  return m;
}
