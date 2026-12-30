// The programme: fixed weekdays, starting Monday 28 December 2026. Upper body only, every muscle at least twice a week and arms
// on four days. Sunday has no gym. Abs are trained at home every day, on some days with light extra work for a muscle trained that day.
import { EXERCISES } from './exercises.js';
import { GOALS, exerciseOf, ownPlan } from './own.js';

const x = (id, sets, lo, hi, rest, note) => ({ id, sets, reps: [lo, hi], rest, ...(note ? { note } : {}) });

/** Two lifts done back to back: one set of each, then rest. */
const two = (pair, i) => ({ ...i, pair });

export const SESSIONS = {
  push: { name: 'Chest and triceps', short: 'Chest', focus: 'Upper chest first', items: [
    x('incline_db_press', 4, 6, 10, 150), x('machine_chest_press', 4, 8, 12, 120), x('cable_fly', 3, 10, 15, 75),
    x('db_lateral_raise', 3, 12, 20, 60), x('overhead_triceps', 3, 10, 15, 75), x('triceps_pushdown', 3, 10, 15, 75)] },
  pull: { name: 'Back and biceps', short: 'Back', focus: 'Back width and biceps', items: [
    x('lat_pulldown', 4, 6, 10, 150), x('tbar_row', 4, 8, 12, 120), x('straight_arm_pulldown', 3, 12, 15, 75),
    x('preacher_curl', 3, 8, 12, 75), x('hammer_curl', 3, 10, 12, 60)] },
  delts: { name: 'Shoulders', short: 'Delts', focus: 'Round, wide shoulders', items: [
    x('db_shoulder_press', 4, 6, 10, 150), x('cable_lateral_raise', 4, 12, 20, 45), x('rear_delt_fly', 4, 12, 20, 60),
    x('face_pull', 3, 12, 20, 60)] },
  torso: { name: 'Chest and back', short: 'Both', focus: 'Strength and thickness', items: [
    x('bench_press', 4, 5, 8, 180), x('pull_up', 4, 6, 10, 150), x('cable_fly', 3, 12, 15, 75),
    x('cable_row', 3, 8, 12, 120)] },
  guns: { name: 'Biceps and triceps', short: 'Arms', focus: 'Bigger arms', items: [
    two('a', x('incline_curl', 4, 8, 12, 20)), two('a', x('seated_db_extension', 4, 8, 12, 90)), two('b', x('hammer_curl', 4, 10, 12, 20)), two('b', x('triceps_pushdown', 4, 10, 15, 60))] },
  arms: { name: 'Arms and side delts', short: 'Arms', focus: 'Thicker arms, wider shoulders', items: [
    x('db_lateral_raise', 4, 12, 20, 60), two('a', x('incline_curl', 3, 8, 12, 20)), two('a', x('one_arm_db_extension', 3, 10, 15, 75)),
    x('preacher_curl', 3, 8, 12, 75), x('triceps_pushdown', 3, 10, 15, 75)] },
  home: { name: 'Home upper body', short: 'Home', focus: 'Upper body with your dumbbells and mat', home: true, items: [
    x('push_up', 4, 8, 20, 75), x('db_row', 4, 10, 20, 90), x('db_standing_press', 3, 6, 15, 90),
    x('db_curl', 3, 8, 15, 60), x('db_overhead_extension', 3, 10, 20, 60)] },
  eve_push: { name: 'Abs and push-ups', focus: 'At home', home: true, items: [x('weighted_crunch', 3, 10, 20, 40), x('plank', 2, 20, 45, 40), x('push_up', 3, 8, 20, 60)] },
  eve_pull: { name: 'Abs and rows', focus: 'At home', home: true, items: [x('reverse_crunch', 3, 10, 20, 40), x('plank', 2, 20, 45, 40), x('db_row', 3, 10, 20, 60)] },
  eve_delts: { name: 'Abs and presses', focus: 'At home', home: true, items: [x('weighted_crunch', 3, 10, 20, 40), x('reverse_crunch', 2, 10, 20, 40), x('db_standing_press', 2, 6, 15, 75)] },
  eve_guns: { name: 'Abs', focus: 'At home', home: true, items: [x('reverse_crunch', 3, 10, 20, 40), x('weighted_crunch', 2, 10, 20, 40), x('plank', 2, 20, 45, 40)] },
  eve_torso: { name: 'Abs, push-ups and rows', focus: 'At home', home: true, items: [x('weighted_crunch', 3, 10, 20, 40), x('plank', 2, 20, 45, 40), x('push_up', 3, 8, 20, 60), x('db_row', 3, 10, 20, 60)] },
  eve_arms: { name: 'Abs', focus: 'At home', home: true, items: [x('reverse_crunch', 3, 10, 20, 40), x('weighted_crunch', 2, 10, 20, 40), x('plank', 2, 20, 45, 40)] },
  eve_rest: { name: 'Abs', focus: 'At home', home: true, items: [x('reverse_crunch', 2, 10, 20, 40), x('plank', 2, 20, 45, 40)] },
};
/** Only for people who train at home and set up their own plan. */
const HOME_SPLIT = {
  home_push: { name: 'Home chest and triceps', short: 'Chest', focus: 'Pushing, at home', home: true, items: [x('push_up', 4, 8, 20, 75), x('db_floor_press', 4, 8, 20, 90), x('db_standing_press', 3, 6, 15, 90), x('db_overhead_extension', 3, 10, 20, 60)] },
  home_pull: { name: 'Home back and biceps', short: 'Back', focus: 'Pulling, at home', home: true, items: [x('db_row', 4, 10, 20, 90), x('db_curl', 4, 8, 15, 60), x('weighted_crunch', 3, 10, 20, 40), x('reverse_crunch', 3, 10, 20, 40)] },
};
/** A workout by its id, also one that only belongs to a plan of your own. */
export const workoutInfo = (id) => SESSIONS[id] || HOME_SPLIT[id];
/** Monday to Sunday. null = no gym. */
export const WEEK = ['push', 'pull', 'delts', 'guns', 'torso', 'arms', null];
/** The home session of a day: always abs. */
const eveningOf = (id) => (mine ? (mine.abs ? (!id ? 'eve_rest' : Object.hasOwn(SESSIONS, `eve_${id}`) ? `eve_${id}` : 'eve_guns') : null) : `eve_${id || 'rest'}`);
const weekOf = () => mine?.week || WEEK;
export const START = '2026-12-28';        // a Monday. There is no end date: the goal is to keep training
/** Day 1 is the start. Zero or less before it. */
export const dayNumber = (date, from) => Math.round((Date.parse(date) - Date.parse(from || START)) / 864e5) + 1;
/** What the plan has on a date: {id: gym session or null, evening: home session}. Nothing before the start. */
export function planFor(date) {
  const n = dayNumber(date) - 1, id = n < 0 ? null : weekOf()[n % 7];
  return { id, evening: n < 0 ? null : eveningOf(id) };
}
/** Home sessions to do when you cannot get to the gym. */
export const EXTRAS = ['home'];

