// The phone version's storage and AI. It runs as a private page on your own Claude account: data in the page's
// database, photos in its asset store, AI through your account. Changes show at once and are sent in the background;
// without signal they wait on the phone and go out later.
import { ACTIONS, empty, bad, workable, photosToAnalyse, localDay } from './data/actions.js';
import { setPlan } from './data/plan.js';
import { WEB, blobUrl, waitKey } from './web.js';
import { SCHEMA, physiquePrompt, lastScores, FOOD, FOOD_SYSTEM, foodPrompt, COACH, COACH_SYSTEM, coachPrompt, checkFood, checkCoach, checkAnalysis } from './data/prompts.js';

const COLS = ['app', 'logs', 'foods', 'analyses'];
const plain = (v) => JSON.parse(JSON.stringify(v)), text = (v) => JSON.stringify(v);

/** The state as small documents, so a change only sends what changed. */
export function split(s) {
  const d = { 'app/core': { profile: s.profile, tweaks: s.tweaks, avoid: s.avoid, bought: s.bought, meals: s.meals, marks: s.marks, usual: s.usual, began: s.began, own: s.own ?? null }, 'app/active': { v: s.active }, 'app/chat': { list: s.chat }, 'app/weights': { list: s.weights }, 'app/photos': { list: s.photos } };
  for (const l of s.logs) d[`logs/${l.id}`] = l;
  for (const a of s.analyses) d[`analyses/${a.id}`] = a;
  for (const f of s.foods) (d[`foods/${f.date}`] ||= { list: [] }).list.push(f);
  return d;
}
export function join(d) {
  const s = { ...empty(), ...d['app/core'], active: d['app/active']?.v ?? null }, by = (a, b) => String(a.date).localeCompare(String(b.date));
  for (const k of ['chat', 'weights', 'photos']) s[k] = d[`app/${k}`]?.list || [];
  const all = (c) => Object.keys(d).filter((p) => p.startsWith(`${c}/`)).sort().map((p) => d[p]);
  s.logs = all('logs').sort(by); s.analyses = all('analyses').sort(by); s.foods = all('foods').flatMap((x) => x.list || []);
  return plain(s);
}
export function changes(before, after) {
  const a = split(before), b = split(after), out = {};
  for (const p of new Set([...Object.keys(a), ...Object.keys(b)])) if (text(a[p]) !== text(b[p])) out[p] = b[p] ?? null;
  return out;
}

let db = null, state = null, seen = {}, waiting = {}, sending = false, retry = 0, tell = () => {}, warn = () => {}, warned = false;
const keep = () => { try { if (Object.keys(waiting).length) localStorage.setItem(waitKey(), text(waiting)); else localStorage.removeItem(waitKey()); } catch { /* private mode: the page still holds them */ } };
const rebuild = () => { const d = { ...Object.assign({}, ...Object.values(seen)), ...waiting }; for (const p in d) if (d[p] === null) delete d[p]; state = join(d); setPlan(state.own); return state; };
export const onChange = (f, w) => { tell = f; warn = w; return () => { tell = () => {}; warn = () => {}; }; };

async function send() {
  if (sending || !db) return; sending = true; clearTimeout(retry);
  for (;;) {
    const path = Object.keys(waiting)[0]; if (!path) break;
    const v = waiting[path], ref = db.doc(path);
    try { await Promise.race([v === null ? ref.delete() : ref.set(v), new Promise((_, no) => setTimeout(() => no({ code: 'unavailable' }), 15000))]); } catch (e) {
      if (!warned) { warned = true; warn(e?.code === 'quota_exceeded' ? 'Your storage is full. Delete some old photos.' : ['unavailable', 'resource_exhausted'].includes(e?.code) ? 'No connection. Your changes are safe on this phone and will be saved when you are back online.' : `This could not be saved yet (${e?.code || 'error'}). It stays on this phone, and Ascend keeps trying.`); }
      retry = setTimeout(send, 8000); break;
    }
    (seen[path.split('/')[0]] ||= {})[path] = v;
    if (waiting[path] === v) delete waiting[path];
    warned = false; keep();
  }
  sending = false;
}
function change(fn) {
  if (!state) throw bad('Your data is still loading.');
  const next = structuredClone(state); try { fn(next); } catch (e) { setPlan(state.own); throw e; } const clean = plain(next); setPlan(clean.own);
  Object.assign(waiting, changes(state, clean)); state = clean; keep(); send();
  return state;
}

let opening = null;
export const getState = () => (opening ||= open().catch((e) => { opening = null; throw e; }));
async function open() {
  db = await Promise.race([window.claude?.use('db'), new Promise((ok) => setTimeout(ok, 20000, null))]);
  if (!db) throw new Error('Open this page while signed in to your own Claude account.');
  try { waiting = JSON.parse(localStorage.getItem(waitKey())) || {}; } catch { waiting = {}; }
  const fresh = new Set();
  await new Promise((ok, no) => {
    const timer = setTimeout(() => (COLS.every((c) => seen[c]) && Object.keys(Object.assign({}, ...Object.values(seen))).length ? ok() : no(new Error('Your data cannot be reached right now. Check your connection, then reload.'))), 12000);
    for (const c of COLS) db.collection(c).onSnapshot((snap) => {
      seen[c] = Object.fromEntries(snap.docs.map((x) => [`${c}/${x.id}`, x.data()]));
      if (!snap.metadata.fromCache) fresh.add(c);
      if (fresh.size === COLS.length) { clearTimeout(timer); ok(); }
      if (state) { const old = text(state); rebuild(); if (text(state) !== old) tell(state); }
    }, (e) => { clearTimeout(timer); no(new Error('Your data could not be opened. Reload the page.')); if (state) warn('The connection to your data was lost. Reload the page.'); console.error(e); });
  });
  addEventListener('online', send); document.addEventListener('visibilitychange', () => { if (!document.hidden) send(); });
  rebuild(); send(); return state;
}
export const act = async (name, v) => change((s) => ACTIONS[name](s, v));

