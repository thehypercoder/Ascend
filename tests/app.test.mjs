import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import * as THREE from 'three';
import { rig } from './rig.mjs';
import { MOVEMENTS } from '../src/three/movements.js';
import { Kit } from '../src/three/kit.js';
import { EXERCISES } from '../src/data/exercises.js';
import { SESSIONS, AREAS, sessionFor, totalSets, minutes } from '../src/data/plan.js';
import { target, lastSets } from '../src/data/progress.js';
import { tweak, weeklySets, planFor, WEEK } from '../src/data/plan.js';
import { week, upNext } from '../src/data/tools.js';
import { targets, trend, cleanFood, check } from '../src/data/food.js';
import { context } from '../server/ai.js';
import { api } from '../server/api.js';

const root = new URL('..', import.meta.url).pathname;
const ids = new Set(JSON.parse(fs.readFileSync(`${root}public/anatomy/muscles.json`)).muscles.map((m) => m.id));

test('every exercise has a movement, real muscles and a preview', () => {
  assert.deepEqual(Object.keys(EXERCISES).sort(), Object.keys(MOVEMENTS).sort());
  for (const [id, e] of Object.entries(EXERCISES)) {
    for (const m of [...e.primary, ...e.secondary]) assert.ok(ids.has(m), `${id}: ${m}`);
    assert.ok(fs.existsSync(`${root}public/thumbs/${id}.webp`), `${id} thumb`);
  }
  for (const a of Object.values(AREAS)) { a.muscles.forEach((m) => assert.ok(ids.has(m), m)); a.lifts.forEach((l) => assert.ok(EXERCISES[l], l)); }
});

test('every movement is physically possible through the whole rep', async () => {
  const { solver } = await rig();
  for (const [id, mv] of Object.entries(MOVEMENTS)) {
    const kit = new Kit(), follow = mv.build(kit);
    let prev = null;
    for (let i = 0; i <= 40; i++) {
      const s = i / 40, M = solver.solve(mv.pose(s));
      follow({ grips: M.grips, s, M });
      for (const n of solver.order) assert.ok(M[n].elements.every(Number.isFinite), `${id} ${n} at ${s}`);
      for (const S of ['Left', 'Right']) {
        assert.ok(M.miss[S] < 0.03, `${id}: ${S} hand ${(M.miss[S] * 100).toFixed(1)} cm short at ${s}`);
        assert.ok((M.legMiss?.[S] || 0) < 0.02, `${id}: ${S} foot ${((M.legMiss?.[S] || 0) * 100).toFixed(1)} cm short at ${s}`);
        const f = new THREE.Vector3().setFromMatrixPosition(M[S + 'Foot']);
        assert.ok(f.z > 0.03, `${id}: foot below the floor at ${s}`);
      }
      const now = ['LeftHand', 'RightHand', 'LeftForeArm', 'RightForeArm', 'LeftLeg', 'RightLeg', 'Head'].map((n) => new THREE.Vector3().setFromMatrixPosition(M[n]));
      if (prev) now.forEach((p, k) => assert.ok(p.distanceTo(prev[k]) < 0.09, `${id}: joint ${k} jumps ${p.distanceTo(prev[k]).toFixed(3)} m at ${s}`));
      prev = now;
    }
    kit.dispose();
  }
});

test('upper body only, six gym days, one day without gym', () => {
  assert.equal(WEEK.filter(Boolean).length, 6); assert.equal(WEEK[6], null);
  const upper = ['Chest', 'Back', 'Shoulders', 'Arms', 'Abs'];
  assert.ok(Object.values(EXERCISES).every((e) => upper.includes(e.group)));
  for (const id of WEEK.filter(Boolean)) assert.ok(minutes(sessionFor(id)) >= 40 && minutes(sessionFor(id)) <= 90, `${id} ${minutes(sessionFor(id))}`);
  assert.equal(WEEK.filter((id) => id && SESSIONS[id].items.some((i) => EXERCISES[i.id].group === 'Arms')).length, 4, 'arms on four days');
  assert.equal(totalSets(sessionFor('push', ['side_delts', 'chest', 'triceps'])), totalSets(sessionFor('push')) + 2);
});

