// The small gym tools: plates, warm-ups, swaps, records and what your muscles did lately.
import { EXERCISES } from './exercises.js';
import { AREAS, START, SESSIONS, planFor, sessionFor, minutes } from './plan.js';
import { e1rm } from './progress.js';

/** Lifts loaded with plates on two sides, and what the empty bar or lever counts as. */
export const BAR = { bench_press: 20, machine_chest_press: 0 };
const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];
/** Plates for each side: {side: [20, 5], left: kg that cannot be loaded}. */
export function plates(kg, bar) {
  let rest = Math.max(0, (kg - bar) / 2); const side = [];
  for (const p of PLATES) while (rest >= p - 1e-9) { side.push(p); rest -= p; }
  return { side, left: Math.round(rest * 200) / 100 };
}
/** Three light sets before a heavy lift. */
export function warmups(id, kg) {
  const e = EXERCISES[id], step = e.step || 2.5, bar = BAR[id] || 0;
  if (!kg || e.home || e.bodyweight || kg < 20) return [];
  return [[0.4, 10], [0.6, 6], [0.8, 3]].map(([k, reps]) => ({ kg: Math.max(bar, Math.round((kg * k) / step) * step), reps })).filter((x, i, a) => x.kg > 0 && x.kg < kg && x.kg !== a[i - 1]?.kg);
}
/** What you can do instead when a machine is taken: same muscles, same place. */
export function alternatives(id, inSession) {
  const e = EXERCISES[id], share = (x) => x.primary.filter((m) => e.primary.includes(m)).length;
  return Object.entries(EXERCISES).filter(([k, x]) => k !== id && !inSession.includes(k) && x.group === e.group && !!x.home === !!e.home).sort((a, b) => share(b[1]) - share(a[1])).map(([k]) => k).slice(0, 6);
}
const best = (id, sets) => { const d = (sets || []).filter((s) => s.done); return EXERCISES[id]?.bodyweight && !d.some((s) => s.kg) ? Math.max(0, ...d.map((s) => s.reps)) : e1rm(d); };
/** Lifts in this workout that beat everything before it. A first time is not a record. */
export function records(logs, log) {
  const before = logs.filter((l) => l.id !== log.id && l.date < log.date);
  return Object.keys(log.sets).filter((id) => { const old = Math.max(0, ...before.map((l) => best(id, l.sets[id]))); return EXERCISES[id] && old > 0 && best(id, log.sets[id]) > old + 1e-6; });
}
/** Whether one set beats everything before it, this workout included. A first time is not a record. */
export const beats = (logs, id, set, earlier = []) => { const old = Math.max(0, ...logs.map((l) => best(id, l.sets[id]))); return old > 0 && best(id, [{ ...set, done: true }]) > Math.max(old, best(id, earlier)) + 1e-6; };
export const topSet = (sets) => sets.filter((s) => s.done).reduce((a, s) => (!a || (s.kg || 0) * (1 + s.reps / 30) > (a.kg || 0) * (1 + a.reps / 30) || (!(s.kg || a.kg) && s.reps > a.reps) ? s : a), null);
/** Total weight moved, counting both sides and both dumbbells. */
export const volume = (log) => Math.round(Object.entries(log.sets).reduce((t, [id, sets]) => { const e = EXERCISES[id]; if (!e) return t; const x = (e.perSide ? 2 : 1) * (e.one ? 1 : /dumbbell/i.test(e.name) || e.station.name === 'Dumbbell wall' ? (e.perSide ? 1 : 2) : 1); return t + x * sets.filter((s) => s.done).reduce((a, s) => a + (s.kg || 0) * s.reps, 0); }, 0));
/** Sets done per exercise. A workout you only ticked as done counts its planned sets. */
export const counts = (log) => (log.quick ? log.planned || {} : Object.fromEntries(Object.entries(log.sets).map(([id, s]) => [id, s.filter((x) => x.done).length])));
export const doneSets = (log) => Object.values(counts(log)).reduce((a, b) => a + b, 0);
/** What you did in a workout, lift by lift: [{id, text}]. "4 × 6–10" as planned, or the real sets you ticked. */
export function lines(log) {
  const unit = (id) => (EXERCISES[id].unit ? ` ${EXERCISES[id].unit}` : '');
  if (log.quick) return (log.did || Object.entries(log.planned || {}).map(([id, sets]) => ({ id, sets, reps: SESSIONS[log.session]?.items.find((i) => i.id === id)?.reps }))).filter((x) => EXERCISES[x.id]).map(({ id, sets, reps, kg }) => ({ id, text: `${reps ? `${sets} × ${reps[0]}–${reps[1]}${unit(id)}` : `${sets} sets`}${kg ? `, ${kg} kg` : ''}` }));
  return Object.entries(log.sets).filter(([id]) => EXERCISES[id]).map(([id, l]) => {
    const by = []; for (const x of l.filter((y) => y.done)) { const p = by.at(-1); if (p && p.kg === (x.kg || 0)) p.reps.push(x.reps); else by.push({ kg: x.kg || 0, reps: [x.reps] }); }
    return { id, text: by.map((g) => `${g.kg ? `${g.kg} kg × ` : ''}${g.reps.join(', ')}${g.kg ? '' : unit(id) || ' reps'}`).join(' · ') };
  }).filter((x) => x.text);
}
/** Every day you trained or said you did not, newest first: [{date, logs, not: ['gym' | 'home']}]. */
export function diary(logs, marks = {}) {
  const days = {}, at = (d) => (days[d] ||= { date: d, logs: [], not: [] });
  for (const l of logs) at(new Date(l.date).toLocaleDateString('en-CA')).logs.push(l);
  for (const [d, m] of Object.entries(marks)) for (const k of ['gym', 'home']) if (m[k] === 'no') at(d).not.push(k);
  return Object.values(days).sort((a, b) => b.date.localeCompare(a.date));
}
/** A workout in progress only counts once you ticked a set or typed a number. Looking through it is not starting it. */
export const live = (a) => (a && (a.touched || Object.values(a.sets).flat().some((s) => s.done)) ? a : null);

