// Meals, their ingredients, and the maths that fits them to your daily target.
// Nutrition is per 100 g as you buy it (raw or dry): [kcal, protein, carbs, fat]. `piece` = grams per piece.
const i = (name, aisle, n, extra = {}) => ({ name, aisle, n, ...extra });
export const AISLES = { meat: 'Meat and fish', dairy: 'Dairy and eggs', fresh: 'Fruit and vegetables', dry: 'Bread, rice and pasta', cupboard: 'Cupboard' };
export const INGREDIENTS = {
  chicken_breast: i('Chicken breast', 'meat', [114, 22.5, 0, 2.6]), beef_mince: i('Lean beef mince', 'meat', [133, 21, 0, 5.5], { buy: '5% fat' }), steak: i('Sirloin steak', 'meat', [151, 22, 0, 7]),
  salmon: i('Salmon fillet', 'meat', [197, 20, 0, 13]), prawns: i('Prawns', 'meat', [82, 19, 0, 0.7], { buy: 'raw, peeled' }), tuna: i('Tuna', 'meat', [110, 25, 0, 1], { buy: 'steak or canned in water' }), tofu: i('Firm tofu', 'meat', [148, 15.5, 2.5, 8.5]),
  eggs: i('Eggs', 'dairy', [139, 12.6, 0.7, 9.5], { piece: 55, one: 'egg', many: 'eggs' }), greek_yogurt: i('Greek yogurt', 'dairy', [74, 10, 4, 2], { buy: 'plain, 2% fat' }), milk: i('Milk', 'dairy', [48, 3.5, 4.8, 1.6], { ml: true, buy: 'semi-skimmed' }), cheese: i('Cheddar', 'dairy', [403, 25, 1.3, 33]), parmesan: i('Parmesan', 'dairy', [408, 36, 3, 28]),
  broccoli: i('Broccoli', 'fresh', [31, 2.8, 4, 0.4]), spinach: i('Spinach', 'fresh', [21, 2.9, 1.4, 0.4]), green_beans: i('Green beans', 'fresh', [29, 1.8, 5, 0.2]), pepper: i('Red pepper', 'fresh', [31, 1, 6, 0.3], { piece: 150, one: 'pepper', many: 'peppers' }), onion: i('Onion', 'fresh', [37, 1.1, 8, 0.1], { piece: 120, one: 'onion', many: 'onions' }),
  mushrooms: i('Mushrooms', 'fresh', [23, 3, 2, 0.3]), tomatoes: i('Tomatoes', 'fresh', [17, 0.9, 3, 0.2]), salad: i('Lettuce', 'fresh', [13, 1.3, 1.5, 0.2]), cucumber: i('Cucumber', 'fresh', [13, 0.7, 2.2, 0.1]), carrots: i('Carrots', 'fresh', [35, 0.9, 7, 0.2]), potatoes: i('Potatoes', 'fresh', [77, 2, 17, 0.1]),
  avocado: i('Avocado', 'fresh', [155, 2, 3, 15], { piece: 150, one: 'avocado', many: 'avocados' }), banana: i('Banana', 'fresh', [91, 1.1, 21, 0.3], { piece: 120, one: 'banana', many: 'bananas' }), blueberries: i('Blueberries', 'fresh', [54, 0.7, 12, 0.3]), strawberries: i('Strawberries', 'fresh', [30, 0.7, 6, 0.3]), apple: i('Apple', 'fresh', [51, 0.3, 12, 0.2], { piece: 150, one: 'apple', many: 'apples' }), mango: i('Mango', 'fresh', [63, 0.8, 14, 0.4]), garlic: i('Garlic', 'fresh', [130, 6, 26, 0.5]), lemon: i('Lemon', 'fresh', [30, 1, 6, 0.3], { piece: 80, one: 'lemon', many: 'lemons' }),
  oats: i('Oats', 'dry', [355, 13, 60, 7]), rice: i('Rice', 'dry', [350, 7, 79, 0.7], { state: 'dry' }), bread: i('Wholegrain bread', 'dry', [244, 11, 42, 3.5], { piece: 40, one: 'slice', many: 'slices' }), tortillas: i('Flour tortillas', 'dry', [304, 8, 50, 8], { piece: 60, one: 'tortilla', many: 'tortillas' }), spaghetti: i('Spaghetti', 'dry', [352, 12.5, 72, 1.5], { state: 'dry' }), noodles: i('Egg noodles', 'dry', [346, 12, 70, 2], { state: 'dry' }),
  chopped_tomatoes: i('Chopped tomatoes', 'cupboard', [22, 1.2, 4, 0.1], { buy: 'canned' }), kidney_beans: i('Kidney beans', 'cupboard', [91, 7.5, 14, 0.5], { buy: 'canned, drained' }), almonds: i('Almonds', 'cupboard', [570, 21, 9, 50]), cashews: i('Cashews', 'cupboard', [585, 18, 27, 45]), peanut_butter: i('Peanut butter', 'cupboard', [606, 25, 14, 50]), honey: i('Honey', 'cupboard', [322, 0.3, 80, 0]), olive_oil: i('Olive oil', 'cupboard', [900, 0, 0, 100], { ml: true }), soy_sauce: i('Soy sauce', 'cupboard', [52, 8, 5, 0], { ml: true }),
};
/** Pieces and slots. `p` items grow or shrink to hit protein, `c` items to hit calories, `x` items stay as they are. */
const m = (name, slot, mins, items, steps, extra) => ({ name, slot, mins, items, steps, ...extra });
export const MEALS = {
  oat_pancakes: m('Oat pancakes with berries', 'breakfast', 15, { p: { eggs: 110, greek_yogurt: 180 }, c: { oats: 80 }, x: { strawberries: 80, blueberries: 60, honey: 10, olive_oil: 5 } }, ['Blend the oats, eggs and half the yogurt into a thick batter.', 'Fry small pancakes in the oil, 2 minutes a side.', 'Top with the berries, honey and the rest of the yogurt.']),
  shakshuka: m('Shakshuka with toast', 'breakfast', 20, { p: { eggs: 165, greek_yogurt: 80 }, c: { bread: 120 }, x: { chopped_tomatoes: 250, pepper: 75, onion: 60, garlic: 5, olive_oil: 7 } }, ['Fry the onion and pepper in the oil for 5 minutes, then add the garlic.', 'Add the tomatoes and simmer for 8 minutes. Season with cumin, paprika and salt.', 'Make small wells, crack in the eggs, cover and cook for 5 minutes.', 'Serve with the yogurt and toasted bread.']),
  omelette: m('Cheese omelette, salad and toast', 'breakfast', 10, { p: { eggs: 165 }, c: { bread: 80 }, x: { cheese: 25, salad: 60, tomatoes: 100, olive_oil: 5 } }, ['Beat the eggs with salt and pepper.', 'Cook in the oil over medium heat, pulling the edges in, until almost set.', 'Add the cheese, fold and rest for a minute.', 'Serve with the salad, tomatoes and toast.']),
  banana_pancakes: m('Banana pancakes', 'breakfast', 15, { p: { eggs: 110, greek_yogurt: 180 }, c: { oats: 60 }, x: { banana: 120, honey: 10, olive_oil: 5 } }, ['Mash half the banana with the eggs, oats and a spoon of yogurt.', 'Fry small pancakes in the oil, 2 minutes a side.', 'Top with the rest of the banana, the yogurt and the honey.']),
  yogurt_oats: m('Yogurt bowl with honey, oats and fruit', 'breakfast', 5, { p: { greek_yogurt: 350 }, c: { oats: 60 }, x: { banana: 60, blueberries: 80, almonds: 15, honey: 15 } }, ['Put the yogurt in a bowl and stir in the oats.', 'Slice the banana on top with the berries and almonds.', 'Finish with the honey.'], { collage: ['greek_yogurt', 'honey', 'blueberries'] }),
  egg_toast: m('Eggs and avocado on toast', 'breakfast', 10, { p: { eggs: 165, greek_yogurt: 100 }, c: { bread: 80 }, x: { avocado: 75, tomatoes: 80, olive_oil: 5 } }, ['Toast the bread and mash the avocado on it with salt and pepper.', 'Fry or scramble the eggs in the oil.', 'Put the eggs on the toast, with the tomatoes and yogurt on the side.'], { collage: ['eggs', 'avocado', 'bread'] }),
  overnight_oats: m('Overnight oats with banana', 'breakfast', 5, { p: { greek_yogurt: 250 }, c: { oats: 70 }, x: { milk: 200, banana: 120, almonds: 10, honey: 10 } }, ['The night before, mix the oats, milk and yogurt in a jar.', 'Leave it in the fridge.', 'In the morning, top with the banana, almonds and honey.'], { collage: ['oats', 'banana', 'milk'] }),
  balsamic_chicken: m('Glazed chicken, broccoli and potatoes', 'main', 40, { p: { chicken_breast: 200 }, c: { potatoes: 400 }, x: { broccoli: 200, honey: 15, garlic: 5, olive_oil: 12 } }, ['Heat the oven to 220°C. Cut the potatoes into wedges, toss in half the oil and roast for 20 minutes.', 'Add the broccoli and roast for 12 more minutes.', 'Fry the chicken in the rest of the oil, 5 to 6 minutes a side, until cooked through.', 'Add the honey, garlic and a splash of vinegar, and coat the chicken.']),
  teriyaki_salmon: m('Teriyaki salmon with rice', 'main', 25, { p: { salmon: 170 }, c: { rice: 90 }, x: { broccoli: 200, soy_sauce: 25, honey: 12, garlic: 5 } }, ['Cook the rice.', 'Mix the soy sauce, honey and garlic.', 'Pan-fry the salmon for 4 minutes a side, then add the sauce and let it turn sticky.', 'Steam the broccoli for 4 minutes and serve together.']),
  beef_broccoli: m('Beef and broccoli with rice', 'main', 25, { p: { steak: 190 }, c: { rice: 90 }, x: { broccoli: 220, soy_sauce: 25, garlic: 6, honey: 8, olive_oil: 8 } }, ['Cook the rice. Slice the steak thinly across the grain.', 'Fry the beef in very hot oil for 2 minutes and take it out.', 'Fry the broccoli and garlic with a splash of water for 4 minutes.', 'Return the beef, add the soy sauce and honey, and toss.']),
  bolognese: m('Spaghetti bolognese', 'main', 35, { p: { beef_mince: 180 }, c: { spaghetti: 95 }, x: { chopped_tomatoes: 250, onion: 60, carrots: 60, garlic: 5, parmesan: 12, olive_oil: 6 } }, ['Fry the chopped onion and carrot in the oil for 5 minutes, then add the garlic.', 'Add the mince and brown it well.', 'Add the tomatoes, season and simmer for 20 minutes.', 'Serve over the spaghetti with parmesan.']),
  beef_chilli: m('Beef chilli with rice', 'main', 35, { p: { beef_mince: 160 }, c: { rice: 75 }, x: { kidney_beans: 120, chopped_tomatoes: 250, onion: 60, pepper: 75, garlic: 5, olive_oil: 6 } }, ['Fry the onion and pepper in the oil, then add the garlic, cumin, paprika and chilli powder.', 'Brown the mince.', 'Add the tomatoes and beans and simmer for 20 minutes.', 'Serve with the rice.']),
  chicken_fried_rice: m('Chicken fried rice', 'main', 25, { p: { chicken_breast: 180 }, c: { rice: 95 }, x: { eggs: 55, pepper: 75, carrots: 60, onion: 60, soy_sauce: 25, olive_oil: 12 } }, ['Cook the rice and let it cool. Leftover rice is even better.', 'Fry the diced chicken in half the oil until cooked through.', 'Add the vegetables for 4 minutes, push them aside and scramble the egg.', 'Add the rice, soy sauce and the rest of the oil and fry on high heat.']),
  chicken_wrap: m('Grilled chicken wraps', 'main', 20, { p: { chicken_breast: 190 }, c: { tortillas: 120 }, x: { greek_yogurt: 80, tomatoes: 100, salad: 60, cucumber: 80, garlic: 4, lemon: 40, olive_oil: 10 } }, ['Coat the chicken strips in the oil, lemon, paprika and cumin.', 'Fry or grill for 8 to 10 minutes until cooked through.', 'Mix the yogurt with the garlic and a little salt.', 'Warm the tortillas and fill them.']),
  piri_chicken: m('Piri-piri chicken with wedges', 'main', 40, { p: { chicken_breast: 200 }, c: { potatoes: 400 }, x: { carrots: 80, salad: 80, greek_yogurt: 40, lemon: 40, olive_oil: 14 } }, ['Coat the chicken in half the oil, lemon, paprika, garlic and chilli.', 'Roast the potato wedges in the rest of the oil at 220°C for 35 minutes.', 'Grill the chicken for 6 minutes a side, until cooked through.', 'Serve with grated carrot, lettuce and yogurt.']),
  prawn_noodles: m('Prawn stir-fry noodles', 'main', 15, { p: { prawns: 220 }, c: { noodles: 100 }, x: { spinach: 80, pepper: 75, garlic: 6, soy_sauce: 25, honey: 8, olive_oil: 14 } }, ['Cook the noodles and drain.', 'Fry the prawns in half the oil until pink, about 3 minutes, and take them out.', 'Fry the pepper and garlic, then wilt the spinach.', 'Add everything back with the soy sauce, honey and the rest of the oil.']),
  tuna_nicoise: m('Tuna, egg and potato salad', 'main', 25, { p: { tuna: 150 }, c: { potatoes: 350 }, x: { eggs: 110, green_beans: 120, tomatoes: 120, salad: 60, lemon: 40, olive_oil: 14 } }, ['Boil the potatoes for 15 minutes. Add the beans for the last 4.', 'Boil the eggs for 8 minutes, cool and halve them.', 'Sear the tuna for 1 to 2 minutes a side, or open the can.', 'Put it all on the leaves and dress with the oil and lemon.']),
  steak_noodles: m('Steak noodle salad', 'main', 20, { p: { steak: 180 }, c: { noodles: 95 }, x: { cucumber: 100, carrots: 80, salad: 60, soy_sauce: 20, lemon: 40, honey: 8, cashews: 12 } }, ['Cook the noodles and rinse them cold.', 'Fry the steak for 2 to 3 minutes a side, rest it, then slice.', 'Mix the soy sauce, lemon and honey into a dressing.', 'Toss the noodles and vegetables, then top with the steak and nuts.']),
  tofu_cashew: m('Tofu and cashew stir-fry with rice', 'main', 25, { p: { tofu: 250 }, c: { rice: 70 }, x: { green_beans: 100, broccoli: 120, pepper: 75, cashews: 15, soy_sauce: 30, garlic: 5, olive_oil: 5 } }, ['Cook the rice. Press the tofu dry and cube it.', 'Fry the tofu in the oil until golden.', 'Add the vegetables and garlic with a splash of water for 5 minutes.', 'Add the soy sauce and cashews.']),
  mango_smoothie: m('Mango protein smoothie', 'snack', 5, { p: { greek_yogurt: 200 }, c: { oats: 35 }, x: { mango: 120, milk: 200, honey: 5 } }, ['Put everything in a blender with a few ice cubes.', 'Blend for a minute until smooth.']),
  yogurt_bowl: m('Yogurt, honey, berries and almonds', 'snack', 3, { p: { greek_yogurt: 250 }, c: { oats: 30 }, x: { blueberries: 80, strawberries: 80, almonds: 15, honey: 10 } }, ['Put the yogurt in a bowl and stir in the oats.', 'Top with the berries, almonds and honey.'], { collage: ['greek_yogurt', 'blueberries', 'almonds'] }),
  apple_toast: m('Peanut butter toast, apple and yogurt', 'snack', 5, { p: { greek_yogurt: 200 }, c: { bread: 40 }, x: { peanut_butter: 15, apple: 150 } }, ['Toast the bread and spread the peanut butter on it.', 'Slice the apple and eat it with the yogurt.'], { collage: ['bread', 'peanut_butter', 'apple'] }),
  fruit_almonds: m('Fruit, almonds and yogurt', 'snack', 3, { p: { greek_yogurt: 200 }, c: { banana: 120 }, x: { apple: 150, almonds: 20 } }, ['Slice the apple and banana.', 'Eat them with the yogurt and almonds.'], { collage: ['apple', 'banana', 'almonds'] }),
};
/** The three you choose between each day, until you pick your own. */
export const USUAL = { breakfast: ['yogurt_oats', 'omelette', 'oat_pancakes'], lunch: ['chicken_wrap', 'chicken_fried_rice', 'tuna_nicoise'], snack: ['yogurt_bowl', 'fruit_almonds', 'mango_smoothie'], dinner: ['balsamic_chicken', 'beef_broccoli', 'bolognese'] };
export const SLOTS = [['breakfast', 'Breakfast', 0.25], ['lunch', 'Lunch', 0.3], ['snack', 'Snack', 0.15], ['dinner', 'Dinner', 0.3]];
const kindOf = (slot) => (slot === 'lunch' || slot === 'dinner' ? 'main' : slot);