test('the plan follows the weekdays', () => {
  const at = (d) => planFor(d).id, noon = (d) => new Date(`${d}T12:00`).toISOString();
  assert.deepEqual(['2026-12-27', '2026-12-28', '2026-12-31', '2027-01-03', '2027-01-07', '2027-01-11', '2027-01-14'].map(at), [null, 'push', 'guns', null, 'guns', 'push', 'guns']);
  assert.equal(at('2027-03-29'), 'push', 'still Monday after the clocks change');
  for (const g of ['Chest', 'Back', 'Shoulders', 'Arms']) assert.ok(WEEK.filter((id) => id && SESSIONS[id].items.some((i) => EXERCISES[i.id].group === g)).length >= 2, g);
  assert.deepEqual([week([], '2026-12-27')[0].date, upNext([], '2026-12-27').date], ['2026-12-28', '2026-12-28'], 'the day before the start shows the first week');
  const logs = [{ date: noon('2026-12-28'), session: 'push', sets: {} }, { date: noon('2026-12-31'), session: 'pull', sets: {} }], w = week(logs, '2027-01-01');
  assert.deepEqual(w.map((d) => (d.done ? 'done' : d.missed ? 'missed' : 'open')), ['done', 'done', 'missed', 'missed', 'open', 'open', 'open']);
  assert.equal(upNext(logs, '2027-01-01').id, 'torso'); assert.equal(upNext(logs, '2027-01-03').date, '2027-01-04');
  assert.ok(week(logs, '2027-01-04').every((d) => !d.done), 'a new week starts empty');
});

test('every day ends with abs at home, and evenings are short', () => {
  for (let i = 0; i < 14; i++) {
    const d = new Date(Date.UTC(2026, 11, 28 + i)).toISOString().slice(0, 10), { id, evening } = planFor(d), all = [id, evening].filter(Boolean).flatMap((k) => (SESSIONS[k].home ? SESSIONS[k].items : []));
    assert.ok(all.some((x) => EXERCISES[x.id].group === 'Abs'), d);
    if (evening) assert.ok(minutes(sessionFor(evening)) <= 30, `${evening} ${minutes(sessionFor(evening))}`);
  }
  const l = [{ date: new Date('2027-01-10T20:00').toISOString(), session: 'eve_rest', sets: {} }];
  assert.deepEqual(week(l, '2027-01-10').filter((d) => d.eveningDone).map((d) => d.day), ['Sun'], 'only that day is ticked');
});

test('a day is judged against its target', () => {
  const t = { kcal: 2800, protein: 160 }, c = (kcal, protein) => check(t, { kcal, protein }).state;
  assert.deepEqual([c(0, 0), c(1500, 90), c(2800, 160), c(2800, 100), c(3300, 170)], ['empty', 'under', 'hit', 'protein', 'over']);
});

test('progression', () => {
  const item = { id: 'bench_press', sets: 3, reps: [5, 8] }, ex = EXERCISES.bench_press;
  const log = (...r) => [{ date: '2026-01-01', sets: { bench_press: r.map(([kg, reps, done = true]) => ({ kg, reps, done })) } }];
  assert.equal(target([], item, ex).kg, null);
  assert.deepEqual([target(log([60, 8], [60, 8], [60, 8]), item, ex)].map((t) => [t.kg, t.reps])[0], [62.5, 5]);
  assert.deepEqual([target(log([60, 8], [60, 7], [60, 6]), item, ex)].map((t) => [t.kg, t.reps])[0], [60, 7]);
  assert.equal(target(log([60, 8], [60, 8]), item, ex).kg, 60, 'a missed set means no increase');
  assert.equal(lastSets(log([60, 8, false]), 'bench_press'), null);
  const home = (...r) => [{ date: '2026-01-01', sets: { db_row: r.map((reps) => ({ kg: 15, reps, done: true })) } }], row = { id: 'db_row', sets: 2, reps: [10, 20] };
  assert.deepEqual([target([], row, EXERCISES.db_row).kg, target(home(20, 20), row, EXERCISES.db_row).kg], [15, 15], 'home dumbbells never get heavier');
  assert.equal(target(home(12, 11), row, EXERCISES.db_row).reps, 12);
});

