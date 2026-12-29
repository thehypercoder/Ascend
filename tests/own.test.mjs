// People other than the first user: their own week, goal, workouts and exercises, and none of it reaches the standard plan.
import test, { afterEach } from 'node:test'; import assert from 'node:assert/strict';
import { ACTIONS, empty, localDay } from '../src/data/actions.js';
import { SESSIONS, WEEK, planFor, sessionFor, setPlan, weeklySets, minutes, workoutInfo } from '../src/data/plan.js';
import { EXERCISES } from '../src/data/exercises.js'; import { GOALS, PLACES, LEVELS, MUSCLES } from '../src/data/own.js';
import { week, diary, lines, volume, alternatives } from '../src/data/tools.js'; import { target } from '../src/data/progress.js'; import { split, join } from '../src/cloud.js';
import names from '../src/data/muscle-names.json' with { type: 'json' };
afterEach(() => setPlan(null));
const body = { sex: 'female', age: 24, height: 168, kg: 62, activity: 'sit' }, D = (n) => Array.from({ length: 7 }, (_, i) => i < n), ask = (x) => ({ goal: 'muscle', level: 'some', place: 'gym', dumbbell: null, days: D(3), abs: true, focus: [], body, ...x });
const person = (x) => { const s = empty(); ACTIONS.newcomer(s, { date: '2026-12-28' }); ACTIONS.own(s, ask(x)); setPlan(s.own); return s; };
const all = () => JSON.stringify([SESSIONS, EXERCISES, Object.keys(SESSIONS).map((k) => sessionFor(k)), Array.from({ length: 14 }, (_, i) => planFor(`2027-01-${String(i + 1).padStart(2, '0')}`)), weeklySets([], {})]);

