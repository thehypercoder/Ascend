// Choices for every meal, done or not done, editing the plan, and looking without starting.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTIONS, empty, localDay } from '../src/data/actions.js';
import { WEEK, SESSIONS, sessionFor, planFor } from '../src/data/plan.js';
import { EXERCISES } from '../src/data/exercises.js';
import { week, upNext, areaSets, doneSets, live } from '../src/data/tools.js';
import { target } from '../src/data/progress.js';
import { USUAL, options, usualOf, dayPlan, shift } from '../src/data/meals.js';
import { targets, check } from '../src/data/food.js';
import { split, join } from '../src/cloud.js';
const t = targets({ sex: 'male', age: 25, height: 180, phase: 'recomp', activity: 'sit' }, 78), today = localDay();

test('5 breakfasts and 10 lunches and dinners to swipe through, and any mix fits the day', () => {
  const size = { breakfast: 5, lunch: 10, snack: 3, dinner: 10 }, seen = {};
  for (const [slot, l] of Object.entries(USUAL)) { assert.equal(new Set(l).size, size[slot]); assert.ok(l.every((id) => options(slot).includes(id)), slot); }
  assert.ok(!USUAL.lunch.some((id) => USUAL.dinner.includes(id)));
  for (let i = 0; i < 12; i++) for (const r of dayPlan(shift('2026-12-28', i), t)) {
    const ids = r.choices.map((c) => c.id), extra = r.slot === 'lunch' ? 1 : 0;                      // lunch also offers last night's dinner
    assert.equal(ids.length, size[r.slot] + extra); assert.equal(new Set(ids).size, ids.length); assert.ok(ids.includes(r.meal.id)); (seen[r.slot] ||= new Set()).add(r.meal.id);
  }
  assert.equal(seen.dinner.size, 10); assert.equal(seen.breakfast.size, 5);                           // the week does not repeat itself
  const d = '2026-12-28', bad = [];
  for (const breakfast of USUAL.breakfast) for (const lunch of options('lunch')) for (const snack of USUAL.snack) for (const dinner of USUAL.dinner) {
    const sum = dayPlan(d, t, { [d]: { breakfast, lunch, snack, dinner } }).reduce((a, r) => ({ kcal: a.kcal + r.meal.kcal, protein: a.protein + r.meal.protein }), { kcal: 0, protein: 0 });
    if (check(t, sum).state !== 'hit') bad.push(`${breakfast} ${lunch} ${snack} ${dinner} ${sum.kcal} ${sum.protein}`);
  }
  assert.deepEqual(bad.slice(0, 8), [], `${bad.length} mixes miss the target`);
  assert.ok(!usualOf('breakfast', {}, ['eggs']).includes('omelette')); assert.equal(usualOf('snack', {}, []).length, 3);
  assert.ok(!dayPlan(d, t, {}, ['pork', 'prawns']).some((r) => r.choices.some((c) => c.grams.pork || c.grams.prawns)));
});
test('your favourites come first and take turns in the plan', () => {
  const s = empty(), mine = ['shakshuka', 'egg_toast', 'overnight_oats']; ACTIONS.usual(s, { slot: 'breakfast', list: mine });
  const day = (i) => dayPlan(shift('2026-12-30', i), t, {}, [], s.usual)[0], ids = day(0).choices.map((c) => c.id);
  assert.deepEqual(ids.slice(0, 3), mine); assert.equal(ids.length, 5);
  for (let i = 0; i < 6; i++) assert.ok(mine.includes(day(i).meal.id));
  ACTIONS.usual(s, { slot: 'breakfast', list: [] }); assert.deepEqual(usualOf('breakfast', s.usual), USUAL.breakfast);
  for (const list of [['shakshuka', 'shakshuka', 'omelette'], ['nonsense'], ['bolognese', 'omelette', 'shakshuka']]) assert.throws(() => ACTIONS.usual(s, { slot: 'breakfast', list }));
});
test('eaten, not eaten, and undo', () => {
  const s = empty(); ACTIONS.mark(s, { date: today, slot: 'lunch', v: 'no' }); assert.equal(s.marks[today].lunch, 'no');
  ACTIONS.food(s, { date: today, items: [{ name: 'Wrap', kcal: 700, protein: 50, slot: 'lunch' }, { name: 'Apple', kcal: 70 }] }); assert.equal(s.marks[today], undefined, 'eating it takes "not eaten" back');
  ACTIONS.uneat(s, { date: today, slot: 'lunch' }); assert.deepEqual(s.foods.map((f) => f.name), ['Apple']);
});
test('"I did it" counts the day and the sets but never invents weights', () => {
  const s = empty(), day = '2026-12-28'; s.logs.push({ id: 'x', session: 'arms', date: '2026-12-26T10:00:00Z', sets: { incline_curl: [{ kg: 10, reps: 9, done: true }] } });
  const item = SESSIONS.guns.items[0], before = target(s.logs, item, EXERCISES[item.id]);
  if (today >= day) {
    ACTIONS.mark(s, { date: day, slot: 'gym', v: 'no' }); assert.ok(week(s.logs, day, 0, s)[0].skipped); assert.equal(upNext(s.logs, day, s).id, 'pull');
    ACTIONS.quick(s, { date: day, session: 'push' }); ACTIONS.quick(s, { date: day, session: 'push' }); assert.equal(s.logs.length, 2, 'twice is once');
    const w = week(s.logs, day, 0, s)[0], l = w.log; assert.ok(w.done && !w.skipped); assert.equal(doneSets(l), SESSIONS.push.items.reduce((n, i) => n + i.sets, 0)); assert.ok(areaSets(s.logs, 7, Date.parse(l.date) + 1000).chest > 0);
    ACTIONS.quick(s, { date: day, session: 'eve_push' }); assert.ok(week(s.logs, day, 0, s)[0].eveningDone);
    assert.deepEqual(target(s.logs, item, EXERCISES[item.id]), before);
    ACTIONS.undoQuick(s, { id: l.id }); assert.ok(!week(s.logs, day, 0, s)[0].done); ACTIONS.undoQuick(s, { id: 'x' }); assert.ok(s.logs.some((q) => q.id === 'x'), 'a real workout is never undone this way');
  }
  assert.throws(() => ACTIONS.quick(s, { date: shift(today, 1), session: 'push' }));
});
test('looking through a workout does not start it', () => {
  const w = { at: 3, sets: { cable_fly: [{ kg: null, reps: 10, done: false }] } };
  assert.equal(live(null), null); assert.equal(live(w), null); assert.ok(live({ ...w, touched: true })); assert.ok(live({ ...w, sets: { cable_fly: [{ reps: 10, done: true }] } }));
});
test('add, take out and bring back an exercise', () => {
  const s = empty(), ids = () => sessionFor('guns', [], s.tweaks).items.map((i) => i.id), full = ids();
  ACTIONS.plan(s, { type: 'add', session: 'guns', exercise: 'preacher_curl' }); assert.equal(ids().at(-1), 'preacher_curl');
  ACTIONS.plan(s, { type: 'drop', session: 'guns', exercise: 'hammer_curl' }); assert.ok(!ids().includes('hammer_curl'));
  ACTIONS.plan(s, { type: 'add', session: 'guns', exercise: 'hammer_curl' }); ACTIONS.plan(s, { type: 'drop', session: 'guns', exercise: 'preacher_curl' }); assert.deepEqual(ids(), full);
  for (const v of [{ type: 'add', exercise: 'incline_curl' }, { type: 'add', exercise: 'push_up' }, { type: 'add', exercise: 'nope' }, { type: 'drop', exercise: 'cable_fly' }]) assert.throws(() => ACTIONS.plan(s, { session: 'guns', ...v }));
});
test('supersets come in pairs with the same number of sets', () => {
  for (const id of WEEK.filter(Boolean)) { const by = {}; for (const i of sessionFor(id).items) if (i.pair) (by[i.pair] ||= []).push(i.sets); for (const p of Object.values(by)) { assert.equal(p.length, 2, id); assert.equal(p[0], p[1], id); } }
});
test('someone who starts midweek has not missed the days before', () => {
  assert.deepEqual(week([], '2027-01-08', 0, { began: '2027-01-07' }).map((d) => d.missed), [false, false, false, true, false, false, false]); assert.equal(planFor('2027-01-07').id, 'guns');
});
test('the new choices are saved and read back', () => {
  const s = { ...empty(), marks: { [today]: { gym: 'no' } }, usual: { snack: USUAL.snack }, began: today }, back = join(split(s));
  assert.deepEqual([back.marks, back.usual, back.began], [s.marks, s.usual, s.began]); assert.deepEqual(join({ 'app/core': { profile: null } }).marks, {});
});
test('"Workout complete" keeps the sets already ticked and lands on the planned day', async () => {
  const { logOf } = await import('../src/data/tools.js'), s = empty(), sets = { incline_db_press: [{ kg: 20, reps: 8, done: true }] };
  s.active = { id: 'w', session: 'push', items: SESSIONS.push.items, started: Date.parse('2026-12-28T17:00'), last: Date.parse('2026-12-28T18:00'), sets };
  const l = logOf(s.active, '2026-12-28'); assert.equal(l.minutes, 60); ACTIONS.finish(s, l); assert.equal(s.active, null); assert.ok(week(s.logs, '2026-12-28')[0].done); assert.equal(doneSets(s.logs[0]), 1);
  assert.equal(new Date(logOf({ ...s, id: 'q', session: 'push', items: SESSIONS.push.items, started: Date.parse('2026-12-29T09:00'), last: Date.parse('2026-12-29T10:00'), sets }, '2026-12-28').date).toLocaleDateString('en-CA'), '2026-12-28');
});
test('the history shows each day with its exercises, sets and reps', async () => {
  const { lines, diary } = await import('../src/data/tools.js'), s = empty(), day = '2026-12-28';
  s.logs.push({ id: 'r', session: 'torso', date: new Date('2026-12-27T12:00').toISOString(), sets: { cable_fly: [{ kg: 12.5, reps: 12, done: true }, { kg: 12.5, reps: 10, done: true }, { kg: 10, reps: 12, done: true }, { kg: 10, reps: 9, done: false }], plank: [{ kg: null, reps: 40, done: true }] } });
  assert.deepEqual(lines(s.logs[0]).map((x) => x.text), ['12.5 kg × 12, 10 · 10 kg × 12', '40 s']);
  ACTIONS.quick(s, { date: day, session: 'push' }); const l = s.logs.find((x) => x.quick), t2 = Object.fromEntries(lines(l).map((x) => [x.id, x.text]));
  assert.equal(Object.keys(t2).length, SESSIONS.push.items.length); assert.equal(t2.incline_db_press, '4 × 6–10'); assert.equal(t2.cable_fly, '3 × 10–15, 12.5 kg');
  ACTIONS.plan(s, { type: 'drop', session: 'push', exercise: 'cable_fly' }); assert.equal(lines(l).length, SESSIONS.push.items.length, 'changing the plan later does not change the past');
  const { did, ...before } = l; assert.equal(lines(before)[0].text, '4 × 6–10', 'workouts ticked before this still read');
  ACTIONS.mark(s, { date: day, slot: 'home', v: 'no' }); const d = diary(s.logs, s.marks); assert.deepEqual(d.map((x) => x.date), [day, '2026-12-27']); assert.deepEqual(d[0].not, ['home']);
});
test('tapping "I ate it" twice logs the meal once', () => {
  const s = empty(), m = dayPlan(today, t)[0].meal, v = { date: today, items: [{ name: m.name, kcal: m.kcal, protein: m.protein, carbs: m.carbs, fat: m.fat, meal: m.id, slot: 'breakfast' }] };
  ACTIONS.food(s, v); ACTIONS.food(s, v); assert.equal(s.foods.length, 1);
  ACTIONS.food(s, { date: today, items: [{ ...v.items[0], slot: undefined }] }); assert.equal(s.foods.length, 2, 'the same food as an extra still counts');
});
test('typed food becomes a sensible rough count', async () => {
  const { guess, weigh, appetite, FOODS } = await import('../src/data/guess.js'), read = (s, k = 1) => guess(s, k).items.map((x) => `${x.food.name} ${x.g}`).join(', ');
  for (const f of FOODS) { const k = 4 * f.protein + 4 * f.carbs + 9 * f.fat; assert.ok(['Beer', 'Wine'].includes(f.name) || Math.abs(k - f.kcal) <= Math.max(16, f.kcal * 0.13), `${f.name}: ${f.kcal} but macros say ${k}`); }
  assert.equal(read('200g rice, 150 g chicken'), 'Rice 200, Chicken 150'); assert.equal(read('chicken 200g with rice'), 'Chicken 200, Rice 220'); assert.equal(read('2 eggs'), 'Eggs 100'); assert.equal(read('pork 200'), 'Pork 200');
  assert.equal(read('pork meat'), 'Pork 170'); assert.equal(read('mac and cheese'), 'Mac and cheese 350'); assert.match(read('spagetti bolognese'), /^Spaghetti bolognese/); assert.match(read('chiken and rcie'), /^Chicken \d+, Rice \d+$/);
  const two = guess('meat and pork', 1.2), kcal = two.items.reduce((n, x) => n + weigh(x.food, x.g).kcal, 0); assert.deepEqual(two.items.map((x) => x.food.name), ['Meat', 'Pork']); assert.ok(kcal > 500 && kcal < 900, `${kcal}`);
  assert.ok(guess('steak and rice', appetite(3000)).items[1].g > guess('steak and rice', appetite(1800)).items[1].g, 'a bigger eater gets bigger portions');
  assert.deepEqual(guess('asdf and rice').unknown, ['asdf']); for (const s of ['', ' ', 'a', '...', '5', 'and and', '1/2', '💪', 'x'.repeat(500), '<b>', '__proto__', 'constructor', '0 eggs', '-3 eggs', '99999 kg rice']) for (const x of guess(s).items) assert.ok(x.g > 0 && x.g <= 3000, s);
});
