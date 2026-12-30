// Consistency, sets a week, recovery, the 3D body, and the pictures that belong to words.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { steady, planSets, week, beats } from '../src/data/tools.js'; import { recovery, shape, word } from '../src/data/body.js';
import { SESSIONS, AREAS, START } from '../src/data/plan.js'; import { EXERCISES, GROUPS } from '../src/data/exercises.js';
import { picture, MEALS } from '../src/data/meals.js'; import { FOODS } from '../src/data/guess.js';
const day = (n) => { const d = new Date(`${START}T12:00`); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-CA'); };
const done = (session, date, n = 3) => ({ id: `${session}${date}`, session, date: `${date}T17:00:00`, minutes: 50, sets: Object.fromEntries(SESSIONS[session].items.map((i) => [i.id, Array.from({ length: n }, () => ({ kg: 20, reps: 10, done: true }))])) });
/** Every planned gym day from the start up to `to`, without the days in `miss`. */
const trained = (to, miss = []) => { const out = []; for (let i = 0; i < to; i++) { const d = day(i), { id } = week([], d).find((x) => x.date === d); if (id && !miss.includes(i)) out.push(done(id, d)); } return out; };

test('consistency counts weeks, and one missed day breaks nothing', () => {
  assert.deepEqual(steady([], day(0)), { weeks: 0, done: 0, planned: 0 });
  assert.equal(steady(trained(21), day(20)).weeks, 3); assert.equal(steady(trained(21, [1, 8]), day(20)).weeks, 3);
  const s = steady(trained(28), day(27)); assert.equal(s.done, s.planned); assert.ok(s.planned >= 23);
});
test('a week without training starts the count again, and the running week never lowers it', () => {
  const gap = [7, 8, 9, 10, 11, 12, 13]; assert.equal(steady(trained(21, gap), day(20)).weeks, 1);
  assert.equal(steady(trained(14), day(14)).weeks, 2); assert.equal(steady(trained(14), day(16)).weeks, 2);
});
test('sets a week cover the whole upper body, never legs in the standard plan', () => {
  const rows = planSets([], {}), of = Object.fromEntries(rows); assert.ok(!('Legs' in of));
  for (const a of ['chest', 'lats', 'side_delts', 'biceps', 'triceps', 'abs']) assert.ok(of[AREAS[a].name] >= 6, `${a} ${of[AREAS[a].name]}`);
  assert.deepEqual(rows.map((r) => r[1]), rows.map((r) => r[1]).sort((a, b) => b - a));
  assert.ok(Object.fromEntries(planSets(['biceps'], {}))[AREAS.biceps.name] > of[AREAS.biceps.name]);
});
test('a muscle is tired right after training and fresh three days later', () => {
  const log = done('push', day(0)), at = Date.parse(log.date), now = recovery([log], at + 36e5), later = recovery([log], at + 73 * 36e5);
  assert.ok(now.chest.left > 0.8 && now.lats.left === 0); assert.ok(Object.values(later).every((x) => x.left === 0)); assert.ok(now.chest.hours <= 72);
});
test('the 3D body only grows with training, and never past the peak', () => {
  const sum = (m) => [...m.values()].reduce((a, b) => a + b, 0), start = sum(shape({ logs: [] }, 'start')), some = sum(shape({ logs: trained(14) })), more = sum(shape({ logs: trained(120) })), peak = sum(shape({ logs: [] }, 'goal'));
  assert.ok(start < some && some < more && more < peak); assert.equal(sum(shape({ logs: [] })), start);
});
test('every workout has a big word with its own figure', () => {
  const words = new Set([...Object.keys(SESSIONS).map((id) => word({ id, items: SESSIONS[id].items })), word({ items: [] }), ...GROUPS, 'Home', 'Legs', 'Cardio', 'Hero']);
  for (const w of words) assert.ok(fs.existsSync(`public/figure/${w.toLowerCase()}.webp`), w);
  for (const id of Object.keys(EXERCISES)) assert.ok(fs.existsSync(`public/thumbs/${id}.webp`), id);
});
test('a typed food gets a picture of that food or none, never of another one', () => {
  const pic = (name) => picture({ name })[0]; for (const n of ['Peach', 'Pear', 'Nutella', 'Protein bar', 'Rice cakes']) assert.equal(pic(n), undefined, n);
  assert.match(pic('Burger'), /beef_burger/); assert.match(pic('Peas'), /ing\/peas/); assert.match(pic('Peanuts'), /ing\/peanuts/); assert.match(pic('Pizza'), /meals\/pizza/); assert.match(pic('Peanut butter'), /peanut_butter/);
  for (const f of FOODS) for (const p of picture({ name: f.name })) assert.ok(fs.existsSync(`public${p}`), `${f.name}: ${p}`);
  for (const id of Object.keys(MEALS)) for (const p of picture({ name: '', meal: id })) assert.ok(fs.existsSync(`public${p}`), p);
});
test('a record needs more weight, or more reps with the same weight', () => {
  const logs = [{ id: 'a', session: 'push', date: `${day(0)}T17:00:00`, minutes: 1, sets: { cable_fly: [{ kg: 20, reps: 10, done: true }] } }];
  assert.ok(beats(logs, 'cable_fly', { kg: 22.5, reps: 10 }, [])); assert.ok(beats(logs, 'cable_fly', { kg: 20, reps: 11 }, [])); assert.ok(!beats(logs, 'cable_fly', { kg: 20, reps: 10 }, [])); assert.ok(!beats([], 'cable_fly', { kg: 20, reps: 10 }, []));
});