/** Body areas used by the analysis and the goal body. `grow` = metres of extra muscle belly at full goal. */
export const AREAS = {
  upper_chest: { name: 'Upper chest', muscles: ['pectoralis_major_clavicular'], grow: 0.0159, lifts: ['incline_db_press'] },
  chest: { name: 'Chest', muscles: ['pectoralis_major_sternocostal', 'pectoralis_major_abdominal'], grow: 0.0174, lifts: ['machine_chest_press', 'bench_press', 'push_up'] },
  side_delts: { name: 'Side delts', muscles: ['deltoid_lateral'], grow: 0.0217, lifts: ['db_lateral_raise', 'cable_lateral_raise'] },
  front_delts: { name: 'Front delts', muscles: ['deltoid_anterior'], grow: 0.0130, lifts: ['db_shoulder_press', 'db_standing_press'] },
  rear_delts: { name: 'Rear delts', muscles: ['deltoid_posterior'], grow: 0.0174, lifts: ['rear_delt_fly', 'face_pull'] },
  lats: { name: 'Lats', muscles: ['latissimus_dorsi', 'teres_major'], grow: 0.0232, lifts: ['lat_pulldown', 'pull_up'] },
  mid_back: { name: 'Mid back', muscles: ['trapezius_middle', 'trapezius_lower', 'infraspinatus', 'rhomboid_major'], grow: 0.0116, lifts: ['tbar_row', 'cable_row', 'db_row'] },
  traps: { name: 'Traps', muscles: ['trapezius_upper'], grow: 0.0101, lifts: ['tbar_row'] },
  biceps: { name: 'Biceps', muscles: ['biceps_brachii_long_head', 'biceps_brachii_short_head', 'brachialis'], grow: 0.0159, lifts: ['incline_curl', 'preacher_curl', 'db_curl'] },
  triceps: { name: 'Triceps', muscles: ['triceps_brachii_long_head', 'triceps_brachii_lateral_head', 'triceps_brachii_medial_head'], grow: 0.0174, lifts: ['seated_db_extension', 'one_arm_db_extension', 'overhead_triceps', 'triceps_pushdown', 'db_overhead_extension'] },
  forearms: { name: 'Forearms', muscles: ['brachioradialis', 'extensor_carpi_radialis_longus', 'flexor_carpi_radialis', 'extensor_digitorum'], grow: 0.0072, lifts: ['hammer_curl'] },
  abs: { name: 'Abs', muscles: ['rectus_abdominis', 'external_oblique'], grow: 0.0058, lifts: ['cable_crunch', 'hanging_leg_raise', 'weighted_crunch'] },
};
/** Goal before any photo is analysed: big, lean, V-taper. 0..1 per area. */
export const DEFAULT_GOAL = { side_delts: 1, lats: 1, upper_chest: 1, chest: 0.8, rear_delts: 0.8, triceps: 0.9, biceps: 0.9, mid_back: 0.7, front_delts: 0.6, traps: 0.4, forearms: 0.7, abs: 0.9 };

