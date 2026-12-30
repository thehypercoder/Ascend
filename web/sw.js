// Keeps the whole app on the phone, so it opens without signal. FILES is filled in by web/build.mjs: {path: hash of its content}.
// The app is fetched before it is installed, so an update is quick. The food pictures follow in the background, and one you look at is kept at once.
const FILES = {}, CACHE = 'ascend', LATER = /^(ing|meals)\//;
const key = (p) => new URL(`${p}?v=${FILES[p]}`, registration.scope).href;
const get = async (c, p) => { const r = await fetch(key(p), { cache: 'no-cache' }); if (!r.ok) throw new Error(p); await c.put(key(p), r.clone()); return r; };
async function fill(want) {
  const c = await caches.open(CACHE), have = new Set((await c.keys()).map((r) => r.url)), todo = Object.keys(FILES).filter((p) => want(p) && !have.has(key(p)));
  await Promise.all(Array.from({ length: 6 }, async () => { for (let p; (p = todo.shift());) await get(c, p); }));
}
self.addEventListener('install', (e) => e.waitUntil(fill((p) => !LATER.test(p)).then(() => skipWaiting())));
let filling = null;      // the open app asks for the pictures; one that stopped halfway goes on the next time
self.addEventListener('message', (e) => { if (e.data === 'pictures') e.waitUntil(filling ||= fill((p) => LATER.test(p)).catch(() => {}).finally(() => { filling = null; })); });
// A new version takes over as soon as it is complete, and reopens the app so it shows. What you logged is already saved by then.
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  const c = await caches.open(CACHE), keep = new Set(Object.keys(FILES).map(key));
  const old = (await c.keys()).filter((r) => !keep.has(r.url));
  await Promise.all(old.map((r) => c.delete(r)));
  await clients.claim();
  if (old.length) for (const w of await clients.matchAll({ type: 'window' })) w.navigate(w.url).catch(() => {});
})()));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || !u.href.startsWith(registration.scope)) return;
  const p = decodeURI(u.href.slice(registration.scope.length).split(/[?#]/)[0]) || 'index.html';
  if (FILES[p]) e.respondWith(caches.open(CACHE).then(async (c) => (await c.match(key(p))) || get(c, p).catch(() => fetch(e.request))));
});
