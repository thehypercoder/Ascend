// Fitting the meals to your daily target, and what to buy for them. The recipes are in cookbook.js, the ingredients in pantry.js.
import { INGREDIENTS, AISLES, SPICES, WORDS } from './pantry.js';
import { MEALS, USUAL, NO_PHOTO } from './cookbook.js';
export { INGREDIENTS, AISLES, SPICES, MEALS, USUAL };
export const SLOTS = [['breakfast', 'Breakfast', 0.25], ['lunch', 'Lunch', 0.3], ['snack', 'Snack', 0.15], ['dinner', 'Dinner', 0.3]];
const kindOf = (slot) => (slot === 'lunch' || slot === 'dinner' ? 'main' : slot);

const nutri = (id, g) => { const [kcal, protein, carbs, fat] = INGREDIENTS[id].n.map((v) => v * g / 100); return { kcal, protein, carbs, fat }; };
const add = (a, b) => ({ kcal: a.kcal + b.kcal, protein: a.protein + b.protein, carbs: a.carbs + b.carbs, fat: a.fat + b.fat });
const zero = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
const total = (o) => Object.entries(o).reduce((t, [id, g]) => add(t, nutri(id, g)), zero);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Amounts you can really measure: whole eggs and slices, else 5 or 10 g steps. */
const measure = (id, g) => { const { piece, whole } = INGREDIENTS[id]; if (piece) { const half = whole ? 1 : 0.5; return Math.max(half, Math.round(g / piece / half) * half) * piece; } return g < 50 ? Math.max(5, Math.round(g / 5) * 5) : Math.round(g / 10) * 10; };

/** Extras in amounts you can still measure: half a pepper, 5 g steps. */
const tidy = (id, g) => { const { piece } = INGREDIENTS[id]; return piece && piece >= 50 ? Math.max(0.5, Math.round(g / piece * 2) / 2) * piece : g < 20 ? Math.max(1, Math.round(g)) : g < 100 ? Math.round(g / 5) * 5 : Math.round(g / 10) * 10; };
const rich = (k) => INGREDIENTS[k].n[0] > 300;
/** How far a plate is from its goal: calories count most, then too little protein. Under 1 is a good fit. */
const off = (n, goal) => ((n.kcal / goal.kcal - 1) / 0.08) ** 2 + ((n.protein / goal.protein - 1) / (n.protein < goal.protein ? 0.12 : 0.35)) ** 2 + (Math.max(0, n.fat / goal.fat - 1) / 0.9) ** 2;
const mix = (P, b, C, a, X) => ({ kcal: P.kcal * b + C.kcal * a + X.kcal, protein: P.protein * b + C.protein * a + X.protein, fat: P.fat * b + C.fat * a + X.fat });

