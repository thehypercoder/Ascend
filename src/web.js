// The version on the public link (npm run web). The website holds only the app: your data, photos and Claude key are kept
// in this browser's own storage. This gives src/cloud.js what it gets from the page on claude.ai: db, assets and sample.
export const WEB = !!import.meta.env?.VITE_WEB;
/** Photos, body analysis and the coach need Claude. The public version is workouts and meals only. */
export const AI = !WEB;
const wrap = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
// Each profile on this device has a database of its own, so two people never see or change each other's data.
// The first profile uses the database Ascend always had, so nothing logged before profiles existed is lost.
export const PROFILES = WEB && !globalThis.window?.webkit?.messageHandlers?.ascend;
let me = null, opened = null;
export const waitKey = () => (me?.id ? `ascend-waiting-${me.id}` : 'ascend-waiting');
const open = () => (opened ||= wrap(Object.assign(indexedDB.open(me?.id ? `ascend-${me.id}` : 'ascend', 1), { onupgradeneeded: (e) => { for (const s of ['docs', 'photos', 'keys']) e.target.result.createObjectStore(s); } })));
/** Runs in one transaction and waits until it is really saved. */
async function store(name, mode, fn) {
  const t = (await open()).transaction(name, mode), out = await fn((n) => t.objectStore(n));
  if (mode === 'readwrite') await new Promise((ok, no) => { t.oncomplete = ok; t.onerror = t.onabort = () => no(Object.assign(new Error('storage'), { code: t.error?.name === 'QuotaExceededError' ? 'quota_exceeded' : 'storage' })); });
  return out;
}
const all = (name) => store(name, 'readonly', async (s) => { const [k, v] = await Promise.all([wrap(s(name).getAllKeys()), wrap(s(name).getAll())]); return Object.fromEntries(k.map((x, i) => [x, v[i]])); });
const put = (name, k, v) => store(name, 'readwrite', (s) => { s(name).put(v, k); });
const drop = (name, k) => store(name, 'readwrite', (s) => { s(name).delete(k); });

const list = async (fn) => {
  const d = await wrap(Object.assign(indexedDB.open('ascend-profiles', 1), { onupgradeneeded: (e) => e.target.result.createObjectStore('all') }));
  try { const t = d.transaction('all', fn ? 'readwrite' : 'readonly'), s = t.objectStore('all'), [all, now] = await Promise.all([wrap(s.get('list')), wrap(s.get('me'))]), out = { all: all || [], me: now }; if (fn) { fn(out); s.put(out.all, 'list'); s.put(out.me ?? null, 'me'); await new Promise((ok, no) => { t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error); }); } return out; } finally { d.close(); }
};
/** Only this scrambled form of a password is kept, never the password. */
async function scramble(password, salt) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  return [...new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new Uint8Array(salt), iterations: 600000 }, k, 256))].map((b) => b.toString(16).padStart(2, '0')).join('');
}
const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
/** Who is logged in here: {me, names}. */
export async function whoIsHere() { navigator.storage?.persist?.().catch(() => {}); const l = await list(); me = l.all.find((p) => p.id === l.me) || null; return { me: me && { name: me.name }, names: l.all.map((p) => p.name) }; }
export async function createProfile(name, password) {
  name = name.trim().replace(/\s+/g, ' ');
  if (!/^[\p{L}\p{N}._ -]{2,24}$/u.test(name)) throw new Error('Use 2 to 24 letters or numbers for your username.');
  if (password.length < 6) throw new Error('Use at least 6 characters for your password.');
  const salt = [...crypto.getRandomValues(new Uint8Array(16))], hash = await scramble(password, salt); let taken = false, made = null;
  await list((l) => { taken = l.all.some((p) => same(p.name, name)); if (taken) return; made = { id: l.all.some((p) => p.id === '') ? crypto.randomUUID() : '', name, salt, hash }; l.all.push(made); l.me = made.id; });
  if (taken) throw new Error('That username is already on this phone. Log in, or pick another one.');
  me = made; return { name };
}
export async function logIn(name, password) {
  const p = (await list()).all.find((x) => same(x.name, name));
  if (!p || (await scramble(password, p.salt)) !== p.hash) throw new Error('That username and password do not match a profile on this phone.');
  await list((l) => { l.me = p.id; }); me = p; return { name: p.name };
}
export async function logOut() { await list((l) => { l.me = null; }); location.hash = ''; location.reload(); }

const code = (c) => Object.assign(new Error(c), { code: c });
const dataUrl = (blob) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(blob); });

/** Asks for the Claude key once. It is saved only in this browser and sent only to Claude. */
function askKey() {
  return new Promise((done) => {
    const d = document.createElement('dialog'); d.className = 'key';
    d.innerHTML = '<form method="dialog"><h2>Add your Claude API key</h2><p>Meal photos and the coach use Claude. Create a key on <a href="https://platform.claude.com/settings/keys" target="_blank" rel="noreferrer">platform.claude.com</a> and set a low spending limit there. The key stays on this phone.</p><input type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="sk-ant-…" aria-label="Claude API key"><div><button class="chip" value="">Not now</button><button class="go" value="save">Save</button></div></form>';
    d.addEventListener('close', () => { const k = d.returnValue === 'save' ? d.querySelector('input').value.trim() : ''; d.remove(); done(k); });
    document.body.append(d); d.showModal();
  });
}
const readKey = () => store('keys', 'readonly', (s) => wrap(s('keys').get('claude')));
export const hasKey = async () => !!(await readKey());
export const forgetKey = () => drop('keys', 'claude');