// ------------------------------------------------------------------ photos
const assets = async () => { const a = await window.claude.use('assets'); if (!a) throw new Error('Photos cannot be saved here right now.'); return a; };
export const photoUrl = (p) => (WEB ? blobUrl(p.blob) : `/_blob/${p.blob}`);
export async function addPhoto(blob, view, date) {
  const up = await (await assets()).upload(blob.type ? blob : new Blob([blob], { type: 'image/jpeg' }));
  return change((s) => ACTIONS.addPhoto(s, { id: crypto.randomUUID(), blob: up.id, view, date }));
}
export async function removePhoto(id) {
  const p = state.photos.find((x) => x.id === id); if (!p) return state;
  await (await assets()).delete(p.blob);
  return change((s) => ACTIONS.removePhoto(s, { id }));
}
async function bytes(p) {
  try { const r = await fetch(photoUrl(p)); if (r.ok) return new Blob([await r.arrayBuffer()], { type: 'image/jpeg' }); } catch { /* read it from the picture instead */ }
  const img = new Image(); img.src = photoUrl(p); await img.decode();
  const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0);
  return new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.9));
}

// ------------------------------------------------------------------ AI
const SAY = { no_key: 'Photos of meals and the coach need your Claude API key. Try again to add it.', bad_key: 'Claude did not accept that key. Try again to enter a new one.', no_credit: 'Your Claude API credit is used up. Add some on platform.claude.com.', offline: 'No connection. Try again when you are online.', not_granted: 'Allow Ascend to use Claude, then try again. Reload the page if you do not see the question.', rate_limited: 'You have reached your Claude limit for now. Try again later.', sampling_disabled: 'Claude is not available on this account.', images_unavailable: 'Photos cannot be sent to Claude from here.', image_rejected: 'That photo could not be read. Try another one.', refused: 'Claude would not answer that. Try saying it differently.', session_expired: 'Sign in to Claude again, then retry.', invalid_json: 'The answer came back broken. Try again.' };
const busy = new Set();
async function ask(name, { system, prompt, schema, images, onText, detail }) {
  if (busy.has(name)) throw bad('Still working on the last one. Give it a moment.', 409);
  busy.add(name);
  try {
    const sample = await window.claude.use('sample'); if (!sample) throw { code: 'sampling_disabled' };
    return await sample.json(`${system ? `${system}\n\n` : ''}Reply with only one JSON object that follows this JSON Schema:\n${text(schema)}\n\n${prompt}`, { cache: false, ...(images?.length ? { images } : {}), ...(onText ? { onText } : {}), ...(WEB && detail ? { detail } : {}) });
  } catch (e) { throw new Error(SAY[e?.code] || 'Claude did not answer. Try again.'); } finally { busy.delete(name); }
}
export const estimate = async (words, pic) => checkFood(await ask('estimate', { system: FOOD_SYSTEM, schema: FOOD, prompt: foodPrompt(String(words || '').trim().slice(0, 2000), !!pic), images: pic && [pic.blob] }));
/** The part of the reply that is written so far, from unfinished JSON. */
export const partial = (raw) => { const m = raw.match(/"reply"\s*:\s*"((?:[^"\\]|\\.)*)/); if (!m) return ''; try { return JSON.parse(`"${m[1].replace(/\\u?[\da-f]{0,3}$/i, '')}"`); } catch { return ''; } };
export async function coach(words, onPart) {
  const t = String(words).trim().slice(0, 4000);
  const go = async () => checkCoach(await ask('coach', { system: COACH_SYSTEM, schema: COACH, prompt: coachPrompt(state, t, localDay()), onText: onPart && ((u) => onPart(partial(u.text))) }));
  let r = await go(); if (!r.reply) r = await go();
  if (!r.reply) throw new Error('Claude did not answer. Try again.');
  return change((s) => ACTIONS.chat(s, { text: t, reply: r.reply, actions: workable(s, r.actions), at: new Date().toISOString() }));
}
export async function analyse() {
  const { now, before, refs } = photosToAnalyse(state), all = [...now, ...refs, ...before], name = (p) => ({ ...p, file: `Image ${all.indexOf(p) + 1}` });
  const sample = await window.claude.use('sample'), max = (await sample?.limits().catch(() => null))?.images?.maxCount || 0;
  if (!max) throw new Error(SAY.images_unavailable);
  const fit = (list) => list.filter((p) => all.indexOf(p) < max).map(name);
  const r = checkAnalysis(await ask('analyse', { detail: true, schema: SCHEMA, prompt: physiquePrompt(fit(now), fit(before), fit(refs), lastScores(state)).replaceAll('Read each image file', 'Look at each attached image'), images: await Promise.all(all.slice(0, max).map(bytes)) }));
  if (!r) throw new Error('Claude did not give a usable answer. Try again.');
  return change((s) => ACTIONS.analysis(s, { id: crypto.randomUUID(), date: new Date().toISOString(), photos: now.map((x) => x.id), refs: refs.map((x) => x.id), ...r }));
}