/** An open workout as a finished one. `day` puts it on the day it was planned for. */
export function logOf(w, day) {
  const at = w.last || Date.now(), m = Math.round((at - w.started) / 60000), on = new Date(at).toLocaleDateString('en-CA');
  return { id: w.id, session: w.session, date: (day && day !== on ? new Date(`${day}T12:00`) : new Date(at)).toISOString(), minutes: m > 240 ? minutes(w) : Math.max(1, m), sets: w.sets };
}

const DAY = 864e5, dayOf = (iso) => new Date(iso).toLocaleDateString('en-CA');
/** Hard sets per body area over the last `days` days. Helping muscles count half. */
export function areaSets(logs, days = 7, now = Date.now()) {
  const out = Object.fromEntries(Object.keys(AREAS).map((a) => [a, 0]));
  for (const l of logs) if (now - Date.parse(l.date) < days * DAY) for (const [id, n] of Object.entries(counts(l))) {
    const e = EXERCISES[id]; if (!e || !n) continue;
    for (const [a, x] of Object.entries(AREAS)) out[a] += x.muscles.some((m) => e.primary.includes(m)) ? n : x.muscles.some((m) => e.secondary.includes(m)) ? n / 2 : 0;
  }
  return out;
}
const add = (date, n) => { const d = new Date(`${date}T12:00`); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-CA'); };
/** A workout that is in the week more than once: which log belongs to which day. The same day first, then the earliest open one. */
function sameAgain(logs, mon) {
  const days = {}; for (let i = 0; i < 7; i++) { const date = add(mon, i), { id } = planFor(date); if (id) (days[id] ||= []).push(date); }
  return Object.fromEntries(Object.entries(days).filter(([, l]) => l.length > 1).map(([id, l]) => {
    const all = logs.filter((x) => x.session === id), on = {}; for (const d of l) { const k = all.findIndex((x) => dayOf(x.date) === d); if (k >= 0) [on[d]] = all.splice(k, 1); }
    for (const d of l) if (!on[d] && all.length) on[d] = all.shift();
    return [id, on];
  }));
}
/**
 * A week of the plan, Monday first: [{date, day, id, evening, eveningDone, trained, done, missed, today}]. `ahead` = weeks from this one.
 * A session counts as done when you did it on any day of that week, so a missed day can be caught up.
 */
export function week(logs, today, ahead = 0, { marks = {}, began } = {}) {
  const from = today < START ? START : today, mon = add(from, 7 * ahead - ((new Date(`${from}T12:00`).getDay() + 6) % 7)), end = add(mon, 7);
  const mine = logs.filter((l) => dayOf(l.date) >= mon && dayOf(l.date) < end), had = new Set(mine.map((l) => dayOf(l.date))), did = new Set(mine.map((l) => l.session)), again = sameAgain(mine, mon);
  return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day, i) => { const date = add(mon, i), { id, evening } = planFor(date), twice = again[id], done = !!id && (twice ? !!twice[date] : did.has(id)), skipped = !done && marks[date]?.gym === 'no', eveLog = mine.find((l) => l.session === evening && dayOf(l.date) === date); return { skipped, log: twice ? twice[date] : mine.find((l) => l.session === id), eveLog, eveSkipped: !eveLog && marks[date]?.home === 'no', date, day, id, evening, eveningDone: !!eveLog, trained: had.has(date), done, missed: !!id && !done && date < today && !(began && date < began), today: date === today }; });
}
/** Hard sets a week the plan has for each muscle, most first. Helping muscles count half. Legs and cardio of your own come as they are. */
export function planSets(priorities, tweaks) {
  const out = {}; for (let i = 0; i < 7; i++) { const { id, evening } = planFor(add(START, i)); for (const s of [id, evening]) if (s) for (const x of sessionFor(s, priorities, tweaks).items) {
    const e = EXERCISES[x.id]; let hit = false; for (const a of Object.values(AREAS)) { const n = a.muscles.some((m) => e.primary.includes(m)) ? x.sets : a.muscles.some((m) => e.secondary.includes(m)) ? x.sets / 2 : 0; if (n) { out[a.name] = (out[a.name] || 0) + n; hit = true; } }
    if (!hit) out[e.group] = (out[e.group] || 0) + x.sets;
  } }
  return Object.entries(out).sort((a, b) => b[1] - a[1]);
}
/** The day to train next: today if its session is still open, otherwise the next one in the plan. */
export const upNext = (logs, today, own) => [...week(logs, today, 0, own), ...week(logs, today, 1, own)].find((d) => d.id && !d.done && !d.skipped && d.date >= today);
/**
 * How steady you train. weeks = weeks in a row in which you trained on at least half of the planned days, so one missed day breaks nothing
 * and the running week can only add. done and planned = workouts of the plan in the last 4 weeks.
 */
