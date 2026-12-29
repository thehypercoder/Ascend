// Calories and macros. Shared by the app and the coach.
const DAY = 864e5, day = (d) => Date.parse(`${d}T12:00Z`) / DAY;
export const PHASES = {
  gain: { name: 'Lean gain', delta: 0.1, rate: [0.1, 0.5], text: 'You already see some abs' },
  recomp: { name: 'Recomp', delta: 0, rate: [-0.25, 0.25], text: 'New to lifting, or not sure' },
  cut: { name: 'Cut', delta: -0.2, rate: [-1, -0.4], text: 'Your stomach is soft' },
};
const ACTIVITY = { sit: 1.5, move: 1.65 };       // both include training 5 to 6 times a week

export const latestWeight = (weights) => weights.at(-1)?.kg ?? null;
export const validProfile = (p) => !!p && ['male', 'female'].includes(p.sex) && p.age >= 13 && p.age <= 90 && p.height >= 120 && p.height <= 230 && !!PHASES[p.phase] && !!ACTIVITY[p.activity] && Math.abs(p.adjust || 0) <= 600;

/** Daily targets {kcal, protein, carbs, fat, maintenance, phase, note}, or null until the profile and a weight are in. */
export function targets(p, kg) {
  if (!validProfile(p) || !kg) return null;
  const m2 = (p.height / 100) ** 2, bmi = kg / m2;
  let phase = p.phase, note = null;
  if (phase === 'cut' && p.age < 18) { phase = 'recomp'; note = 'You are under 18, so Ascend does not set a cut. You still grow, and eating enough matters more.'; }
  else if (phase === 'cut' && bmi < 20) { phase = 'recomp'; note = 'You are already light for your height. A cut would cost you muscle, so your target is set to maintenance.'; }
  const bmr = 10 * kg + 6.25 * p.height - 5 * p.age + (p.sex === 'male' ? 5 : -161);      // Mifflin-St Jeor
  const maintenance = bmr * ACTIVITY[p.activity] + (p.adjust || 0);
  const kcal = Math.round(Math.max(maintenance * (1 + PHASES[phase].delta), bmr * 1.15) / 10) * 10;
  const base = Math.min(kg, 27 * m2);                                                          // protein and fat follow lean size
  const protein = Math.round(base * (phase === 'cut' ? 2.2 : 2)), fat = Math.round(Math.max(base * 0.8, kcal * 0.22 / 9));
  return { kcal, protein, fat, carbs: Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4)), maintenance: Math.round(maintenance / 10) * 10, phase, note };
}
/** The target to plan meals with: yours, or a rough one until the profile is complete. */
export function planTarget(s) {
  const kg = latestWeight(s.weights) || 78, own = targets(s.profile, kg);
  return own || { ...targets({ sex: 'male', age: 25, height: 178, activity: 'sit', phase: 'recomp', ...Object.fromEntries(Object.entries(s.profile || {}).filter(([, v]) => v)) }, kg), rough: true };
}
export const sum = (foods) => foods.reduce((t, f) => ({ kcal: t.kcal + f.kcal, protein: t.protein + f.protein, carbs: t.carbs + f.carbs, fat: t.fat + f.fat }), { kcal: 0, protein: 0, carbs: 0, fat: 0 });

/** How a day compares with its target: {state: 'empty' | 'under' | 'protein' | 'over' | 'hit', text}. Within 10% counts as hit. */
export function check(t, e) {
  const kcal = Math.round(t.kcal - e.kcal), protein = Math.round(t.protein - e.protein), short = e.protein < t.protein * 0.9;
  if (!e.kcal) return { state: 'empty', text: 'Nothing logged yet' };
  if (e.kcal > t.kcal * 1.1) return { state: 'over', text: `${-kcal} kcal over${short ? `, ${protein} g protein short` : ''}` };
  if (e.kcal < t.kcal * 0.9) return { state: 'under', text: `${kcal.toLocaleString('en-GB')} kcal${protein > 0 ? ` and ${protein} g protein` : ''} to go` };
  return short ? { state: 'protein', text: `Calories done, ${protein} g protein short` } : { state: 'hit', text: 'On target' };
}

/** Weight trend in % of body weight a week (least squares), and what to do about it. */
export function trend(weights, p, phase) {
  const from = p?.adjustedAt || '0', end = weights.at(-1)?.date;
  const w = weights.filter((x) => x.date >= from && day(end) - day(x.date) <= 28);
  if (w.length < 6 || day(end) - day(w[0].date) < 13) return { ready: false, need: 'Weigh in most mornings for two weeks, and Ascend will correct your calories to your real results.' };
  const xs = w.map((x) => day(x.date)), mx = xs.reduce((a, b) => a + b) / w.length, my = w.reduce((a, x) => a + x.kg, 0) / w.length;
  const kgWeek = 7 * w.reduce((a, x, i) => a + (xs[i] - mx) * (x.kg - my), 0) / xs.reduce((a, x) => a + (x - mx) ** 2, 0);
  const pct = kgWeek / my * 100, [lo, hi] = PHASES[phase].rate;
  return { ready: true, kgWeek, pct, change: pct < lo ? 150 : pct > hi ? -150 : 0 };
}
/** Foods you log often, newest first, without duplicates. */
export function recent(foods, n = 8) {
  const seen = new Map();
  for (const f of foods.toReversed()) { const k = f.name.toLowerCase(); if (!seen.has(k)) seen.set(k, f); if (seen.size >= n) break; }
  return [...seen.values()];
}
const num = (v, max) => { const n = Math.round(+v * 10) / 10; return Number.isFinite(n) && n >= 0 && n <= max ? n : null; };
/** A clean food entry, or null. */
export function cleanFood(f) {
  const name = String(f?.name || '').trim().slice(0, 120), v = { kcal: num(f?.kcal, 10000), protein: num(f?.protein ?? 0, 1000), carbs: num(f?.carbs ?? 0, 2000), fat: num(f?.fat ?? 0, 1000) };
  return name && Object.values(v).every((x) => x !== null) ? { name, amount: String(f.amount || '').trim().slice(0, 60), ...v, kcal: Math.round(v.kcal), ...(/^[a-z_]{1,40}$/.test(f.meal) ? { meal: f.meal } : {}), ...(/^[a-z]{1,12}$/.test(f.slot) ? { slot: f.slot } : {}) } : null;
}
