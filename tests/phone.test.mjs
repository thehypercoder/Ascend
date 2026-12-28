import test from 'node:test';
import assert from 'node:assert/strict';
import { split, join, changes, partial } from '../src/cloud.js';
import { empty, ACTIONS } from '../src/data/actions.js';
import { plates, warmups, records, alternatives, areaSets, week, calendar, volume } from '../src/data/tools.js';
import { EXERCISES } from '../src/data/exercises.js';
const set = (kg, reps, done = true) => ({ kg, reps, done });
const log = (id, date, sets) => ({ id, session: 'push', date, minutes: 60, sets });

test('phone storage: a state survives being split into documents and put back', () => {
  const s = { ...empty(), profile: { height: 180 }, weights: [{ date: '2026-12-26', kg: 80 }], logs: [log('b', '2026-12-26T10:00:00Z', { cable_fly: [set(10, 12)] }), log('a', '2026-12-25T10:00:00Z', { cable_fly: [set(10, 10)] })].reverse(), foods: [{ id: 'x', date: '2026-12-26', name: 'Egg', kcal: 70 }] };
  assert.deepEqual(join(split(s)), JSON.parse(JSON.stringify(s)));
  assert.deepEqual(join({}), JSON.parse(JSON.stringify(empty())));
});
test('phone storage: only what changed is sent, and removals are sent as null', () => {
  const a = { ...empty(), foods: [{ id: 'x', date: '2026-12-26' }] }, b = structuredClone(a); b.foods = []; b.weights.push({ date: '2026-12-26', kg: 79 });
  assert.deepEqual(changes(a, b), { 'app/weights': { list: [{ date: '2026-12-26', kg: 79 }] }, 'foods/2026-12-26': null });
  assert.deepEqual(changes(a, structuredClone(a)), {});
});
test('coach reply can be shown while it is being written', () => {
  assert.equal(partial('{"reply": "Eat \\"more\\" now\\nand'), 'Eat "more" now\nand');
  assert.equal(partial('{"rep'), ''); assert.equal(partial('{"reply":"a\\'), 'a');
});
test('plates and warm-up sets', () => {
  assert.deepEqual(plates(100, 20), { side: [25, 15], left: 0 }); assert.deepEqual(plates(20, 20), { side: [], left: 0 });
  assert.deepEqual(plates(142.5, 0).side, [25, 25, 20, 1.25]);
  const w = warmups('bench_press', 80); assert.equal(w.length, 3); assert.ok(w.every((x) => x.kg >= 20 && x.kg < 80)); assert.deepEqual(warmups('push_up', null), []);
});
test('records need an earlier result and a real improvement', () => {
  const a = log('a', '2026-12-20T10:00:00Z', { cable_fly: [set(10, 10)] }), b = log('b', '2026-12-22T10:00:00Z', { cable_fly: [set(12.5, 10)], face_pull: [set(20, 15)] }), c = log('c', '2026-12-24T10:00:00Z', { cable_fly: [set(12.5, 10)] });
  assert.deepEqual(records([a], a), []); assert.deepEqual(records([a, b], b), ['cable_fly']); assert.deepEqual(records([a, b, c], c), []);
});
test('swaps stay in the same place and muscle group', () => {
  for (const id of Object.keys(EXERCISES)) for (const x of alternatives(id, [id])) { assert.equal(EXERCISES[x].group, EXERCISES[id].group); assert.equal(!!EXERCISES[x].home, !!EXERCISES[id].home); }
});
test('week, calendar and sets per area', () => {
  const l = [log('a', '2026-12-24T12:00:00', { cable_fly: [set(10, 10), set(10, 10, false)] })], now = Date.parse('2026-12-26T12:00:00');
  assert.deepEqual(week([log('b', '2026-12-31T12:00:00', {})], '2027-01-02').map((d) => d.trained), [false, false, false, true, false, false, false]); assert.equal(week(l, '2027-01-10')[0].date, '2027-01-04');
  const c = calendar(l, '2026-12-26'); assert.equal(c.length, 98); assert.equal(c.at(-1).date, '2026-12-27'); assert.equal(c.find((d) => d.date === '2026-12-24').sets, 1);
  assert.equal(areaSets(l, 7, now).chest ?? areaSets(l, 7, now).upper_chest, 1); assert.ok(Object.values(areaSets(l, 1, now)).every((n) => n === 0)); assert.ok(volume(l[0]) > 0);
});
test('weights saved twice in a day replace each other', () => { const s = empty(); ACTIONS.weight(s, { date: '2026-12-26', kg: 80 }); ACTIONS.weight(s, { date: '2026-12-26', kg: 79 }); assert.equal(s.weights.length, 1); });
