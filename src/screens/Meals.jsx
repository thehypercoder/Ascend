import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { planTarget } from '../data/food.js';
import { INGREDIENTS, AISLES, MEALS, SLOTS, options, dayPlan, groceries, amount, mealPics, picture, shift } from '../data/meals.js';
import { BackButton, Icon, back } from './ui.jsx';
import { useAct, useApp } from '../context.js';
import { AI } from '../web.js';
import * as db from '../api.js';

const n0 = (n) => Math.round(n).toLocaleString('en-GB');
const dayName = (d) => { const t = db.today(); return d === t ? 'Today' : d === shift(t, 1) ? 'Tomorrow' : new Date(`${d}T12:00`).toLocaleDateString('en-GB', { weekday: 'long' }); };
export const Pic = ({ srcs, alt = '', className = '' }) => <span className={`pic-food ${className}`} data-n={srcs.length} data-cut={srcs[0]?.startsWith('/ing') || undefined}>{srcs.map((s, i) => <img key={s} src={db.asset(s)} alt={i ? '' : alt} loading="lazy" />)}</span>;
const Rough = ({ t }) => (t.rough ? <a className="nudge" href="#/food"><Icon n="target" size={28} /><b>Add your age to size your portions</b></a> : null);
/** Your swaps, and the planned meals you already ate: those stay the plan of that day. */
const picksOf = (state) => { const all = { ...state.meals }; for (const f of state.foods) if (f.slot && MEALS[f.meal]) all[f.date] = { ...all[f.date], [f.slot]: f.meal }; return all; };
/** Today's lunch only counts as leftovers if last night's dinner was really eaten. */
const planOf = (state, date) => dayPlan(date, planTarget(state), picksOf(state), state.avoid, state.usual).map((x) => ({ ...x, leftover: x.leftover && (date > db.today() || state.foods.some((f) => f.date === shift(date, -1) && f.slot === 'dinner' && f.meal === x.meal?.id)) }));

/** What you logged for a meal instead of the planned one, or null. */
const instead = (state, date, slot, meal) => { const f = state.foods.filter((x) => x.date === date && x.slot === slot); return f.length && !f.some((x) => x.meal === meal?.id) ? { name: f.map((x) => x.name).join(', '), kcal: f.reduce((n, x) => n + x.kcal, 0), protein: Math.round(f.reduce((n, x) => n + x.protein, 0)), pics: f.map(picture).find((x) => x.length) || [] } : null; };
/** Four meal cards for a day. */
export function DayCards({ state, date, strip }) {
  const eaten = new Set(state.foods.filter((f) => f.date === date && f.slot).map((f) => f.slot));
  return <ul className={`mealcards${strip ? ' strip' : ''}`}>{planOf(state, date).map(({ slot, label, meal: plan, leftover }) => { const other = instead(state, date, slot, plan), meal = plan && other ? { ...plan, ...other } : plan; return <li key={slot}>{meal ? <a href={`#/food/meal/${date}/${slot}`}>{other && !other.pics.length ? <span className="pic-food own"><Icon n={AI ? 'camera' : 'pen'} size={34} /></span> : <Pic srcs={other ? other.pics : mealPics(meal.id)} />}{eaten.has(slot) && <i className="ate"><Icon n="check" size={18} /></i>}<small>{label}{other ? ', yours' : leftover && ', leftovers'}</small><b>{meal.name}</b><span>{n0(meal.kcal)} kcal · {meal.protein} g</span></a> : <p className="sub">{label}: nothing fits your food choices.</p>}</li>; })}</ul>;
}

