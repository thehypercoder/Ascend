// Values are averages of common foods, checked against the USDA food tables.
// A rough estimate from words: "meat and pork", "2 eggs and toast", "200 g rice". Works without a connection.
// Each line: names (the first one is shown) | per 100 g as eaten: kcal protein carbs fat | usual portion in g | one piece in g, if you count them
const LIST = `
Chicken, chicken meat, roast chicken, grilled chicken, rotisserie chicken|215 28 0 10.5|170
Chicken breast, chicken fillet, chicken filet|165 31 0 3.6|170|170
Chicken thigh|177 24 0 8.3|170|85
Chicken wings, wing, buffalo wings|290 27 0 19.5|200|35
Chicken drumstick, drumstick, chicken leg|216 27 0 11|165|75
Chicken nuggets, nugget, mcnuggets|296 15 15 20|130|16
Fried chicken, kfc, crispy chicken, chicken strips, chicken tenders|260 25 8 14|200
Turkey, turkey breast|170 29 0 5.5|170
Duck|337 19 0 28|150
Meat, red meat, beef, roast beef, brisket|250 26 0 16|170
Minced beef, mince, ground beef, beef mince, minced meat, ground meat|230 26 0 14|170
Steak, beef steak, sirloin, ribeye, rib eye|220 28 0 11.5|200|220
Meatballs, meat ball|250 17 8 16.5|180|30
Pork, pork meat, roast pork, pork loin, pork belly, carnitas|240 27 0 14|170
Pork chop, chop|231 26 0 13.5|160|160
Ribs, rib, spare ribs, pork ribs|360 25 0 28.5|220
Pulled pork|230 21 10 11|170
Bacon|540 37 1.4 42|30|10
Ham, prosciutto|155 18 2.5 7.5|75|25
Sausage, bratwurst, chorizo, cevapi|325 18 2 27|150|75
Hot dog, hotdog|270 10.5 22 15.5|110|110
Lamb, mutton, goat|270 25 0 18.5|170
Salami, pepperoni|400 22 1.5 34|40|8
Liver|175 27 5 4.8|150
Schnitzel, breaded chicken, breaded pork, milanese|260 20 12 14.5|170|170
Kebab, doner, donner, gyro, gyros, shawarma, chicken kebab, doner kebab|215 12 20 10|330|330
Souvlaki, skewer, shish kebab, chicken skewer|190 25 2 9|160|80
Fish, white fish, cod, tilapia, sea bass, sea bream, hake, trout|115 23 0 2|180
Salmon|206 22 0 12.5|160
Tuna, tuna can, canned tuna|120 27 0 1|120
Prawns, shrimp, seafood|99 23 0.5 0.5|140
Sardines, mackerel|208 25 0 11.5|100
Fish fingers, fish stick|240 12 21 12|140|28
Calamari, squid|175 18 8 7.5|150
Sushi, sushi roll, maki|145 5.5 28 1|240|30
Fish and chips|220 9 22 11|450
Eggs, boiled egg, fried egg|155 12.6 1 11|150|50
Scrambled eggs, scrambled egg|165 11 1.5 12.5|160|55
Omelette, omelet|155 11 1 12|180|180
Egg whites|52 11 0.7 0.2|130|33
Cottage cheese|98 11 3.4 4.3|180
Greek yogurt, greek yoghurt|80 9 4 3|220
Yogurt, yoghurt, kefir|62 3.5 5 3.2|200
Skyr, quark|63 11 4 0.2|200
Milk, glass milk|50 3.4 4.8 1.9|250
Cheese, cheddar, gouda, halloumi|390 25 1.5 32|35|25
Mozzarella|280 22 2.5 20.5|80
Feta|265 14 4 21.5|50
Parmesan|410 36 4 28|15
Cream cheese, philadelphia|340 6 5.5 33.5|30
Butter|720 0.9 0.1 81|10
Ice cream, gelato|205 3.5 24 11|130|65
Protein shake, whey, protein powder, protein, shake|390 78 8 6|30|30
Protein bar|360 33 35 11|60|60
Rice, white rice, brown rice, basmati|130 2.7 28 0.3|220
Fried rice, egg fried rice|170 5 25 5.5|320
Risotto, paella, pilaf|150 5 21 5|330
Pasta, spaghetti, penne, macaroni, gnocchi|158 5.8 31 0.9|240
Spaghetti bolognese, bolognese, pasta bolognese, bolognaise, pasta with meat|150 8 17 5.5|420
Carbonara, pasta carbonara, alfredo|200 8.5 21 9|400
Lasagna, lasagne, moussaka, pastitsio|145 8.5 12.5 7|380
Mac and cheese, macaroni and cheese|180 7 20 8|350
Noodles|138 4.5 25 2.1|240
Ramen, pho, noodle soup|90 5 10 3.3|600
Pad thai, stir fry, chow mein, stir fried noodles|165 9 18 6.3|400
Couscous, bulgur|112 3.8 23 0.3|200
Quinoa|120 4.4 21 1.9|200
Potatoes, boiled potato, baked potato, jacket potato|87 2 20 0.1|260|170
Mashed potatoes, mash, mashed potato|110 2 16 4.3|250
Fries, french fries, chips and dip, wedges|310 3.5 41 15|150
Roast potatoes, roasted potato|150 2.7 24 5|230
Sweet potato|90 2 21 0.2|220|150
Bread, toast, sourdough, baguette, bread roll, bun|260 9 49 3.2|70|35
Bagel|265 10.5 52 1.6|100|100
Tortilla, flatbread, naan|305 8.5 51 7.5|65|65
Pita|270 9 55 1.2|65|65
Croissant|406 8 46 21|60|60
Oats, oatmeal, porridge, overnight oats|380 13.5 62 7|70
Cereal, cornflakes, corn flakes|380 8 82 2.5|60
Granola, muesli|440 10 62 16|65
Pancakes|227 6.4 28 9.7|160|40
Waffles|290 8 33 14|110|75
Crepes, crepe|225 7.5 27 9.5|140|70
Pizza, margherita, pepperoni pizza|266 11 33 10|320|107
Burger, hamburger, cheeseburger, beef burger, big mac, whopper|258 14 21 13|230|230
Chicken burger, chicken sandwich|240 14 25 9.3|210|210
Sandwich, sub, panini, toastie, club sandwich, blt|240 12 27 9.5|190|190
Wrap, chicken wrap|210 12 22 8|250|250
Burrito|190 8.5 23 7|330|330
Burrito bowl, rice bowl, poke bowl, poke, chicken bowl|150 9 18 4.7|450
Tacos|215 10.5 18 11|270|90
Quesadilla|290 13 24 16|180|180
Nachos|300 7 33 15.5|200
Pie, meat pie, burek, pasty, sausage roll|300 9 25 18|180|180
Curry, chicken curry, tikka masala, butter chicken, korma|135 12 6 7|350
Chili, chilli, chili con carne, chilli con carne|120 9 10 5|400
Stew, goulash, casserole|105 9 7 4.5|400
Soup|45 2.5 6 1.3|400
Salad, side salad, lettuce, green salad|25 1.3 3.5 0.7|120
Caesar salad|165 9 6 11.5|300
Chicken salad|130 13 4 7|320
Greek salad|100 3 4.5 8|300
Dumplings, gyoza, ravioli, tortellini|200 8 26 7|200|25
Spring rolls|230 6 26 11|120|60
Falafel|330 13 31 17|120|20
Hummus|225 7.5 14 15|60
Beans, black beans, kidney beans|125 8.5 22 0.5|180
Baked beans|90 5 15 0.5|200
Lentils|116 9 20 0.4|200
Chickpeas|164 9 27 2.6|160
Tofu, tempeh|155 16 3.5 9|150
Vegetables, veg, veggies, mixed vegetables, greens|50 2.5 9 0.5|150
Broccoli, cauliflower, asparagus|33 2.4 6 0.4|150
Spinach, cabbage, kale, zucchini, courgette|24 2.2 3.8 0.3|120
Carrots|41 0.9 10 0.2|100|60
Tomatoes|18 0.9 3.9 0.2|120|120
Cucumber|15 0.7 3.6 0.1|120
Peppers, red pepper, bell pepper|31 1 6 0.3|120|150
Onions|40 1.1 9 0.1|50|110
Mushrooms|28 3 4 0.4|100
Corn, sweetcorn|96 3.4 21 1.5|130
Peas, green beans, edamame|80 5.5 14 0.5|120
Avocado, guacamole, guac|160 2 8.5 14.7|75|150
Olives|130 1 5 12.5|40
Fruit, fruits, fruit salad|55 0.7 14 0.3|200
Banana|89 1.1 23 0.3|120|120
Apple|52 0.3 14 0.2|180|180
Orange, mandarin, clementine|47 0.9 12 0.1|140|140
Berries, blueberries, raspberries|52 0.9 12.5 0.4|120
Strawberries|32 0.7 7.7 0.3|150|15
Grapes, cherries|66 0.8 17 0.2|150
Mango|60 0.8 15 0.4|200|200
Pineapple|50 0.5 13 0.1|165
Watermelon, melon|32 0.7 8 0.2|300
Peach, nectarine, plum, apricot|42 0.9 10.5 0.3|130|130
Pear|57 0.4 15 0.1|175|175
Kiwi|61 1.1 15 0.5|140|70
Dates|280 2 75 0.3|48|24
Raisins, dried fruit|299 3 79 0.5|40
Nuts, mixed nuts, trail mix, pistachios|600 20 22 52|30
Almonds|579 21 22 50|30
Peanuts|567 26 16 49|30
Cashews|553 18 30 44|30
Walnuts|654 15 14 65|30
Peanut butter|598 22 22 51|32
Honey, maple syrup|300 0.3 80 0|20
Jam|260 0.4 65 0|20
Sugar|400 0 100 0|8
Nutella, chocolate spread|539 6 57.5 31|30
Olive oil, oil|884 0 0 100|14
Mayonnaise, mayo, aioli|680 1 1.5 75|20
Ketchup, bbq sauce, barbecue sauce|110 1 26 0.2|25
Sauce, gravy, tomato sauce|70 1.5 8 3.5|60
Chocolate, chocolate bar, snickers, candy bar|520 7 57 29|45|45
Dark chocolate|590 8 46 42|30
Cookies, biscuit, oreo|480 5.5 64 23|50|25
Cake, cheesecake, baklava, dessert|360 5 48 17|110|110
Brownie|430 5 55 22|60|60
Donut, doughnut|420 5.5 48 23|60|60
Muffin, cupcake|380 5.5 50 18|110|110
Crisps, chips, potato chips, doritos, pringles|536 6.5 53 33|50
Popcorn|480 8 58 25|40
Rice cakes|387 8 81 3|27|9
Candy, sweets, gummies, haribo|345 5 80 0.2|50
Crackers, pretzels|440 9 67 14|40
Coffee, black coffee, espresso, americano|2 0.1 0 0|250|250
Latte, cappuccino, flat white, iced coffee|45 3 4.5 1.8|330|330
Tea, green tea|1 0 0.3 0|250|250
Juice, orange juice, apple juice|45 0.6 10.5 0.1|250|250
Cola, coke, soda, sprite, fanta, pepsi, lemonade|42 0 10.6 0|330|330
Diet cola, diet coke, coke zero, zero sugar, sugar free soda, pepsi max|0 0 0 0|330|330
Energy drink, red bull, monster|45 0 11 0|250|250
Smoothie|65 1.5 14 0.5|350|350
Milkshake|120 3.5 18 4|350|350
Hot chocolate|80 3.3 11 2.6|250|250
Beer, lager|43 0.5 3.6 0|400|400
Wine|83 0.1 2.6 0|150|150
Water, sparkling water|0 0 0 0|300|300`;
const one = (w) => (/(ss|us|is|as)$/.test(w) || w.length < 4 ? w : w.replace(/ies$/, 'y').replace(/(sh|ch|x|to)es$/, '$1').replace(/s$/, ''));
const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/½/g, ' 0.5 ').replace(/(\d),(\d)/g, '$1.$2').replace(/1\/2/g, ' 0.5 ').replace(/['’]/g, '');
export const FOODS = LIST.trim().split('\n').map((line) => { const [names, n, portion, piece] = line.split('|'), all = names.split(', '), [kcal, protein, carbs, fat] = n.split(' ').map(Number); return { name: all[0], names: all, kcal, protein, carbs, fat, portion: +portion, piece: +piece || null }; });
const BY = new Map(FOODS.flatMap((f) => f.names.map((n) => [plain(n).split(' ').map(one).join(' '), f]))), LONG = Math.max(...[...BY.keys()].map((k) => k.split(' ').length));
const WORDS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, couple: 2, few: 3, half: 0.5, double: 2 };
const GRAMS = { g: 1, gr: 1, gram: 1, kg: 1000, kilo: 1000, ml: 1, cl: 10, l: 1000, litre: 1000, liter: 1000, oz: 28, ounce: 28, lb: 454, pound: 454 }, SPOON = { tbsp: 15, tablespoon: 15, spoon: 15, tsp: 5, teaspoon: 5, handful: 30, cup: 200, glass: 250, mug: 250, bottle: 500 };
const COUNT = ['piece', 'slice', 'scoop', 'can', 'fillet', 'filet', 'pc', 'x'], DISH = ['bowl', 'plate', 'portion', 'serving'];
const SIZE = { small: 0.7, little: 0.6, bit: 0.6, light: 0.7, medium: 1, normal: 1, big: 1.35, large: 1.35, lot: 1.5, huge: 1.7, massive: 1.7 };
const SPLIT = new Set(['and', 'with', 'plus', 'then', '|']), MEATY = new Set(['Meat', 'Chicken', 'Protein shake', 'Fish', 'Sauce']);
/** One typing mistake in a longer word is fine, two in a very long one. */
function near(a, b) {
  const max = a.length > 7 ? 2 : a.length > 4 ? 1 : 0; if (!max || Math.abs(a.length - b.length) > max || a[0] !== b[0]) return 9;
  let two = [], row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const now = [i]; for (let j = 1; j <= b.length; j++) { now[j] = Math.min(row[j] + 1, now[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) now[j] = Math.min(now[j], two[j - 2] + 1); } two = row; row = now; }
  return row[b.length] <= max ? row[b.length] : 9;
}
const KNOWN = new Set([...Object.keys(WORDS), ...Object.keys(GRAMS), ...Object.keys(SPOON), ...COUNT, ...DISH, ...Object.keys(SIZE), ...SPLIT]);
const SKIP = new Set('i had ate eat have some of the my for at in on to it was just like about around maybe more less very really also today breakfast lunch dinner snack home made homemade grilled fried boiled baked roasted cooked steamed fresh hot cold plain meal food lots kind whole extra no without good'.split(' '));
const VOCAB = [...new Set([...BY.keys()].flatMap((k) => k.split(' ')))].filter((w) => w.length > 2), HAVE = new Set(VOCAB), letters = (w) => [...w].sort().join('');
const spell = (w) => { if (HAVE.has(w) || KNOWN.has(w) || SKIP.has(w) || w.length < 4 || /[\d|]/.test(w)) return w; let best = w, d = 9; for (const v of VOCAB) { const n = w.length === 4 && v.length === 4 && letters(w) === letters(v) ? 1 : near(w, v); if (n < d) { d = n; best = v; } } return best; };

/** How much bigger or smaller your portions are than usual, from your calorie target. */
export const appetite = (kcal) => Math.max(0.8, Math.min(1.45, (kcal || 2200) / 2200));
const round = (g) => (g < 20 ? Math.max(1, Math.round(g)) : g < 60 ? Math.round(g / 5) * 5 : Math.round(g / 10) * 10);
/** The nutrition of an amount of a food. */
export const weigh = (f, g) => ({ kcal: Math.round(f.kcal * g / 100), protein: Math.round(f.protein * g / 100), carbs: Math.round(f.carbs * g / 100), fat: Math.round(f.fat * g / 100) });

/** Reads what you typed: {items: [{food, g, sure}], unknown: [words]}. `sure` means you gave the amount yourself. */
export function guess(text, eats = 1) {
  const t = plain(text).replace(/(\d)\s*x\b/g, '$1 ').replace(/([\d.])([a-z])/g, '$1 $2').replace(/[,;+&\n]|\.(?!\d)/g, ' | ').replace(/[^a-z0-9.| ]/g, ' ').split(/\s+/).filter(Boolean).map(one).map(spell), parts = [[]];
  for (let i = 0; i < t.length;) {
    let hit = null, n = Math.min(LONG, t.length - i); for (; n && !(hit = BY.get(t.slice(i, i + n).join(' '))); n--);
    if (hit) { parts.at(-1).push({ food: hit }); i += n; } else { if (SPLIT.has(t[i])) parts.push([]); else parts.at(-1).push(t[i]); i++; }
  }
  const items = [], unknown = [];
  for (const p of parts) {
    let list = p.map((x) => (typeof x === 'string' && !KNOWN.has(x) && !SKIP.has(x) && !/^[\d.]+$/.test(x) ? { word: x } : x));
    const named = list.filter((x) => x.food); if (!named.length) { const w = list.filter((x) => x.word).map((x) => x.word); if (w.length) unknown.push(w.join(' ')); continue; }
    if (named.length > 1) list = list.filter((x) => !(x.food && MEATY.has(x.food.name) && x.food.name === 'Meat'));      // "pork meat" is one thing
    const foods = list.filter((x) => x.food).length; let q = {}, done = 0;
    const read = (x, next) => { if (typeof x !== 'string') return; if (/^\d*\.?\d+$/.test(x)) q.n = (q.half ? 1 : 1) * +x; else if (Object.hasOwn(WORDS, x)) { if (!(x === 'a' && q.n) && !(WORDS[x] === 1 && q.n)) q.n = WORDS[x]; } else if (Object.hasOwn(GRAMS, x)) q.g = GRAMS[x]; else if (Object.hasOwn(SPOON, x)) q.spoon = SPOON[x]; else if (COUNT.includes(x)) q.count = x; else if (DISH.includes(x)) q.dish = true; if (Object.hasOwn(SIZE, x)) { q.size = SIZE[x]; if (x === 'lot' || x === 'bit' || x === 'little') q.n = undefined; } };
    if (foods === 1) list.forEach((x) => read(x));
    for (const x of list) {
      if (!x.food) { if (foods > 1) read(x); continue; }
      const f = x.food, size = q.size || 1; let g, sure = true;
      if (!q.g && !q.spoon && !q.dish && !q.count && q.n >= 15) q.g = 1;      // "pork 200" is grams
      if (q.g && q.n) g = q.n * q.g; else if (q.spoon) g = (q.n || 1) * q.spoon;
      else if (q.n && !q.dish && (f.piece || q.count)) g = q.n * (q.count === 'can' ? (f.portion >= 250 ? 330 : 120) : f.piece || f.portion / 2) * size;
      else { sure = false; g = f.portion * eats * size * (q.n && q.n !== 1 ? q.n : 1); if (f.piece) g = Math.max(0.5, Math.round(g / f.piece * (f.piece > 100 ? 2 : 1)) / (f.piece > 100 ? 2 : 1)) * f.piece; if (['Protein shake', 'Protein bar', 'Butter', 'Olive oil'].includes(f.name)) g = f.portion * size * (q.n || 1); }
      g = Math.min(3000, Math.max(1, q.g ? g : round(g))); const same = items.find((y) => y.food === f); if (same) { same.g += g; } else items.push({ food: f, g, sure }); q = {}; done++;
    }
  }
  // two meats, or rice and potatoes, share the plate
  for (const kind of [(f) => f.protein > 15 && f.portion >= 120, (f) => f.protein < 15 && f.carbs >= 18 && f.portion >= 200 && f.portion <= 260]) {
    const l = items.filter((x) => kind(x.food)), k = { 2: 0.65, 3: 0.5 }[l.length] || (l.length > 3 ? 0.4 : 1);
    if (k < 1) for (const x of l) if (!x.sure) x.g = x.food.piece && x.food.piece <= 110 ? Math.max(1, Math.round(x.g * k / x.food.piece)) * x.food.piece : round(x.g * k);
  }
  return { items, unknown };
}
/** "3 pieces, 150 g" or "210 g". */
export const said = (f, g) => { const n = f.piece && Math.round(g / f.piece * 2) / 2; return n >= 1 && Math.abs(n * f.piece - g) < 1 && f.piece <= 110 && n > 1 ? `${String(n).replace('.5', '½')} × ${f.piece} g` : `${Math.round(g)} ${f.portion >= 250 && f.piece === f.portion && f.kcal < 130 ? 'ml' : 'g'}`; };