test('someone else changing everything leaves the standard plan exactly as it was', () => {
  const before = all(), s = person({ goal: 'strong', place: 'home', dumbbell: 8, level: 'new', focus: ['Abs', 'Arms'] });
  ACTIONS.newExercise(s, { key: 'own_abcdef', name: 'Squat', group: 'Legs' }); setPlan(s.own); ACTIONS.newWorkout(s, { name: 'Legs', items: ['own_abcdef'], day: 0 }); setPlan(s.own);
  assert.notEqual(all(), before); setPlan(null); assert.equal(all(), before); setPlan({ setup: true }); setPlan(undefined); assert.equal(all(), before);
});
test('every combination of answers gives a full, sensible week', () => {
  for (const goal of Object.keys(GOALS)) for (const level of Object.keys(LEVELS)) for (const place of Object.keys(PLACES)) for (let n = 1; n < 7; n++) {
    const s = person({ goal, level, place, days: D(n), focus: ['Arms', 'Back'] }); assert.equal(s.own.week.filter(Boolean).length, n); assert.equal(s.began, '2026-12-28');
    for (const id of s.own.week.filter(Boolean)) { const w = sessionFor(id, ['biceps', 'triceps', 'lats'], s.tweaks); assert.ok(w.items.length >= 4 && minutes(w) <= 95, id); assert.ok(w.items.every((i) => i.sets <= 5 && i.reps[0] < i.reps[1] && EXERCISES[i.id])); if (place === 'home') assert.ok(w.items.every((i) => EXERCISES[i.id].home)); }
    const w = weeklySets([], s.tweaks); if (n > 1) for (const g of ['Chest', 'Back', 'Shoulders', 'Arms', 'Abs']) assert.ok(w[g] > 0, `${place} ${n} ${g}`);
  }
  assert.deepEqual(person({ days: D(6) }).own.week, WEEK, 'six gym days are the standard week');
});
test('answers that make no sense are refused', () => { for (const x of [{ days: D(0) }, { days: D(7) }, { goal: 'x' }, { goal: 'constructor' }, { place: '' }, { focus: ['Arms', 'Back', 'Abs'] }, { dumbbell: 0 }, { body: { ...body, age: 5 } }]) assert.throws(() => person(x), undefined, JSON.stringify(x)); });
test('goal, level and focus change the lifts', () => {
  person({ goal: 'strong' }); assert.deepEqual(sessionFor('torso').items[0].reps, [4, 6]); assert.equal(sessionFor('torso').items[0].rest, 180); for (const k of ['arms', 'guns', 'delts']) for (const i of sessionFor(k).items) assert.ok(i.id === 'db_shoulder_press' || i.reps[0] >= 8, `${i.id} stays light`);
  person({ level: 'new' }); assert.ok(sessionFor('push').items.every((i) => i.sets <= 3)); person({ abs: false }); assert.equal(planFor('2026-12-29').evening, null); assert.ok(person({ abs: false, focus: ['Abs'] }).own.abs);
  person({ place: 'home', dumbbell: 8 }); assert.equal(target([], sessionFor('home_pull').items[0], EXERCISES.db_row).kg, 8);
  person({ place: 'home' }); const log = [{ id: 'a', date: '2026-12-28T10:00:00Z', sets: { db_row: Array(4).fill({ kg: 10, reps: 20, done: true }) } }]; assert.equal(target(log, sessionFor('home_pull').items[0], EXERCISES.db_row).kg, 12);
});
test('the same workout twice a week is counted per day', () => {
  const s = person({ place: 'home', days: [true, true, false, true, true, false, false] }), at = (t) => week(s.logs, t, 0, s).map((d) => d.done); assert.equal(s.own.week[0], s.own.week[3]);
  s.logs.push({ id: 'a', session: s.own.week[0], date: '2026-12-28T10:00:00Z', sets: {}, minutes: 1 }); assert.deepEqual(at('2026-12-31'), [true, false, false, false, false, false, false]);
  s.logs.push({ id: 'b', session: s.own.week[0], date: '2026-12-31T10:00:00Z', sets: {}, minutes: 1 }); assert.deepEqual(at('2026-12-31'), [true, false, false, true, false, false, false]);
});
test('own exercises and workouts work everywhere and are saved', () => {
  const s = person({}); ACTIONS.newExercise(s, { key: 'own_squat1', name: ' Squat ', group: 'Legs', session: 'torso' }); setPlan(s.own); assert.ok(sessionFor('torso', [], s.tweaks).items.some((i) => i.id === 'own_squat1'));
  assert.throws(() => ACTIONS.newExercise(s, { key: 'own_squat2', name: 'squat', group: 'Legs' })); assert.throws(() => ACTIONS.newExercise(s, { key: '__proto__', name: 'Lunge', group: 'Legs' }));
  ACTIONS.newWorkout(s, { name: 'Legs and core', items: ['own_squat1', 'plank'], day: 1 }); setPlan(s.own); const k = s.own.week[1]; assert.match(k, /^my_/); assert.equal(planFor('2026-12-29').id, k);
  ACTIONS.quick(s, { date: '2026-12-29', session: k }); assert.equal(lines(s.logs[0]).length, 2); assert.equal(volume(s.logs[0]), 0); alternatives('own_squat1', []); assert.ok(week(s.logs, '2026-12-29', 0, s)[1].done);
  const back = join(split(s)); assert.deepEqual(back.own, JSON.parse(JSON.stringify(s.own)));
  ACTIONS.dropWorkout(s, { session: k }); setPlan(s.own); assert.equal(SESSIONS[k].name, 'Legs and core'); assert.throws(() => ACTIONS.weekday(s, { day: 2, session: k })); assert.equal(diary(s.logs).length, 1);
  ACTIONS.weekday(s, { day: 5, session: 'arms' }); assert.equal(s.own.week[5], 'arms'); assert.throws(() => ACTIONS.weekday(s, { day: 5, session: 'eve_push' }));
  ACTIONS.standard(s); setPlan(s.own); assert.equal(planFor('2026-12-28').id, 'push'); assert.ok(EXERCISES.own_squat1, 'the history can still name it'); ACTIONS.own(s, ask({})); assert.ok(s.own.exercises.own_squat1);
});
test('a profile without its own plan cannot be changed by these', () => { const s = empty(); for (const [a, v] of [['weekday', { day: 1, session: 'push' }], ['newWorkout', { name: 'abc', items: ['plank'] }], ['newExercise', { key: 'own_abcdef', name: 'Squat', group: 'Legs' }]]) assert.throws(() => ACTIONS[a](s, v)); assert.equal(s.own, null); });
test('every muscle for own exercises exists on the 3D body', () => { for (const m of Object.values(MUSCLES).flat()) assert.ok(names[m], m); assert.ok(workoutInfo('home_push') && localDay()); });
