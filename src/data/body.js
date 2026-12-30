// Your 3D body: how it grows with the sets you log, and which muscles are still recovering. Both are models, not measurements.
import { AREAS, DEFAULT_GOAL } from './plan.js';
import { areaSets, counts } from './tools.js';
import { EXERCISES } from './exercises.js';

const HOUR = 36e5;
/** Hours a muscle needs after n hard sets: about 2 days after a normal workout, 3 after a big one. */
const need = (n) => 24 + Math.min(n, 12) * 4;
/** Per body area: {left: 1 just trained .. 0 fresh, hours: until fresh, ago: hours since it was trained, or null}. */
export function recovery(logs, now = Date.now()) {
  const out = Object.fromEntries(Object.keys(AREAS).map((a) => [a, { left: 0, hours: 0, ago: null }]));
  for (const l of logs) {
    const ago = Math.max(0, (now - Date.parse(l.date)) / HOUR); if (ago > 24 * 21) continue;
    const sets = {}; for (const [id, n] of Object.entries(counts(l))) { const e = EXERCISES[id]; if (!e || !n) continue; for (const [a, x] of Object.entries(AREAS)) sets[a] = (sets[a] || 0) + (x.muscles.some((m) => e.primary.includes(m)) ? n : x.muscles.some((m) => e.secondary.includes(m)) ? n / 2 : 0); }
    for (const [a, n] of Object.entries(sets)) if (n >= 1) { const o = out[a], h = need(n) - ago; if (n >= 2 && (o.ago === null || ago < o.ago)) o.ago = ago; if (h > o.hours) { o.hours = Math.ceil(h); o.left = h / need(n); } }
  }
  return out;
}
/** Sets a muscle needs for the first two thirds of its way: about 3 months of steady training. */
const STEP = 180;
/** Metres of muscle for the 3D body. at: 'start', 'now' (from your logged sets) or 'goal'. */
export function shape(state, at = 'now', focus = []) {
  const sets = at === 'now' ? areaSets(state.logs, 9999) : {}, m = new Map();
  for (const [a, x] of Object.entries(AREAS)) {
    const goal = Math.max(0.35, focus.includes(a) ? 1 : DEFAULT_GOAL[a]), k = at === 'goal' ? 1 : at === 'start' ? 0 : 1 - Math.exp(-(sets[a] || 0) / STEP);
    for (const id of x.muscles) m.set(id, x.grow * goal * (0.38 + 0.62 * k));
  }
  return m;
}
/** Hard sets a week that grow a muscle well for most people: under 4 is little, 10 to 20 is plenty. */
export const RANGE = [10, 20];
const WORD = { push: 'Chest', pull: 'Back', delts: 'Shoulders', torso: 'Torso', guns: 'Arms', arms: 'Arms', home: 'Home', home_push: 'Chest', home_pull: 'Back' };
/** One big word for a workout: what it trains most. */
export function word(s) {
  if (!s?.items?.length) return 'Rest'; if (WORD[s.id]) return WORD[s.id]; if (s.id?.startsWith('eve_')) return 'Abs';
  const n = {}; for (const i of s.items) { const g = EXERCISES[i.id]?.group; if (g) n[g] = (n[g] || 0) + i.sets; } return Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Train';
}
/** Workouts that look best from behind. */
export const fromBehind = (s) => ['back', 'torso'].includes(word(s).toLowerCase());