/** A meal sized for {kcal, protein, fat}: protein foods scale to the protein, staples to the calories, the rest stays as the recipe has it. */
export function portion(id, goal) {
  const { p, c, x: raw } = MEALS[id].items, P = total(p), C = total(c);
  const plate = (b, a, x) => {
    const grams = Object.fromEntries(Object.entries(p).map(([k, g]) => [k, measure(k, g * b)])), X = total(x);
    if (a == null) a = clamp((goal.kcal - X.kcal - total(grams).kcal) / C.kcal, 0.25, 2.6);              // after rounding the protein, carbs make up the calories
    for (const [k, g] of Object.entries(c)) grams[k] = measure(k, g * a);
    for (const [k, g] of Object.entries(x)) grams[k] = (grams[k] || 0) + g;
    return { grams, n: total(grams) };
  };
  const fatOf = (f) => Object.entries(raw).filter(([k]) => rich(k) === f).reduce((s, [k, g]) => s + nutri(k, g).fat, 0);
  const lean = clamp((goal.fat - P.fat - fatOf(false)) / (fatOf(true) || 1), 0.4, 1);        // oil, nuts, cheese and honey shrink to fit the fat target
  const x = Object.fromEntries(Object.entries(raw).map(([k, g]) => [k, rich(k) ? Math.round(g * lean) : g])), X = total(x), K = goal.kcal - X.kcal, R = goal.protein - X.protein;
  const det = P.kcal * C.protein - C.kcal * P.protein;
  let best = plate(clamp((K * C.protein - C.kcal * R) / det, 0.3, 2.2), null, x), err = off(best.n, goal);
  if (err > 1) {        // someone much smaller or bigger than the recipe was written for: the extras change size too
    const tries = [];
    for (let s = 0.3; s <= 1.61; s += 0.1) for (const l of [0.35, 0.7, 1]) {
      const xs = Object.fromEntries(Object.entries(raw).map(([k, g]) => [k, tidy(k, g * s * (rich(k) ? l : 1))])), Xs = total(xs); let top = null;
      for (let b = 0.3; b <= 2.21; b += 0.1) for (let a = 0.25; a <= 2.6; a += 0.15) { const e = off(mix(P, b, C, a, Xs), goal) + ((s - 1) ** 2 + (b - a) ** 2 + (1 - l) ** 2) * 0.12; if (!top || e < top.e) top = { e, b, a, xs }; }
      tries.push(top);
    }
    for (const t of tries.sort((u, v) => u.e - v.e).slice(0, 8)) for (const a of [null, t.a]) { const q = plate(t.b, a, t.xs), e = off(q.n, goal); if (e < err - 0.05) { best = q; err = e; } }
  }
  const { grams, n } = best;
  return { id, ...MEALS[id], grams, kcal: Math.round(n.kcal), protein: Math.round(n.protein), carbs: Math.round(n.carbs), fat: Math.round(n.fat) };
}
const uses = (id, avoid) => ['p', 'c', 'x'].some((k) => Object.keys(MEALS[id].items[k]).some((g) => avoid.includes(g)));
export const options = (slot, avoid = []) => Object.keys(MEALS).filter((id) => MEALS[id].slot === kindOf(slot) && !uses(id, avoid));
const dayNo = (d) => Math.round(Date.parse(`${d}T12:00Z`) / 864e5);
export const shift = (d, n) => new Date(Date.parse(`${d}T12:00Z`) + n * 864e5).toISOString().slice(0, 10);
/** Your list for a slot, favourites first. Foods you don't eat are left out and the next meal that fits takes their place. */
export const usualOf = (slot, usual = {}, avoid = []) => { const all = options(slot, avoid); return [...new Set([...[...(usual[slot] || []), ...USUAL[slot]].filter((id) => all.includes(id)), ...all])].slice(0, Math.max(USUAL[slot].length, usual[slot]?.length || 0)); };
/** What you choose from on a day. For lunch, last night's dinner is one of them. */
function choices(date, slot, picks, avoid, usual) {
  const id = pick(date, slot, picks, avoid, usual), last = slot === 'lunch' ? pick(shift(date, -1), 'dinner', picks, avoid, usual) : null, list = [...new Set([last, ...usualOf(slot, usual, avoid)].filter(Boolean))];
  return !id || list.includes(id) ? list : [...list, id];
}
const pick = (date, slot, picks, avoid, usual) => {
  const fits = options(slot, avoid), mine = (usual[slot] || []).filter((id) => fits.includes(id)), list = mine.length ? mine : usualOf(slot, usual, avoid), own = picks[date]?.[slot];      // your favourites take turns, else the whole list does
  if (own && fits.includes(own)) return own;
  if (slot === 'lunch') { const last = pick(shift(date, -1), 'dinner', picks, avoid, usual); if (last) return last; }      // lunch = last night's dinner, cooked double
  return list.length ? list[dayNo(date) % list.length] : null;
};
/** The day's four meals sized to the target: [{slot, label, meal, leftover}]. */
export function dayPlan(date, t, picks = {}, avoid = [], usual = {}) {
  let { kcal, protein, fat } = t, shares = 1;                      // each meal makes up for what rounding did to the ones before it
  return SLOTS.map(([slot, label, share]) => {
    const id = pick(date, slot, picks, avoid, usual), k = share / shares, goal = { kcal: kcal * k, protein: protein * k, fat: fat * k }, meal = id && portion(id, goal);
    if (meal) { kcal -= meal.kcal; protein -= meal.protein; fat -= meal.fat; } else { kcal -= kcal * k; protein -= protein * k; fat -= fat * k; }
    shares -= share;
    return { slot, label, meal, choices: choices(date, slot, picks, avoid, usual).map((x) => (x === id ? meal : portion(x, goal))), leftover: slot === 'lunch' && id === pick(shift(date, -1), 'dinner', picks, avoid, usual) };
  });
}
/** "3 eggs", "180 g", "1.2 kg", "250 ml". */
export function amount(id, g) {
  const { piece, one, many, ml, state } = INGREDIENTS[id];
  if (piece) { const n = Math.round(g / piece * 2) / 2; return `${n === 0.5 ? 'half' : String(n).replace('.5', '½')} ${n <= 1 ? (n === 0.5 ? `a${/^[aeiou]/.test(one) ? 'n' : ''} ${one}` : one) : many}`; }
  return g >= 1000 ? `${(g / 1000).toFixed(1).replace('.0', '')} ${ml ? 'liters' : 'kg'}${state ? ` ${state}` : ''}` : `${g} ${ml ? 'ml' : 'g'}${state ? ` ${state}` : ''}`;
}
/** What to buy for a number of days, by aisle: {aisle: [{id, g}]}. Rounded up to sensible amounts. */
export function groceries(from, days, t, picks, avoid, usual) {
  const sum = {}, rack = new Set();
  for (let d = 0; d < days; d++) for (const { meal } of dayPlan(shift(from, d), t, picks, avoid, usual)) if (meal) { for (const [id, g] of Object.entries(meal.grams)) sum[id] = (sum[id] || 0) + g; for (const k of meal.s) rack.add(k); }
  const up = (id, g) => { const { piece } = INGREDIENTS[id]; return piece ? Math.ceil(g / piece - 1e-9) * piece : Math.ceil(g / (g > 1000 ? 100 : 50) - 1e-9) * (g > 1000 ? 100 : 50); };
  const all = [...Object.keys(AISLES).map((a) => [a, Object.keys(sum).filter((id) => INGREDIENTS[id].aisle === a).map((id) => ({ id, g: up(id, sum[id]) }))]), ['spices', Object.keys(SPICES).filter((k) => rack.has(k)).map((id) => ({ id, g: 0 }))]];
  return Object.fromEntries(all.filter(([, l]) => l.length));
}
/** What a meal is made of, for the filters in the cookbook. */
const has = (id, l) => l.some((k) => ['p', 'c'].some((g) => k in MEALS[id].items[g]));
export const KINDS = { chicken: ['Chicken', (id) => has(id, ['chicken_breast', 'chicken_thighs', 'turkey', 'ground_turkey'])], beef: ['Beef', (id) => has(id, ['steak', 'beef_mince', 'lamb'])], fish: ['Fish', (id) => has(id, ['salmon', 'smoked_salmon', 'tuna', 'cod', 'sea_bass', 'prawns'])], pork: ['Pork', (id) => has(id, ['pork', 'ham']) || 'bacon' in MEALS[id].items.x], veggie: ['Meat-free', (id) => !['chicken', 'beef', 'fish', 'pork'].some((k) => KINDS[k][1](id))], quick: ['Quick', (id) => MEALS[id].mins <= 15] };
/** Meals that match typed words: the name or anything in them. */
export function find(ids, text) { const w = text.toLowerCase().split(/[^a-z]+/).filter(Boolean); return w.length ? ids.filter((id) => { const all = [MEALS[id].name, ...['p', 'c', 'x'].flatMap((g) => Object.keys(MEALS[id].items[g]).map((k) => INGREDIENTS[k].name))].join(' ').toLowerCase(); return w.every((x) => all.includes(x)); }) : ids; }
/** Dishes people type, and the meal here that looks like it. Nothing looks like a peach or a pear, and no picture is better than a wrong one. */
const DISHES = { pancake: 'banana_pancakes', omelet: 'omelette', omelette: 'omelette', 'french toast': 'french_toast', muesli: 'raspberry_muesli', burger: 'beef_burger', hamburger: 'beef_burger', cheeseburger: 'double_burger', 'chicken burger': 'beef_burger', pizza: 'pizza', carbonara: 'carbonara', lasagna: 'lasagna', lasagne: 'lasagna', bolognese: 'bolognese', 'spaghetti bolognese': 'bolognese', 'pad thai': 'pad_thai', ramen: 'chicken_ramen', pho: 'beef_pho', 'fried rice': 'chicken_fried_rice', paella: 'shrimp_paella', curry: 'chicken_potato_curry', 'butter chicken': 'red_curry_chicken', chili: 'beef_chilli', stew: 'beef_stew', soup: 'black_bean_soup', burrito: 'chicken_burrito', taco: 'fish_tacos', wrap: 'chicken_wrap', sandwich: 'turkey_sandwich', kebab: 'beef_kebab', souvlaki: 'chicken_skewers', shawarma: 'chicken_shawarma', falafel: 'falafel_pita', meatball: 'meatball_couscous', schnitzel: 'pork_cutlet', stroganoff: 'stroganoff', 'chicken salad': 'chicken_spinach_salad', hummus: 'hummus', tzatziki: 'tzatziki', smoothie: 'strawberry_smoothie', 'protein shake': 'protein_shake', fruit: 'fruit_almonds', peach: null, pear: null, nutella: null, 'protein bar': null, 'rice cake': null };
/** Every way to say an ingredient: its own name, without a final s, and the words people type. */
const SAID = Object.entries({ ...Object.fromEntries(Object.entries(INGREDIENTS).map(([id, x]) => [x.name.toLowerCase().replace(/(?<=[a-z]{3})s$/, ''), id])), ...WORDS, ...Object.fromEntries(Object.entries(DISHES).map(([w, id]) => [w, id && { meal: id }])) });
/** Pictures for a logged food: the meal's own, or the ingredient its name mentions first. */
export function picture(f) {
  if (f.meal && MEALS[f.meal]) return mealPics(f.meal);
  const s = f.name.toLowerCase(); let best = null;
  for (const [w, id] of SAID) { const at = s.search(new RegExp(`\\b${w}`)); if (at >= 0 && (!best || at < best[0] || (at === best[0] && w.length > best[2]))) best = [at, id, w.length]; }
  return !best?.[1] ? [] : best[1].meal ? mealPics(best[1].meal) : [ingPic(best[1])];
}
export const ingPic = (id) => `/ing/${id}.webp`;
/** The name of anything in the kitchen. */
export const foodName = (id) => INGREDIENTS[id]?.name || SPICES[id];
export const mealPics = (id) => (NO_PHOTO[id] ? NO_PHOTO[id].map(ingPic) : [`/meals/${id}.webp`]);
