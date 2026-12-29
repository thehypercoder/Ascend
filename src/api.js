import * as cloud from './cloud.js';

const call = async (path, opt = {}) => {
  let r;
  try { r = await fetch(`/api${path}`, { ...opt, headers: { 'x-ascend': '1', ...(opt.headers || {}) } }); } catch { throw new Error('Ascend is not running. Start it again, then reload this page.'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Something went wrong.');
  return j;
};
const env = import.meta.env || {};
/** True in the version that runs on your phone (see src/cloud.js). Otherwise the Mac's own server answers. */
export const PHONE = !!env.VITE_PHONE;
/** Where a picture or model file is: the phone version is not at the root of its site. */
export const asset = (path) => (PHONE ? `.${path}` : path);
const send = (path, method, v) => call(path, { method, body: v === undefined ? undefined : JSON.stringify(v) });
const act = (name, path, method) => (v) => (PHONE ? cloud.act(name, v) : send(path, method, v));

export const getState = () => (PHONE ? cloud.getState() : call('/state'));
export const onChange = (f, warn) => (PHONE ? cloud.onChange(f, warn) : () => {});
export const saveActive = act('active', '/active', 'PUT');
export const finish = act('finish', '/finish', 'POST');
export const saveProfile = act('profile', '/profile', 'PUT');
export const resetPlan = act('resetPlan', '/tweaks', 'DELETE');
export const clearBought = act('clearBought', '/bought', 'DELETE');
const adjustBy = act('adjust', '/adjust', 'POST'), weigh = act('weight', '/weight', 'PUT'), eat = act('food', '/food', 'POST'), meal = act('meals', '/meals', 'PUT'), avoid = act('avoid', '/avoid', 'PUT'), bought = act('bought', '/bought', 'PUT'), press = act('applyAction', '/coach/apply', 'POST');
export const adjust = (change) => adjustBy({ change });
export const saveWeight = (date, kg) => weigh({ date, kg });
export const addFood = (date, items) => eat({ date, items });
export const removeFood = (id) => (PHONE ? cloud.act('removeFood', { id }) : call(`/food/${id}`, { method: 'DELETE' }));
export const setMeal = (date, slot, id) => meal({ date, slot, id });
export const setAvoid = (list) => avoid({ list });
export const setBought = (id, on) => bought({ id, on });
const quickly = act('quick', '/quick', 'POST'), undo = act('undoQuick', '/undo', 'POST'), marking = act('mark', '/mark', 'PUT'), spit = act('uneat', '/uneat', 'POST'), usually = act('usual', '/usual', 'PUT');
export const quick = (date, session) => quickly({ date, session });
export const undoQuick = (id) => undo({ id });
export const mark = (date, slot, v) => marking({ date, slot, v });
export const uneat = (date, slot) => spit({ date, slot });
export const setUsual = (slot, list) => usually({ slot, list });
export const changePlan = act('plan', '/plan', 'POST');
export const began = (date) => cloud.act('began', { date });
export const newcomer = (date) => cloud.act('newcomer', { date });
export const standardPlan = () => cloud.act('standard', {});
export const saveOwn = (v) => cloud.act('own', v);
export const setWeekday = (day, session) => cloud.act('weekday', { day, session });
export const newWorkout = (v) => cloud.act('newWorkout', v);
export const dropWorkout = (session) => cloud.act('dropWorkout', { session });
export const newExercise = (v) => cloud.act('newExercise', v);
export const applyAction = (id, i) => press({ id, i });
export const removePhoto = (id) => (PHONE ? cloud.removePhoto(id) : call(`/photo/${id}`, { method: 'DELETE' }));
export const analyse = () => (PHONE ? cloud.analyse() : call('/analyse', { method: 'POST' }));
export const coach = (text, onPart) => (PHONE ? cloud.coach(text, onPart) : send('/coach', 'POST', { text }));
export async function estimate(text, pic) {
  if (PHONE) return cloud.estimate(text, pic);
  const image = pic && await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = no; r.readAsDataURL(pic.blob); });
  return send('/estimate', 'POST', { text, image });
}
/** A typed number, with a comma or a point, or null. */
export const num = (v) => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) && n >= 0 ? n : null; };
export const photoUrl = (p) => (PHONE ? cloud.photoUrl(p) : `/api/photo/${p.file}`);
/** Re-encode in the browser (smaller, and drops location data); formats the browser cannot read go up as they are. */
export async function shrink(file, max = 1800) {
  try {
    const b = await createImageBitmap(file), k = Math.min(1, max / Math.max(b.width, b.height)), c = document.createElement('canvas');
    c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
    return await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9));
  } catch { return file; /* the server converts it */ }
}
export async function addPhoto(file, view, date) {
  const blob = await shrink(file);
  if (PHONE) return cloud.addPhoto(blob, view, date);
  return call(`/photo?view=${view}&date=${date}`, { method: 'POST', body: blob });
}
export const today = () => new Date().toLocaleDateString('en-CA');
export const nice = (d) => new Date(d.length === 10 ? `${d}T12:00` : d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: new Date(d).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
