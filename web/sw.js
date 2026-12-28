// Keeps the whole app on the phone, so it opens without signal. FILES is filled in by web/build.mjs: {path: hash of its content}.
const FILES = {}, CACHE = 'ascend';
const key = (p) => new URL(`${p}?v=${FILES[p]}`, registration.scope).href;
self.addEventListener('install', (e) => e.waitUntil((async () => {
  const c = await caches.open(CACHE), todo = Object.keys(FILES);
  await Promise.all(Array.from({ length: 6 }, async () => { for (let p; (p = todo.pop());) if (!(await c.match(key(p)))) { const r = await fetch(key(p), { cache: 'no-cache' }); if (!r.ok) throw new Error(p); await c.put(key(p), r); } }));
  await skipWaiting();
})()));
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
  if (FILES[p]) e.respondWith(caches.open(CACHE).then((c) => c.match(key(p))).then((r) => r || fetch(e.request)));
});