async function json(prompt, { images = [], onText, detail } = {}) {
  let key = await readKey();
  if (!key) { key = await askKey(); if (!key) throw code('no_key'); await put('keys', 'claude', key); }
  let Anthropic; try { ({ default: Anthropic } = await import('@anthropic-ai/sdk')); } catch { throw code('offline'); }
  let m;
  try {
    const pictures = (await Promise.all(images.map(dataUrl))).map((u) => ({ type: 'image', source: { type: 'base64', media_type: u.slice(5, u.indexOf(';')), data: u.slice(u.indexOf(',') + 1) } }));
    // The key is the user's own, typed on this device, so using it from the browser exposes it to nobody else.
    const stream = new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true }).beta.messages.stream({
      // body photos are looked at rarely and need the sharpest eye
      ...(detail ? { model: 'claude-opus-5-6', max_tokens: 32000, output_config: { effort: 'high' } } : { model: 'claude-sonnet-5-6', max_tokens: 16000, output_config: { effort: 'medium' } }), betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
      messages: [{ role: 'user', content: [...pictures, { type: 'text', text: prompt }] }],
    });
    if (onText) stream.on('text', (_, text) => onText({ text }));
    m = await stream.finalMessage();
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) { await forgetKey(); throw code('bad_key'); }
    if (e instanceof Anthropic.RateLimitError || e?.status === 529) throw code('rate_limited');
    if (e instanceof Anthropic.APIConnectionError) throw code('offline');
    if (e?.status === 402 || e?.error?.error?.type === 'billing_error' || /credit balance/i.test(e?.message)) throw code('no_credit');
    throw code(images.length && e instanceof Anthropic.BadRequestError ? 'image_rejected' : 'failed');
  }
  if (m.stop_reason === 'refusal') throw code('refused');
  const t = m.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  if (m.stop_reason !== 'end_turn') throw code('failed');
  try { return JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); } catch { throw code('invalid_json'); }
}

const urls = {};
export const blobUrl = (id) => urls[id] || '';
if (PROFILES) {
  let reading = null; const loaded = () => (reading ||= (async () => {      // starts once someone is logged in
    const [docs, photos] = await Promise.all([all('docs'), all('photos')]);
    for (const [id, b] of Object.entries(photos)) urls[id] = URL.createObjectURL(b);
    return docs;
  })());
  const db = {
    doc: (path) => ({ set: (v) => put('docs', path, v), delete: () => drop('docs', path) }),
    collection: (c) => ({ onSnapshot: (ok, fail) => { loaded().then((docs) => ok({ metadata: { fromCache: false }, docs: Object.keys(docs).filter((p) => p.startsWith(`${c}/`)).map((p) => ({ id: p.slice(c.length + 1), data: () => docs[p] })) })).catch(fail); } }),
  };
  const assets = {
    upload: async (blob) => { const id = crypto.randomUUID(); await put('photos', id, blob); urls[id] = URL.createObjectURL(blob); return { id }; },
    delete: async (id) => { await drop('photos', id); URL.revokeObjectURL(urls[id]); delete urls[id]; },
  };
  window.claude = { use: async (name) => ({ db, assets, sample: AI ? { limits: async () => ({ images: { maxCount: 16 } }), json } : null })[name] ?? null };
  // iPhones keep an app frozen for days, so look for a new version on every return to it, but never in the middle of a workout.
  const pictures = () => navigator.serviceWorker.ready.then((r) => r.active.postMessage('pictures'));      // the rest of the food pictures, for when there is no signal
  if (import.meta.env.PROD) navigator.serviceWorker?.register('./sw.js').then((r) => { pictures(); document.addEventListener('visibilitychange', () => { if (document.hidden) return; pictures(); if (!location.hash.startsWith('#/workout')) r.update().catch(() => {}); }); }).catch(() => {});
}

/** Everything except the Claude key, as one file. */
export async function backup() {
  const [docs, photos] = await Promise.all([all('docs'), all('photos')]), parts = [`{"app":"ascend","version":1,"docs":${JSON.stringify(docs)},"photos":{`];
  let i = 0; for (const [id, b] of Object.entries(photos)) parts.push(`${i++ ? ',' : ''}${JSON.stringify(id)}:${JSON.stringify(await dataUrl(b))}`);
  parts.push('}}');
  return new File(parts, `ascend-backup-${new Date().toLocaleDateString('en-CA')}.json`, { type: 'application/json' });
}
/** Checks a backup file and returns what is in it, or throws. */
export async function readBackup(file) {
  let b; try { b = JSON.parse(await file.text()); } catch { b = null; }
  const ok = b?.app === 'ascend' && b.version === 1 && b.docs && b.photos && Object.entries(b.docs).every(([p, v]) => /^(app|logs|foods|analyses)\/[\w-]+$/.test(p) && v && typeof v === 'object') && Object.entries(b.photos).every(([id, u]) => /^[\w-]+$/.test(id) && /^data:image\/[a-z0-9.+-]+;base64,/i.test(u));
  if (!ok) throw new Error('That is not an Ascend backup.');
  return b;
}
const toBlob = (u) => { const s = atob(u.slice(u.indexOf(',') + 1)), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return new Blob([a], { type: u.slice(5, u.indexOf(';')) }); };
/** Replaces everything here with the backup, all or nothing. */
export async function restore(b) {
  const photos = Object.entries(b.photos).map(([id, u]) => [id, toBlob(u)]);
  await store(['docs', 'photos'], 'readwrite', (s) => { s('docs').clear(); s('photos').clear(); for (const [p, v] of Object.entries(b.docs)) s('docs').put(v, p); for (const [id, x] of photos) s('photos').put(x, id); });
}
/** iPhones keep a website and its home screen app apart, so the app must be opened from the home screen before you log anything. */
export const needsInstall = () => WEB && navigator.standalone === false && navigator.maxTouchPoints > 1;