export function steady(logs, today, own = {}) {
  const from = own.began && own.began > START ? own.began : START, days = new Set(logs.map((l) => dayOf(l.date))), out = { weeks: 0, done: 0, planned: 0 };
  for (let a = 0, going = true; a > -520 && (going || a > -4); a--) {
    const w = week(logs, today, a, own), plan = w.filter((d) => d.id && d.date >= from); if (!plan.length) break;
    const did = w.filter((d) => days.has(d.date)).length;
    if (going) { if (did >= Math.ceil(plan.length / 2)) out.weeks++; else if (a < 0) going = false; }
    if (a > -4) for (const d of plan) if (d.done || d.date < today) { out.planned++; if (d.done) out.done++; }
  }
  return out;
}
/** Sets per day for the last `weeks` weeks, Monday first, for the training calendar. */
export function calendar(logs, today, weeks = 14) {
  const sets = {}; for (const l of logs) { const d = dayOf(l.date); sets[d] = (sets[d] || 0) + doneSets(l); }
  const end = new Date(`${today}T12:00`); end.setDate(end.getDate() + (7 - end.getDay()) % 7);
  return Array.from({ length: weeks * 7 }, (_, i) => { const d = new Date(end); d.setDate(end.getDate() - (weeks * 7 - 1 - i)); const date = d.toLocaleDateString('en-CA'); return { date, sets: sets[date] || 0, future: date > today }; });
}
