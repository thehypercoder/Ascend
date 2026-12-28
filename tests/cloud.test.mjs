// The phone backend against a stand-in for the page's database, photo store and Claude.
import test from 'node:test';
import assert from 'node:assert/strict';
const store = new Map([['app/core', { profile: { height: 180 }, tweaks: {}, avoid: [], bought: {}, meals: {} }], ['app/weights', { list: [{ date: '2026-12-26', kg: 80 }] }]]);
const subs = [], ls = {}, blobs = new Map(); let online = true, answer = null, asked = null;
const freeze = (o) => { if (o && typeof o === 'object') { Object.values(o).forEach(freeze); Object.freeze(o); } return o; };
const snap = (c) => ({ metadata: { fromCache: false }, docs: [...store].filter(([p]) => p.startsWith(`${c}/`)).map(([p, v]) => ({ id: p.split('/')[1], data: () => freeze(structuredClone(v)) })) });
const push = () => subs.forEach(([c, f]) => f(snap(c)));
const need = () => { if (!online) throw { code: 'unavailable' }; };
const api = {
  db: { doc: (p) => ({ set: async (v) => { need(); store.set(p, structuredClone(v)); push(); }, delete: async () => { need(); store.delete(p); push(); } }), collection: (c) => ({ onSnapshot: (f) => { subs.push([c, f]); setTimeout(() => f(snap(c)), 5); } }) },
  assets: { upload: async (b) => { const id = `b${blobs.size}`; blobs.set(id, b); return { id }; }, delete: async (id) => { blobs.delete(id); } },
  sample: { json: async (prompt, opt) => { asked = { prompt, opt }; opt.onText?.({ text: '{"reply":"Go' }); if (answer instanceof Error || answer?.code) throw answer; return answer; }, limits: async () => ({ images: { maxCount: 5 } }) },
};
Object.defineProperty(globalThis, 'localStorage', { value: { getItem: (k) => ls[k] ?? null, setItem: (k, v) => { ls[k] = v; }, removeItem: (k) => { delete ls[k]; } }, configurable: true });
globalThis.window = { claude: { use: async (n) => api[n] } }; globalThis.addEventListener = () => {}; globalThis.document = { addEventListener() {}, hidden: false };
const cloud = await import('../src/cloud.js'), wait = (ms = 30) => new Promise((r) => setTimeout(r, ms));

test('opens the saved data, saves changes, and survives a lost connection', async () => {
  const s = await cloud.getState(); assert.equal(s.profile.height, 180); assert.equal(s.weights[0].kg, 80);
  await cloud.act('weight', { date: '2026-12-27', kg: 79.2 }); await wait(); assert.equal(store.get('app/weights').list.length, 2);
  let warned = ''; cloud.onChange(() => {}, (m) => { warned = m; });
  online = false; const n = await cloud.act('food', { date: '2026-12-26', items: [{ name: 'Egg', amount: '1', kcal: 70, protein: 6, carbs: 0, fat: 5 }] });
  assert.equal(n.foods.length, 1); await wait(); assert.match(warned, /No connection/); assert.ok(ls['ascend-waiting'].includes('Egg')); assert.ok(!store.has('foods/2026-12-26'));
  online = true; await cloud.act('weight', { date: '2026-12-28', kg: 79 }); await wait(); assert.equal(store.get('foods/2026-12-26').list[0].name, 'Egg'); assert.equal(ls['ascend-waiting'], undefined);
});
test('photos go to the photo store and removing one deletes it', async () => {
  let s = await cloud.addPhoto(new Blob(['x'], { type: 'image/jpeg' }), 'front', '2026-12-26'); await wait(); assert.equal(s.photos.length, 1); assert.equal(blobs.size, 1); assert.equal(store.get('app/photos').list.length, 1);
  s = await cloud.removePhoto(s.photos[0].id); await wait(); assert.equal(s.photos.length, 0); assert.equal(blobs.size, 0);
});
test('coach answers are streamed and saved; refusals become plain messages', async () => {
  answer = { reply: 'Go push.', actions: [] }; const parts = []; const s = await cloud.coach('What today?', (t) => parts.push(t));
  assert.deepEqual(parts, ['Go']); assert.ok(JSON.stringify(s.chat).includes('Go push.')); assert.ok(asked.prompt.includes('What today?')); assert.equal(asked.opt.cache, false);
  answer = { reply: 'test', actions: [] }; await assert.rejects(cloud.coach('Hm?'), /did not answer/);
  answer = { code: 'rate_limited' }; await assert.rejects(cloud.coach('Again?'), /limit/); assert.equal(JSON.stringify(cloud.split(s)['app/chat']).includes('Again?'), false);
});