/** Breakfast, lunch, snack and dinner: swipe between the choices, then one tap to check it off. */
export function MealPicker({ date }) {
  const { state } = useApp();
  return <div className="picker">{planOf(state, date).map((row) => <Slot key={`${date}${row.slot}`} date={date} {...row} />)}</div>;
}
function Slot({ date, slot, label, meal, choices, leftover }) {
  const { state } = useApp(), act = useAct(), ate = state.foods.filter((f) => f.date === date && f.slot === slot), had = ate.length > 0, skip = !had && state.marks?.[date]?.[slot] === 'no';
  const row = (pics, title, text, undo) => <section className="slot checked" data-skip={skip || undefined}>{pics.length > 0 ? <Pic srcs={pics} className="tiny" /> : <span className="pic-food own tiny"><Icon n="pen" size={22} /></span>}{!skip && <i className="ok"><Icon n="check" size={15} /></i>}<div><small>{label}</small><b>{title}</b><small>{text}</small></div><button className="link" onClick={() => act(undo)} aria-label={`Undo ${label.toLowerCase()}`}>Undo</button></section>;
  if (had) return row(ate.map(picture).find((x) => x.length) || [], ate.map((f) => f.name).join(', '), `${n0(ate.reduce((n, f) => n + f.kcal, 0))} kcal · ${n0(ate.reduce((n, f) => n + f.protein, 0))} g protein`, () => db.uneat(date, slot));
  if (skip) return row(meal ? mealPics(meal.id) : [], 'Not eaten', '', () => db.mark(date, slot, null));
  if (!meal) return <section className="slot"><h3>{label}</h3><p className="sub">Nothing fits your food choices.</p></section>;
  return <Swipe {...{ date, slot, label, meal, choices, leftover }} />;
}
/** The card in the middle is your pick. It is saved once the cards stop moving. */
function Swipe({ date, slot, label, meal, choices, leftover }) {
  const act = useAct(), list = useRef(null), timer = useRef(null), at0 = Math.max(0, choices.findIndex((c) => c.id === meal.id)), [at, setAt] = useState(at0), [busy, setBusy] = useState(false), now = choices[at] || meal;
  const middle = (i) => { const el = list.current, li = el.children[i]; return li.offsetLeft - (el.clientWidth - li.offsetWidth) / 2; };
  const latest = useRef(null); latest.current = { now, meal };
  const save = () => { clearTimeout(timer.current); timer.current = null; const { now: n, meal: m } = latest.current; return n.id === m.id ? null : act(() => db.setMeal(date, slot, n.id)); };
  useLayoutEffect(() => { list.current.scrollLeft = middle(at0); }, []);
  useEffect(() => { const el = list.current, f = () => { el.scrollLeft = middle(at); }; addEventListener('resize', f); return () => removeEventListener('resize', f); }, [at]);
  useEffect(() => () => { if (timer.current) save(); }, []);
  const moved = () => {
    const el = list.current; let best = 0; for (let i = 1; i < choices.length; i++) if (Math.abs(middle(i) - el.scrollLeft) < Math.abs(middle(best) - el.scrollLeft)) best = i;
    if (best !== at) setAt(best);
    clearTimeout(timer.current); timer.current = setTimeout(save, 350);
  };
  const show = (i) => list.current.scrollTo({ left: middle(i), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  const eat = async () => { setBusy(true); await save(); await act(() => db.addFood(date, [{ name: now.name, amount: label, kcal: now.kcal, protein: now.protein, carbs: now.carbs, fat: now.fat, meal: now.id, slot }])); setBusy(false); };
  const skip = async () => { setBusy(true); await act(() => db.mark(date, slot, 'no')); setBusy(false); };
  return (
    <section className="slot">
      <header><h3>{label}{leftover && now.id === meal.id && <small> last night's dinner</small>}</h3>{date <= db.today() && <a className="link" href={`#/food/meal/${date}/${slot}/other`}>Something else</a>}</header>
      <div className="deck"><ul ref={list} onScroll={moved} aria-label={`${label} choices`}>{choices.map((c, i) => <li key={c.id}><button aria-pressed={i === at} onClick={async () => { if (i !== at) return show(i); await save(); location.hash = `#/food/meal/${date}/${slot}`; }} aria-label={`${c.name}, ${n0(c.kcal)} kcal, ${c.protein} g protein. ${i === at ? 'Open the recipe' : 'Choose'}`}><Pic srcs={mealPics(c.id)} /><span><b>{c.name}</b><small>{n0(c.kcal)} kcal · {c.protein} g protein · {c.mins} min</small></span>{i === at && <em>Recipe</em>}</button></li>)}</ul></div>
      {choices.length > 1 && <p className="dots" aria-hidden="true">{choices.map((c, i) => <i key={c.id} data-on={i === at || undefined} />)}</p>}
      {date <= db.today() && <div className="ticks"><button className="go" disabled={busy} onClick={eat}><Icon n="check" size={22} /> I ate it</button><button className="go" data-quiet disabled={busy} onClick={skip}>Not eaten</button></div>}
    </section>
  );
}
/** Your favourites for a meal: tap on, tap off. */
function Usual({ state, act }) {
  const [slot, setSlot] = useState('breakfast'), mine = state.usual?.[slot] || [];
  return (
    <div className="avoidlist usual"><p className="sub">Tap the meals you like most. They come first when you swipe, and your week is planned with them. Pick none and all meals take turns.</p>
      <div className="seg" role="group" aria-label="Meal">{SLOTS.map(([k, n]) => <button key={k} aria-pressed={k === slot} onClick={() => setSlot(k)}>{n}</button>)}</div>
      <ul>{options(slot, state.avoid).map((id) => <li key={id}><button className="pickmeal" aria-pressed={mine.includes(id)} onClick={() => act(() => db.setUsual(slot, mine.includes(id) ? mine.filter((x) => x !== id) : [...mine, id]))}><Pic srcs={mealPics(id)} /><b>{MEALS[id].name}</b></button></li>)}</ul>
    </div>
  );
}

export function MealPlan({ state, act }) {
  const t = planTarget(state), days = Array.from({ length: 7 }, (_, i) => shift(db.today(), i)), [open, setOpen] = useState(null);
  const flip = (id) => act(() => db.setAvoid(state.avoid.includes(id) ? state.avoid.filter((x) => x !== id) : [...state.avoid, id]));
  return (
    <>
      <Rough t={t} />
      <div className="acts"><button className="chip" aria-expanded={open === 'usual'} onClick={() => setOpen(open === 'usual' ? null : 'usual')}>My favourites</button><button className="chip" aria-expanded={open === 'avoid'} onClick={() => setOpen(open === 'avoid' ? null : 'avoid')}>Foods I don't eat{state.avoid.length ? ` (${state.avoid.length})` : ''}</button></div>
      {open === 'usual' && <Usual state={state} act={act} />}
      {open === 'avoid' && <div className="avoidlist"><p className="sub">Tap what you don't eat. With a serious allergy, still check every label.</p><div>{Object.entries(INGREDIENTS).map(([id, x]) => <button key={id} aria-pressed={state.avoid.includes(id)} onClick={() => flip(id)}><img src={db.asset(`/ing/${id}.png`)} alt="" loading="lazy" />{x.name}</button>)}</div></div>}
      {days.map((d) => { const sum = planOf(state, d).reduce((a, { meal }) => [a[0] + (meal?.kcal || 0), a[1] + (meal?.protein || 0)], [0, 0]); return <section className="mealday" key={d}><h2>{dayName(d)} <small>{n0(sum[0])} kcal · {sum[1]} g protein</small></h2><DayCards state={state} date={d} /></section>; })}
      <p className="credit">Food pictures: <a href="https://www.themealdb.com">TheMealDB</a>. The brands shown are only examples.</p>
    </>
  );
}

export function Meal({ state, act, date, slot, start, log }) {
  const [swap, setSwap] = useState(false), [other, setOther] = useState(false), row = /^\d{4}-\d\d-\d\d$/.test(date) && planOf(state, date).find((x) => x.slot === slot), meal = row?.meal;
  if (row && start === 'other') return <main className="page food other"><h1>What did you eat for {row.label.toLowerCase()}?</h1>{log(back('#/food'))}<button className="link" onClick={back('#/food')}>Cancel</button></main>;
  if (!meal) return <main className="page"><h1>Meal not found</h1><p><a href="#/food/meals">See your meals</a></p></main>;
  const done = state.foods.some((f) => f.date === date && f.slot === slot), future = date > db.today(), mine = instead(state, date, slot, meal);
  const eat = () => act(() => db.addFood(date, [{ name: meal.name, amount: row.label, kcal: meal.kcal, protein: meal.protein, carbs: meal.carbs, fat: meal.fat, meal: meal.id, slot }]));
  return (
    <main className="meal">
      <div className="meal-pic"><Pic srcs={mealPics(meal.id)} alt={meal.name} /><BackButton to="#/food/meals" /></div>
      <section className="info">
        <h1>{meal.name}</h1>
        <p className="stats"><span className="stat"><Icon n="flame" /><b>{n0(meal.kcal)}</b><small>kcal</small></span><span className="stat"><Icon n="clock" /><b>{meal.mins}</b><small>min</small></span></p>
        <dl className="split3">{[['Protein', meal.protein, 4], ['Carbs', meal.carbs, 4], ['Fat', meal.fat, 9]].map(([n, g, k]) => <div key={n} data-k={n} style={{ flexGrow: Math.max(12, (g * k * 100) / meal.kcal) }}><dt>{n}</dt><dd>{g} g</dd></div>)}</dl>
        <div className="acts"><button className="go" disabled={done || future} onClick={eat}>{done ? 'Eaten' : future ? `Planned for ${dayName(date).toLowerCase() === 'tomorrow' ? 'tomorrow' : dayName(date)}` : 'I ate this'}</button>{!done && !future && <button className="chip" aria-expanded={other} onClick={() => { setOther(!other); setSwap(false); }}><Icon n={AI ? 'camera' : 'pen'} size={20} /> I ate something else</button>}{done ? <button className="chip" onClick={() => act(() => db.uneat(date, slot))}>Undo</button> : <button className="chip" aria-expanded={swap} onClick={() => { setSwap(!swap); setOther(false); }}>Swap meal</button>}</div>
        {mine && <p className="check">You ate {mine.name}: {n0(mine.kcal)} kcal, {mine.protein} g protein</p>}
        {other && !done && log(() => setOther(false))}
        {swap && !done && <ul className="swaps strip">{options(slot, state.avoid).filter((id) => id !== meal.id).map((id) => <li key={id}><button onClick={() => { setSwap(false); act(() => db.setMeal(date, slot, id)); }}><Pic srcs={mealPics(id)} /><b>{MEALS[id].name}</b></button></li>)}</ul>}
        <h2>Ingredients</h2>
        <ul className="ings">{Object.entries(meal.grams).map(([id, g]) => <li key={id}><img src={db.asset(`/ing/${id}.png`)} alt="" loading="lazy" /><span><b>{INGREDIENTS[id].name}</b><small>{amount(id, g)}</small></span></li>)}</ul>
        <p className="note">One portion, weighed raw. {slot === 'dinner' ? 'Double it for tomorrow\'s lunch.' : ''}</p>
        <h2>Cook</h2>
        <ol className="cues">{meal.steps.map((s) => <li key={s}>{s}</li>)}</ol>
      </section>
    </main>
  );
}

export function Groceries({ state, act }) {
  const [days, setDays] = useState(7), t = planTarget(state), list = groceries(db.today(), days, t, picksOf(state), state.avoid, state.usual);
  const all = Object.values(list).flat(), got = all.filter((x) => state.bought[x.id]).length;
  return (
    <>
      <div className="groc-top"><div className="seg" role="group" aria-label="How many days">{[3, 7].map((d) => <button key={d} aria-pressed={d === days} onClick={() => setDays(d)}>{d} days</button>)}</div><span className="stat"><Icon n="cart" /><b>{got}/{all.length}</b></span>{got > 0 && <button className="link" onClick={() => act(db.clearBought)}>Start over</button>}</div>
      <i className="meter big-meter"><i style={{ width: `${all.length ? (got / all.length) * 100 : 0}%` }} /></i>
      {Object.entries(list).map(([aisle, items]) => <section key={aisle} className="aisle"><h2>{AISLES[aisle]}</h2>{aisle === 'meat' && days > 3 && <p className="sub">Freeze what you cook after day 2.</p>}
        <ul className="shop">{items.map(({ id, g }) => <li key={id}><button aria-pressed={!!state.bought[id]} onClick={() => act(() => db.setBought(id, !state.bought[id]))}><span className="shop-pic"><img src={db.asset(`/ing/${id}.png`)} alt="" loading="lazy" /><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5 10 17.5 19.5 7" /></svg></span><b>{INGREDIENTS[id].name}</b><span>{amount(id, g)}</span>{INGREDIENTS[id].buy && <small>{INGREDIENTS[id].buy}</small>}</button></li>)}</ul></section>)}
      <p className="note">Not listed: salt, pepper, vinegar, paprika, cumin, chilli.</p>
      <p className="credit">Food pictures: <a href="https://www.themealdb.com">TheMealDB</a>. The brands shown are only examples, any brand works.</p>
    </>
  );
}