test('storage: workouts and photos are saved, and other sites cannot write', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ascend-')); const { mw } = api(dir);
  const srv = http.createServer((q, r) => mw(q, r, () => { r.statusCode = 404; r.end(); })).listen(0, '127.0.0.1'); await new Promise((r) => srv.once('listening', r));
  t.after(() => { srv.close(); fs.rmSync(dir, { recursive: true }); });
  const base = `http://127.0.0.1:${srv.address().port}/api`, h = { 'x-ascend': '1' };
  const j = async (p, o = {}) => { const r = await fetch(base + p, { headers: h, ...o }); return [r.status, await r.json()]; };
  assert.equal((await fetch(`${base}/finish`, { method: 'POST', body: '{}' })).status, 403);
  await Promise.all([1, 2, 3].map((n) => j('/finish', { method: 'POST', body: JSON.stringify({ id: `w${n}`, sets: {} }) })));
  await j('/finish', { method: 'POST', body: JSON.stringify({ id: 'w1', sets: {} }) });
  assert.equal((await j('/state'))[1].logs.length, 3);
  const jpg = Buffer.concat([Buffer.from('ffd8ffe000104a464946000101000048004800', 'hex'), Buffer.alloc(2000, 7), Buffer.from('ffd9', 'hex')]), png = fs.readFileSync(`${root}ios/Assets.xcassets/AppIcon.appiconset/icon.png`);
  assert.equal((await j('/photo?view=front&date=2026-01-02', { method: 'POST', body: jpg }))[0], 200);
  const [, s] = await j('/photo?view=back&date=2026-01-01', { method: 'POST', body: png });
  assert.deepEqual(s.photos.map((p) => p.view), ['back', 'front']);
  const img = Buffer.from(await (await fetch(`${base}/photo/${s.photos[0].file}`)).arrayBuffer()); assert.equal(img[0], 0xff);
  assert.equal((await j('/photo?view=front&date=2026-01-02', { method: 'POST', body: 'not a photo' }))[0], 400);
  assert.equal((await fetch(`${base}/photo/..%2fstate.json`)).status, 404);
  assert.equal((await j(`/photo/${s.photos[0].id}`, { method: 'DELETE' }))[1].photos.length, 1);
  assert.equal(fs.readdirSync(path.join(dir, 'removed')).length, 1);
});

test('plan changes and weekly volume', () => {
  const w = weeklySets([]); for (const g of ['Chest', 'Back', 'Shoulders', 'Arms', 'Abs']) assert.ok(w[g] >= 15 && w[g] <= (['Arms', 'Abs'].includes(g) ? 40 : 26), `${g} ${w[g]}`);      // arms are two muscles
  assert.ok(SESSIONS.home.items.every((i) => EXERCISES[i.id].home));
  let t = tweak({}, { type: 'swap', session: 'push', exercise: 'machine_chest_press', to: 'bench_press' });
  assert.ok(sessionFor('push', [], t).items.some((i) => i.id === 'bench_press' && i.swapped));
  t = tweak(t, { type: 'sets', session: 'push', exercise: 'bench_press', sets: 5 });
  assert.equal(sessionFor('push', [], t).items.find((i) => i.id === 'bench_press').sets, 5);
  t = tweak(t, { type: 'swap', session: 'push', exercise: 'bench_press', to: 'machine_chest_press' });
  assert.ok(!sessionFor('push', [], t).items.some((i) => i.swapped));
  for (const bad of [{ type: 'swap', session: 'push', exercise: 'machine_chest_press', to: 'db_floor_press' }, { type: 'swap', session: 'push', exercise: 'incline_db_press', to: 'lat_pulldown_x' }, { type: 'swap', session: 'push', exercise: 'incline_db_press', to: 'cable_fly' }, { type: 'sets', session: 'push', exercise: 'incline_db_press', sets: 12 }, { type: 'sets', session: 'nope', exercise: 'x', sets: 2 }]) assert.equal(tweak({}, bad), null);
});