const nutri = (id, g) => { const [kcal, protein, carbs, fat] = INGREDIENTS[id].n.map((v) => v * g / 100); return { kcal, protein, carbs, fat }; };
const add = (a, b) => ({ kcal: a.kcal + b.kcal, protein: a.protein + b.protein, carbs: a.carbs + b.carbs, fat: a.fat + b.fat });
const zero = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
const total = (o) => Object.entries(o).reduce((t, [id, g]) => add(t, nutri(id, g)), zero);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Amounts you can really measure: whole eggs and slices, else 5 or 10 g steps. */
const measure = (id, g) => { const { piece } = INGREDIENTS[id]; if (piece) { const half = ['egg', 'tortilla', 'slice'].includes(INGREDIENTS[id].one) ? 1 : 0.5; return Math.max(half, Math.round(g / piece / half) * half) * piece; } return g < 50 ? Math.max(5, Math.round(g / 5) * 5) : Math.round(g / 10) * 10; };

/** A meal sized for {kcal, protein, fat}: solve how much of the protein and the carb foods are needed. */
export function portion(id, goal) {
  const { p, c, x: raw } = MEALS[id].items, P = total(p), C = total(c), rich = (k) => INGREDIENTS[k].n[0] > 300;
  const fatOf = (f) => Object.entries(raw).filter(([k]) => rich(k) === f).reduce((s, [k, g]) => s + nutri(k, g).fat, 0);
  const lean = clamp((goal.fat - P.fat - fatOf(false)) / (fatOf(true) || 1), 0.4, 1);        // oil, nuts, cheese and honey shrink to fit the fat target
  const x = Object.fromEntries(Object.entries(raw).map(([k, g]) => [k, rich(k) ? Math.round(g * lean) : g])), X = total(x), K = goal.kcal - X.kcal, R = goal.protein - X.protein;
  const det = P.kcal * C.protein - C.kcal * P.protein;
  const b = clamp((K * C.protein - C.kcal * R) / det, 0.3, 2.2);
  const grams = { ...Object.fromEntries(Object.entries(p).map(([k, g]) => [k, measure(k, g * b)])) };
  const a = clamp((K - total(grams).kcal) / C.kcal, 0.25, 2.6);              // after rounding the protein, carbs make up the calories
  for (const [k, g] of Object.entries(c)) grams[k] = measure(k, g * a);
  for (const [k, g] of Object.entries(x)) grams[k] = (grams[k] || 0) + g;
  const n = total(grams);
  return { id, ...MEALS[id], grams, kcal: Math.round(n.kcal), protein: Math.round(n.protein), carbs: Math.round(n.carbs), fat: Math.round(n.fat) };
}
const uses = (id, avoid) => ['p', 'c', 'x'].some((k) => Object.keys(MEALS[id].items[k]).some((g) => avoid.includes(g)));
export const options = (slot, avoid = []) => Object.keys(MEALS).filter((id) => MEALS[id].slot === kindOf(slot) && !uses(id, avoid));
const dayNo = (d) => Math.round(Date.parse(`${d}T12:00Z`) / 864e5);
export const shift = (d, n) => new Date(Date.parse(`${d}T12:00Z`) + n * 864e5).toISOString().slice(0, 10);
/** Your three for a slot. Foods you don't eat are left out and the next meal that fits takes their place. */
export const usualOf = (slot, usual = {}, avoid = []) => { const all = options(slot, avoid); return [...new Set([...(usual[slot] || USUAL[slot]).filter((id) => all.includes(id)), ...all])].slice(0, 3); };
/** What you choose from on a day. For lunch, last night's dinner is one of them. */
function choices(date, slot, picks, avoid, usual) {
  const id = pick(date, slot, picks, avoid, usual), last = slot === 'lunch' ? pick(shift(date, -1), 'dinner', picks, avoid, usual) : null, list = [...new Set([last, ...usualOf(slot, usual, avoid)].filter(Boolean))].slice(0, 3);
  return !id || list.includes(id) ? list : [...list.slice(0, 2), id];
}
const pick = (date, slot, picks, avoid, usual) => {
  const list = usualOf(slot, usual, avoid), own = picks[date]?.[slot];
  if (own && options(slot, avoid).includes(own)) return own;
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
  return g >= 1000 ? `${(g / 1000).toFixed(1).replace('.0', '')} ${ml ? 'litres' : 'kg'}${state ? ` ${state}` : ''}` : `${g} ${ml ? 'ml' : 'g'}${state ? ` ${state}` : ''}`;
}
/** What to buy for a number of days, by aisle: {aisle: [{id, g}]}. Rounded up to sensible amounts. */
export function groceries(from, days, t, picks, avoid, usual) {
  const sum = {};
  for (let d = 0; d < days; d++) for (const { meal } of dayPlan(shift(from, d), t, picks, avoid, usual)) if (meal) for (const [id, g] of Object.entries(meal.grams)) sum[id] = (sum[id] || 0) + g;
  const up = (id, g) => { const { piece } = INGREDIENTS[id]; return piece ? Math.ceil(g / piece - 1e-9) * piece : Math.ceil(g / (g > 1000 ? 100 : 50) - 1e-9) * (g > 1000 ? 100 : 50); };
  return Object.fromEntries(Object.keys(AISLES).map((a) => [a, Object.keys(sum).filter((id) => INGREDIENTS[id].aisle === a).map((id) => ({ id, g: up(id, sum[id]) }))]).filter(([, l]) => l.length));
}
const WORDS = { chicken: 'chicken_breast', beef: 'beef_mince', mince: 'beef_mince', meat: 'steak', burger: 'beef_mince', steak: 'steak', salmon: 'salmon', prawn: 'prawns', shrimp: 'prawns', tuna: 'tuna', tofu: 'tofu', omelette: 'eggs', yogurt: 'greek_yogurt', yoghurt: 'greek_yogurt', 'peanut butter': 'peanut_butter', milk: 'milk', cheese: 'cheese', cheddar: 'cheese', parmesan: 'parmesan', broccoli: 'broccoli', spinach: 'spinach', 'green bean': 'green_beans', bean: 'kidney_beans', onion: 'onion', mushroom: 'mushrooms', tomato: 'tomatoes', salad: 'salad', lettuce: 'salad', cucumber: 'cucumber', carrot: 'carrots', potato: 'potatoes', fries: 'potatoes', chips: 'potatoes', avocado: 'avocado', banana: 'banana', blueberr: 'blueberries', strawberr: 'strawberries', apple: 'apple', mango: 'mango', oat: 'oats', porridge: 'oats', rice: 'rice', toast: 'bread', bread: 'bread', sandwich: 'bread', tortilla: 'tortillas', wrap: 'tortillas', spaghetti: 'spaghetti', pasta: 'spaghetti', noodle: 'noodles', almond: 'almonds', cashew: 'cashews', honey: 'honey', 'olive oil': 'olive_oil', egg: 'eggs' };
/** Pictures for a logged food: the meal's own, or the ingredient its name mentions first. */
export function picture(f) {
  if (f.meal && MEALS[f.meal]) return mealPics(f.meal);
  const s = f.name.toLowerCase(); let best = null;
  for (const [w, id] of Object.entries(WORDS)) { const at = s.search(new RegExp(`\\b${w}`)); if (at >= 0 && (!best || at < best[0] || (at === best[0] && w.length > best[2]))) best = [at, id, w.length]; }
  return best ? [`/ing/${best[1]}.png`] : [];
}
export const mealPics = (id) => (MEALS[id].collage ? MEALS[id].collage.map((k) => `/ing/${k}.png`) : [`/meals/${id}.jpg`]);