// The plan of whoever is logged in. One person at a time: logging in as someone else loads the page again.
let mine = null; const STANDARD = Object.keys(SESSIONS), FIXED = Object.entries(EXERCISES).flatMap(([k, e]) => ['fixed', 'jump', 'step'].filter((p) => p in e).map((p) => [k, p, e[p]]));
/** Uses the choices, workouts and exercises in state.own. Without them everything is the standard plan. */
export function setPlan(own) {
  mine = ownPlan({ own });
  for (const k of Object.keys(SESSIONS)) if (!STANDARD.includes(k)) delete SESSIONS[k];
  for (const [k, e] of Object.entries(EXERCISES)) if (e.own) delete EXERCISES[k];
  for (const [k, p, v] of FIXED) EXERCISES[k][p] = v;
  if (!own) return;
  Object.assign(SESSIONS, HOME_SPLIT);
  for (const [k, e] of Object.entries(own.exercises || {})) EXERCISES[k] = exerciseOf(e);
  for (const [k, s] of Object.entries(own.sessions || {})) SESSIONS[k] = { name: s.name, short: s.name.slice(0, 8).trim(), focus: 'Your own workout', own: true, items: s.items.filter((i) => EXERCISES[i]).map((i) => { const { added: _, ...n } = added(i); return n; }) };
  // their dumbbells: a fixed weight if there is one pair, otherwise the weight can go up like in the gym
  if (mine) for (const [k, p, v] of FIXED) if (v && p !== 'step') { EXERCISES[k][p] = mine.dumbbell || null; if (!mine.dumbbell) EXERCISES[k].step = 2; }
}
/** Lifts that are safe and useful with heavy weight. Raises, curls and flys stay lighter. */
const BIG = ['bench_press', 'incline_db_press', 'machine_chest_press', 'db_shoulder_press', 'lat_pulldown', 'pull_up', 'tbar_row', 'cable_row'];
/** The goal and experience someone chose, applied to one exercise. */
function suit(i, at, s) {
  if (!mine) return i;
  const n = mine.goal === 'strong' && at < 2 && BIG.includes(i.id) && !s.own ? { ...i, reps: mine.level === 'new' ? [5, 8] : [4, 6], rest: Math.max(180, i.rest) } : i;
  return mine.level === 'new' || GOALS[mine.goal] === GOALS.fit ? { ...n, sets: Math.min(3, n.sets) } : n;
}

/** The rep range and rest an exercise normally uses in the plan. */
const usual = Object.fromEntries(Object.entries(SESSIONS).filter(([k]) => !k.startsWith('eve_')).map(([, s]) => s).flatMap((s) => s.items).map(({ pair, ...i }) => [i.id, pair ? { ...i, rest: Math.max(60, i.rest) } : i]));
/** An exercise you add yourself: as the plan uses it, or three normal sets. */
const added = (id) => ({ sets: 3, reps: EXERCISES[id].unit === 's' ? [20, 45] : [10, 15], rest: 75, ...usual[id], id, added: true });
/**
 * A session with your own changes applied (tweaks: {push: {swap: {from: to}, sets: {id: n}}}, made with the coach),
 * then one extra set on the lifts for your (at most two) priority areas.
 */