test('food targets are sane and never extreme', () => {
  const p = { sex: 'male', age: 22, height: 180, activity: 'sit', phase: 'gain' };
  assert.equal(targets(null, 80), null); assert.equal(targets(p, null), null);
  for (const phase of ['gain', 'recomp', 'cut']) for (const kg of [50, 75, 110, 160]) for (const age of [15, 22, 60]) for (const sex of ['male', 'female']) for (const adjust of [-600, 0, 600]) {
    const q = { ...p, phase, age, sex, adjust }, t = targets(q, kg), bmr = 10 * kg + 6.25 * 180 - 5 * age + (sex === 'male' ? 5 : -161);
    assert.ok(t.kcal >= bmr * 1.14 && t.carbs >= 0 && Math.abs(t.protein * 4 + t.carbs * 4 + t.fat * 9 - t.kcal) < 12, JSON.stringify([q, kg, t]));
    if (phase === 'cut' && (age < 18 || kg === 50)) assert.equal(t.phase, 'recomp');
  }
  const days = (per) => Array.from({ length: 20 }, (_, i) => ({ date: `2026-01-${String(i + 1).padStart(2, '0')}`, kg: 80 + per * i }));
  assert.equal(trend(days(0), p, 'gain').change, 150); assert.equal(trend(days(0), p, 'recomp').change, 0); assert.equal(trend(days(0.2), p, 'gain').change, -150); assert.equal(trend(days(0).slice(0, 5), p, 'gain').ready, false);
  assert.equal(cleanFood({ name: 'x', kcal: 'abc' }), null); assert.equal(cleanFood({ name: '', kcal: 5 }), null);
});

test('storage: food, weight, profile and the coach context', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ascend-')); const { mw } = api(dir);
  const srv = http.createServer((q, r) => mw(q, r, () => r.end())).listen(0, '127.0.0.1'); await new Promise((r) => srv.once('listening', r));
  t.after(() => { srv.close(); fs.rmSync(dir, { recursive: true }); });
  const j = async (m, p, b) => { const r = await fetch(`http://127.0.0.1:${srv.address().port}/api${p}`, { method: m, headers: { 'x-ascend': '1' }, body: b && JSON.stringify(b) }); return [r.status, await r.json()]; };
  assert.equal((await j('PUT', '/profile', { sex: 'male', age: 3, height: 180, phase: 'gain', activity: 'sit', kg: 80 }))[0], 400);
  assert.equal((await j('PUT', '/profile', { sex: 'male', age: 22, height: 180, phase: 'gain', activity: 'sit', kg: 80 }))[0], 200);
  assert.equal((await j('PUT', '/weight', { date: '2026-01-01', kg: 5 }))[0], 400);
  assert.equal((await j('POST', '/food', { date: '2026-01-01', items: [{ name: 'Rice', kcal: -5 }] }))[0], 400);
  const [, s] = await j('POST', '/food', { date: '2026-01-01', items: [{ name: 'Rice', kcal: 200, carbs: 44 }] });
  assert.equal(s.foods.length, 1); assert.match(context(s, '2026-01-01'), /200 kcal[^]*Rice/);
  assert.equal((await j('DELETE', `/food/${s.foods[0].id}`))[1].foods.length, 0);
  assert.equal((await j('POST', '/coach', { text: ' ' }))[0], 400);
});

