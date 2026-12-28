// Every change to your data, as plain functions on the state. The Mac version and the phone version both use these.
import { tweak, SESSIONS, sessionFor, minutes } from './plan.js';
import { PHASES, validProfile, cleanFood } from './food.js';
import { lastSets } from './progress.js';
import { INGREDIENTS, SLOTS, options, shift } from './meals.js';

export const SIDES = ['front', 'side', 'back', 'abs', 'arms'], VIEWS = [...SIDES, 'reference'];
export const empty = () => ({ logs: [], active: null, photos: [], analyses: [], profile: null, foods: [], weights: [], chat: [], tweaks: {}, meals: {}, avoid: [], bought: {}, marks: {}, usual: {}, began: null });
export const bad = (message, status = 400) => Object.assign(new Error(message), { status });
export const isDate = (d) => /^\d{4}-\d\d-\d\d$/.test(d);
export const localDay = () => new Date().toLocaleDateString('en-CA');
const id = () => crypto.randomUUID();

function setWeight(s, date, kg) {
  if (!(kg >= 30 && kg <= 300)) return false;
  s.weights = [...s.weights.filter((w) => w.date !== date), { date, kg: Math.round(kg * 10) / 10 }].sort((a, b) => a.date.localeCompare(b.date)); return true;
}
/** Do what a coach button says. Returns false if it no longer makes sense. */
export function apply(s, a, date) {
  if (a.type === 'food') { const items = (Array.isArray(a.items) ? a.items : []).map(cleanFood); if (!items.length || items.includes(null)) return false; s.foods.push(...items.map((f) => ({ id: id(), date, ...f }))); return true; }
  if (a.type === 'weight') return setWeight(s, date, a.kg);
  if (a.type === 'phase') { if (!validProfile(s.profile) || !Object.hasOwn(PHASES, a.phase)) return false; Object.assign(s.profile, { phase: a.phase, adjustedAt: date }); return true; }
  const t = tweak(s.tweaks, a); if (!t) return false;
  s.tweaks = t; return true;
}
/** The weight you last used on a lift, or null. */
const usedKg = (logs, id) => { const l = lastSets(logs, id); return l ? Math.max(...l.sets.map((x) => x.kg || 0)) || null : null; };
const MEAL = SLOTS.map(([s]) => s), dayOf = (iso) => new Date(iso).toLocaleDateString('en-CA');
/** "Not done" or "not eaten" on a day. `v` null takes it back. */
function mark(s, date, slot, v) {
  s.marks ||= {}; const m = { ...s.marks[date] }; if (v) m[slot] = v; else delete m[slot];
  if (Object.keys(m).length) s.marks[date] = m; else delete s.marks[date];
  for (const d of Object.keys(s.marks)) if (d < shift(localDay(), -120)) delete s.marks[d];
}
const place = (session) => (SESSIONS[session]?.home && session !== 'home' ? 'home' : 'gym');
const need = (ok, message) => { if (!ok) throw bad(message); };