export function sessionFor(id, priorities = [], tweaks = {}) {
  const s = SESSIONS[id], t = tweaks[id] || {};
  const items = [...s.items.map((i) => { const to = t.swap?.[i.id]; return to ? { ...(usual[to] || i), id: to, sets: i.sets, swapped: true, ...(i.pair ? { pair: i.pair, rest: i.rest } : {}) } : i; }).map((i, at) => suit(i, at, s)), ...(t.add || []).filter((k) => EXERCISES[k]).map(added)]
    .filter((i) => !t.drop?.includes(i.id)).map((n) => (t.sets?.[n.id] ? { ...n, sets: t.sets[n.id] } : n));
  const boosted = new Set(priorities.slice(0, mine ? 3 : 2).map((a) => items.find((i) => AREAS[a]?.lifts.includes(i.id))?.id).filter(Boolean));
  return { id, ...s, items: items.map((i) => (boosted.has(i.id) ? { ...i, sets: i.sets + 1, boosted: true } : i)) };
}
/** The same place in a workout, done with another exercise. */
export const swapItem = (item, to) => ({ ...item, ...(usual[to] ? { reps: usual[to].reps, rest: usual[to].rest } : {}), id: to, swapped: true });
/** Returns new tweaks with one change added, or null if the change makes no sense. */
export function tweak(tweaks, { type, session, exercise, to, sets }) {
  if (!SESSIONS[session]) return null;
  const items = sessionFor(session, [], tweaks).items, t = structuredClone(tweaks), own = (t[session] ||= {});
  if (type === 'add') {
    if (!EXERCISES[exercise] || items.some((i) => i.id === exercise) || (!mine && !!EXERCISES[exercise].home !== !!SESSIONS[session].home) || items.length >= 12) return null;
    if (own.drop?.includes(exercise)) own.drop = own.drop.filter((k) => k !== exercise); else own.add = [...(own.add || []), exercise]; return t;
  }
  if (!items.some((i) => i.id === exercise)) return null;
  if (type === 'sets') { if (!Number.isInteger(sets) || sets < 1 || sets > 6) return null; (own.sets ||= {})[exercise] = sets; return t; }
  if (type === 'drop') { if (items.length < 2) return null; if (own.add?.includes(exercise)) own.add = own.add.filter((k) => k !== exercise); else own.drop = [...(own.drop || []), exercise]; if (own.sets) delete own.sets[exercise]; return t; }
  if (type !== 'swap' || !EXERCISES[to] || items.some((i) => i.id === to)) return null;
  if (!mine && !!EXERCISES[to].home !== !!SESSIONS[session].home) return null;          // 15 kg dumbbells are too light to replace a gym lift; machines are not at home
  const from = Object.entries(own.swap || {}).find(([, v]) => v === exercise)?.[0] || exercise;
  own.swap = { ...own.swap, [from]: to }; if (from === to) delete own.swap[from];
  return t;
}
export const totalSets = (s) => s.items.reduce((n, i) => n + i.sets, 0);
/** Time estimate in minutes: 40 s a set (both sides for one-arm lifts), rest, 2 min to change station, 8 min warm-up (30 s and 3 min at home). */
export function minutes(s) {
  const sec = s.items.reduce((t, i) => t + i.sets * ((EXERCISES[i.id].perSide ? 80 : 40) + i.rest) + (s.home ? 30 : 120), s.home ? 180 : 480);
  return Math.round(sec / 300) * 5;
}
/** Muscles a session trains, for lighting up the body. */
export function sessionMuscles(s) {
  const primary = new Set(s.items.flatMap((i) => EXERCISES[i.id].primary));
  const secondary = new Set(s.items.flatMap((i) => EXERCISES[i.id].secondary).filter((m) => !primary.has(m)));
  return { primary: [...primary], secondary: [...secondary] };
}
const GROUP_OF = Object.fromEntries(Object.entries(EXERCISES).map(([id, e]) => [id, e.group]));
/** Direct sets per week for each muscle group. */
export function weeklySets(priorities, tweaks) {
  const out = {};
  for (const id of weekOf().flatMap((d) => [d, eveningOf(d)]).filter(Boolean)) for (const i of sessionFor(id, priorities, tweaks).items) out[GROUP_OF[i.id]] = (out[GROUP_OF[i.id]] || 0) + i.sets;
  return out;
}