test('meals: pictures exist, days hit the target, groceries cover the plan', async () => {
  const M = await import('../src/data/meals.js');
  assert.ok(!fs.existsSync(`${root}public/gym`), 'no gym equipment photos');
  for (const id of Object.keys(M.INGREDIENTS)) assert.ok(fs.existsSync(`${root}public/ing/${id}.webp`), id);
  for (const id of Object.keys(M.MEALS)) for (const p of M.mealPics(id)) assert.ok(fs.existsSync(`${root}public${p}`), p);
  for (const phase of ['gain', 'recomp', 'cut']) for (const kg of [60, 80, 100]) {
    const t = targets({ sex: 'male', age: 25, height: 180, activity: 'sit', phase }, kg);
    for (let d = 0; d < 14; d++) {
      const day = M.dayPlan(M.shift('2026-12-26', d), t), k = day.reduce((a, x) => a + x.meal.kcal, 0), p = day.reduce((a, x) => a + x.meal.protein, 0);
      // calories must match closely; a little extra protein is harmless, too little is not
      assert.ok(Math.abs(k / t.kcal - 1) < 0.06, `${phase} ${kg} kg day ${d}: ${k} of ${t.kcal} kcal`); assert.ok(p / t.protein > 0.93 && p / t.protein < 1.3, `${phase} ${kg} kg day ${d}: ${p} of ${t.protein} g`);
    }
  }
  const t = targets({ sex: 'male', age: 25, height: 180, activity: 'sit', phase: 'recomp' }, 80), g = (days, avoid) => Object.fromEntries(Object.values(M.groceries('2026-12-26', days, t, {}, avoid)).flat().map((x) => [x.id, x.g]));
  const need = {}; for (let d = 0; d < 7; d++) for (const { meal } of M.dayPlan(M.shift('2026-12-26', d), t)) for (const [id, n] of Object.entries(meal.grams)) need[id] = (need[id] || 0) + n;
  for (const [id, n] of Object.entries(need)) assert.ok(g(7, [])[id] >= n - 1e-6, id);
  assert.ok(!('eggs' in g(7, ['eggs']))); assert.deepEqual(M.groceries('2026-12-26', 7, t, {}, Object.keys(M.INGREDIENTS)), {});
  assert.equal(M.dayPlan('2026-12-27', t, { '2026-12-26': { dinner: 'bolognese' } })[1].meal.id, 'bolognese');
  assert.deepEqual([M.picture({ name: 'Eggs fried in butter' }), M.picture({ name: 'Grilled chicken with rice' }), M.picture({ name: 'Mystery' })], [['/ing/eggs.webp'], ['/ing/chicken_breast.webp'], []]);
});

test('photos: every muscle is scored, bad answers are cleaned and scores stay on one scale', async () => {
  const { checkAnalysis, physiquePrompt, lastScores } = await import('../src/data/prompts.js'), { photosToAnalyse, ACTIONS, empty } = await import('../src/data/actions.js');
  const r = checkAnalysis({ usable: true, summary: 'Good start.', bodyfat: { low: 14, high: 18 }, look: [{ part: 'abs', score: 14, note: 'n', change: 'better' }, { part: 'abs', score: 2, note: '' }, { part: 'height', score: 5 }], areas: [{ area: 'biceps', score: 5, note: 'n', change: 'bigger' }, { area: 'legs', score: 3 }], priorities: ['biceps'], strengths: [], goal: { headline: 'g', targets: [{ area: 'biceps', growth: 1 }] } });
  assert.deepEqual(r.look, [{ part: 'abs', score: 10, note: 'n', change: 'better' }]);
  assert.deepEqual(r.areas, [{ area: 'biceps', score: 5, note: 'n', change: 'unclear' }]);
  assert.deepEqual(r.bodyfat, { low: 14, high: 18 });
  assert.equal('bodyfat' in checkAnalysis({ summary: 's', bodyfat: { low: 20, high: 10 } }), false);
  const s = empty(); for (const [view, date] of [['front', '2026-12-28'], ['abs', '2026-12-28'], ['front', '2027-01-25'], ['abs', '2027-01-25'], ['arms', '2027-01-25'], ['front', '2027-01-20']]) ACTIONS.addPhoto(s, { id: view + date, view, date });
  const p = photosToAnalyse(s);
  assert.deepEqual(p.now.map((x) => x.id), ['front2027-01-25', 'abs2027-01-25', 'arms2027-01-25']);
  assert.deepEqual(p.before.map((x) => x.id), ['front2026-12-28', 'abs2026-12-28']);
  s.analyses = [{ ...r, date: '2026-12-28T10:00:00Z', photos: ['x'] }];
  assert.match(physiquePrompt(p.now, p.before, [], lastScores(s)), /scores from 2026-12-28: abs 10, biceps 5/);
});
