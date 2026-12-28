import fs from 'node:fs';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { PoseSolver } from '../src/three/solver.js';
globalThis.self ??= globalThis;
export async function load(file) {
  const b = fs.readFileSync(file);
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), '');
}
export async function rig() {
  const g = await load(new URL('../public/anatomy/body.high.glb', import.meta.url));
  let sk; g.scene.traverse((n) => { if (n.isSkinnedMesh && !sk) sk = n; });
  return { scene: g.scene, solver: new PoseSolver(sk.skeleton) };
}
