// Inside the iPhone app (see ios/), the app itself keeps the data, the photos and the connection to Claude.
// This gives src/cloud.js the same three things it gets from the page on claude.ai: db, assets and sample.
const app = globalThis.window?.webkit?.messageHandlers?.ascend;
export const NATIVE = !!app;
if (app) {
  const call = (op, v = {}) => app.postMessage({ op, ...v }).catch((e) => { throw Object.assign(new Error(e.message), { code: e.message }); });
  const base64 = (blob) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = () => no(r.error); r.readAsDataURL(blob); });
  let docs = null; const loaded = call('load').then((t) => { docs = t; });
  const db = {
    doc: (path) => ({ set: (v) => call('save', { path, text: JSON.stringify(v) }), delete: () => call('drop', { path }) }),
    collection: (c) => ({ onSnapshot: (ok, fail) => { loaded.then(() => ok({ metadata: { fromCache: false }, docs: Object.keys(docs).filter((p) => p.startsWith(`${c}/`)).map((p) => ({ id: p.slice(c.length + 1), data: () => JSON.parse(docs[p]) })) })).catch(fail); } }),
  };
  const assets = { upload: async (blob) => ({ id: await call('photo', { data: await base64(blob) }) }), delete: (id) => call('dropPhoto', { id }) };
  const listening = {}; window.ascendText = (id, text) => listening[id]?.({ text });
  const sample = {
    limits: async () => ({ images: { maxCount: 10 } }),
    json: async (prompt, { images = [], onText } = {}) => {
      const id = crypto.randomUUID(); if (onText) listening[id] = onText;
      try {
        const t = await call('ask', { id, prompt, images: await Promise.all(images.map(base64)) });
        try { return JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); } catch { throw Object.assign(new Error('invalid_json'), { code: 'invalid_json' }); }
      } finally { delete listening[id]; }
    },
  };
  window.claude = { use: async (name) => ({ db, assets, sample })[name] ?? null };
  crypto.randomUUID ??= () => '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (+c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (+c / 4)))).toString(16));
  Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: async () => { await call('awake', { on: true }); return { release: () => call('awake', { on: false }) }; } } });
  navigator.vibrate = () => { call('buzz'); return true; };
}