/** Each takes the state and what was sent, and changes the state in place. Throws if it makes no sense. */
export const ACTIONS = {
  active: (s, v) => { s.active = v; },
  finish: (s, v) => { if (!s.logs.some((l) => l.id === v.id)) s.logs.push(v); s.active = null; if (v.date) mark(s, dayOf(v.date), place(v.session), null); },
  /** "Yes, I did it", without typing any weights. The planned sets count, but it never changes your weights or records. */
  quick: (s, { date, session }) => {
    need(isDate(date) && date <= localDay() && SESSIONS[session], 'That workout cannot be marked as done.');
    if (s.logs.some((l) => l.session === session && dayOf(l.date) === date)) return;
    const p = sessionFor(session, [], s.tweaks);
    s.logs.push({ id: id(), session, date: (date === localDay() ? new Date() : new Date(`${date}T12:00`)).toISOString(), minutes: minutes(p), sets: {}, quick: true, planned: Object.fromEntries(p.items.map((i) => [i.id, i.sets])), did: p.items.map((i) => ({ id: i.id, sets: i.sets, reps: i.reps, kg: usedKg(s.logs, i.id) })) });
    s.logs.sort((a, b) => a.date.localeCompare(b.date)); mark(s, date, place(session), null);
  },
  undoQuick: (s, v) => { s.logs = s.logs.filter((l) => l.id !== v.id || !l.quick); },
  mark: (s, { date, slot, v }) => { need(isDate(date) && [...MEAL, 'gym', 'home'].includes(slot) && [null, 'no'].includes(v), 'That cannot be marked.'); mark(s, date, slot, v); },
  uneat: (s, { date, slot }) => { need(isDate(date) && MEAL.includes(slot), 'Unknown meal.'); s.foods = s.foods.filter((f) => f.date !== date || f.slot !== slot); },
  usual: (s, { slot, list }) => { need(MEAL.includes(slot) && Array.isArray(list) && list.length === 3 && new Set(list).size === 3 && list.every((x) => options(slot).includes(x)), 'Pick three meals that fit there.'); s.usual = { ...s.usual, [slot]: list }; },
  plan: (s, v) => { const t = tweak(s.tweaks, v); need(t, 'That does not fit this workout.'); s.tweaks = t; },
  began: (s, { date }) => { need(isDate(date), 'Missing date'); s.began ||= date; },
  addPhoto: (s, v) => { need(VIEWS.includes(v.view) && isDate(v.date), 'Missing view or date'); s.photos.push(v); s.photos.sort((a, b) => a.date.localeCompare(b.date)); },
  removePhoto: (s, v) => { s.photos = s.photos.filter((p) => p.id !== v.id); },
  analysis: (s, v) => { s.analyses.push(v); },
  profile: (s, v) => {
    if (v.draft) { const height = +v.height; need(height >= 120 && height <= 230, 'Check your height. It should be in cm.'); s.profile = { ...s.profile, height }; return; }      // what is known before the form is complete
    const pf = { sex: v.sex, age: +v.age, height: +v.height, phase: v.phase, activity: v.activity };
    need(validProfile(pf), 'Check your age and height. Something does not look right.');
    const same = s.profile?.phase === pf.phase && s.profile.adjustedAt;
    s.profile = { ...pf, adjust: s.profile?.adjust || 0, adjustedAt: same || localDay() };
    if (v.kg) need(setWeight(s, localDay(), +v.kg), 'Check your weight. It should be in kg.');
  },
  meals: (s, v) => {
    need(isDate(v.date) && ['breakfast', 'lunch', 'snack', 'dinner'].includes(v.slot) && options(v.slot).includes(v.id), 'That meal does not fit there.');
    (s.meals[v.date] ||= {})[v.slot] = v.id;
    for (const d of Object.keys(s.meals)) if (d < shift(localDay(), -45)) delete s.meals[d];
  },
  avoid: (s, { list }) => { need(Array.isArray(list) && list.every((x) => Object.hasOwn(INGREDIENTS, x)), 'Unknown food.'); s.avoid = [...new Set(list)]; },
  bought: (s, v) => { need(Object.hasOwn(INGREDIENTS, v.id), 'Unknown food.'); if (v.on) s.bought[v.id] = true; else delete s.bought[v.id]; },
  clearBought: (s) => { s.bought = {}; },
  adjust: (s, { change }) => { need([150, -150].includes(change), 'That change is not possible.'); if (!validProfile(s.profile)) return; s.profile.adjust = Math.max(-600, Math.min(600, (s.profile.adjust || 0) + change)); s.profile.adjustedAt = localDay(); },
  weight: (s, v) => { need(isDate(v.date), 'Missing date'); need(setWeight(s, v.date, +v.kg), 'Check your weight. It should be in kg.'); },
  food: (s, v) => { const items = (v.items || []).map(cleanFood); need(isDate(v.date) && items.length && !items.includes(null), 'Each food needs a name and its calories.'); s.foods.push(...items.map((f) => ({ id: id(), date: v.date, ...f }))); for (const f of items) if (f.slot) mark(s, v.date, f.slot, null); },
  removeFood: (s, v) => { s.foods = s.foods.filter((f) => f.id !== v.id); },
  chat: (s, { text, reply, actions, at }) => { s.chat = [...s.chat, { id: id(), role: 'me', text, at }, { id: id(), role: 'coach', text: reply, actions, at }].slice(-200); },
  applyAction: (s, v) => { const a = s.chat.find((c) => c.id === v.id)?.actions?.[v.i]; if (!a || a.applied) return; need(apply(s, a, localDay()), 'That change no longer fits your plan. Ask the coach again.'); a.applied = true; },
  resetPlan: (s) => { s.tweaks = {}; },
};
/** Buttons the coach offered that would really work right now. */
export const workable = (s, actions) => actions.filter((a) => { try { return apply(structuredClone(s), a, localDay()); } catch { return false; } });
/** Which photos an analysis looks at: the newest of each side, an older set for comparison, and the references. */
export function photosToAnalyse(s) {
  const mine = s.photos.filter((x) => x.view !== 'reference'), refs = s.photos.filter((x) => x.view === 'reference').slice(-4);
  need(mine.length || refs.length, 'Add a photo of yourself or of the look you want first.');
  const pick = (list) => SIDES.map((v) => list.findLast((x) => x.view === v)).filter(Boolean);
  const now = pick(mine), age = (x) => (Date.parse(now.find((n) => n.view === x.view).date) - Date.parse(x.date)) / 864e5;
  const older = mine.filter((x) => !now.includes(x)), month = older.filter((x) => age(x) >= 21);     // days apart show nothing; weeks do
  return { now, before: pick(month.length ? month : older), refs };
}
