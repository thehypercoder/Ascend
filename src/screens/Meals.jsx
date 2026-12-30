import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { planTarget } from '../data/food.js';
import { INGREDIENTS, AISLES, SPICES, MEALS, SLOTS, KINDS, options, dayPlan, groceries, amount, portion, ingPic, mealPics, picture, foodName, find, shift } from '../data/meals.js';
import { BackButton, Buzz, Chips, Icon, Sec, Seg, Stat, back, buzz, calm, n0 } from './ui.jsx';
import { useAct, useApp } from '../context.js';
import { AI } from '../web.js';
import * as db from '../api.js';

const dayName = (d) => { const t = db.today(); return d === t ? 'Today' : d === shift(t, 1) ? 'Tomorrow' : new Date(`${d}T12:00`).toLocaleDateString('en-GB', { weekday: 'long' }); };
const LABEL = Object.fromEntries(SLOTS.map(([k, n]) => [k, n]));
export const Pic = ({ srcs, alt = '', className = '' }) => <span className={`pic-food ${className}`} data-n={srcs.length} data-cut={srcs[0]?.startsWith('/ing') || undefined}>{srcs.map((s, i) => <img key={s} src={db.asset(s)} alt={i ? '' : alt} loading="lazy" />)}</span>;
const Rough = ({ t }) => (t.rough ? <a className="nudge" href="#/food"><Icon n="target" size={28} /><b>Add your age to size your portions</b><Icon n="right" size={16} /></a> : null);
/** Your swaps, and the planned meals you already ate: those stay the plan of that day. */
const picksOf = (state) => { const all = { ...state.meals }; for (const f of state.foods) if (f.slot && MEALS[f.meal]) all[f.date] = { ...all[f.date], [f.slot]: f.meal }; return all; };
/** Today's lunch only counts as leftovers if last night's dinner was really eaten. */
const planOf = (state, date) => dayPlan(date, planTarget(state), picksOf(state), state.avoid, state.usual).map((x) => ({ ...x, leftover: x.leftover && (date > db.today() || state.foods.some((f) => f.date === shift(date, -1) && f.slot === 'dinner' && f.meal === x.meal?.id)) }));
/** What you logged for a meal instead of the planned one, or null. */
const instead = (state, date, slot, meal) => { const f = state.foods.filter((x) => x.date === date && x.slot === slot); return f.length && !f.some((x) => x.meal === meal?.id) ? { name: f.map((x) => x.name).join(', '), kcal: f.reduce((n, x) => n + x.kcal, 0), protein: Math.round(f.reduce((n, x) => n + x.protein, 0)), pics: f.map(picture).find((x) => x.length) || [] } : null; };
const entry = (meal, slot) => ({ name: meal.name, amount: LABEL[slot], kcal: meal.kcal, protein: meal.protein, carbs: meal.carbs, fat: meal.fat, meal: meal.id, slot });

/** Four meals of a day as pictures. */
function DayCards({ state, date }) {
  const eaten = new Set(state.foods.filter((f) => f.date === date && f.slot).map((f) => f.slot));
  return <ul className="row plates4">{planOf(state, date).map(({ slot, label, meal: plan, leftover }) => { const other = instead(state, date, slot, plan), meal = plan && other ? { ...plan, ...other } : plan; return <li key={slot}>{meal ? <a href={`#/food/meal/${date}/${slot}`}>{other && !other.pics.length ? <span className="pic-food own"><Icon n={AI ? 'camera' : 'pen'} size={30} /></span> : <Pic srcs={other ? other.pics : mealPics(meal.id)} />}{eaten.has(slot) && <i className="ate"><Icon n="check" size={14} /></i>}<small>{label}{leftover && !other ? ', leftovers' : ''}</small><b>{meal.name}</b></a> : <p className="sub">{label}: nothing fits your food choices.</p>}</li>; })}</ul>;
}

/** Breakfast, lunch, snack and dinner: swipe between the choices, then one tap to check it off. `next` shows only the meal that is up. */
export function MealPicker({ date, next }) {
  const { state } = useApp(), rows = planOf(state, date), [open, setOpen] = useState(null);
  if (!next) return <div className="picker">{rows.map((row) => <Slot key={`${date}${row.slot}`} date={date} {...row} />)}</div>;
  const s = (slot) => (state.foods.some((f) => f.date === date && f.slot === slot) ? 'ate' : state.marks?.[date]?.[slot] === 'no' ? 'no' : null), up = rows.find((r) => r.slot === open) || rows.find((r) => !s(r.slot)) || rows.at(-1);
  return (
    <div className="picker"><ul className="rail">{rows.map((r) => { const other = instead(state, date, r.slot, r.meal), pics = other ? other.pics : r.meal ? mealPics(r.meal.id) : []; return <li key={r.slot}><button aria-pressed={r.slot === up.slot} data-s={s(r.slot) || undefined} onClick={() => setOpen(r.slot)}>{pics.length ? <Pic srcs={pics} /> : <span className="pic-food own"><Icon n="pen" size={20} /></span>}{s(r.slot) && <i>{s(r.slot) === 'ate' ? <Icon n="check" size={12} /> : <Icon n="x" size={10} />}</i>}<small>{r.label}</small></button></li>; })}</ul>
      <Slot key={`${date}${up.slot}`} date={date} {...up} after={() => setOpen(null)} bare /></div>
  );
}
function Slot({ date, slot, label, meal, choices, leftover, bare, after }) {
  const { state } = useApp(), act = useAct(), ate = state.foods.filter((f) => f.date === date && f.slot === slot), had = ate.length > 0, skip = !had && state.marks?.[date]?.[slot] === 'no';
  const row = (pics, title, text, undo, to) => <section className="had" data-skip={skip || undefined}>{pics.length > 0 ? <Pic srcs={pics} /> : <span className="pic-food own"><Icon n="pen" size={20} /></span>}<i><Icon n={skip ? 'x' : 'check'} size={skip ? 11 : 13} /></i><div><small>{label}</small><b>{to ? <a href={to}>{title}</a> : title}</b>{text && <small>{text}</small>}</div><button className="chip" onClick={() => act(undo)} aria-label={`Undo ${label.toLowerCase()}`}>Undo</button></section>;
  if (had) return row(ate.map(picture).find((x) => x.length) || [], ate.map((f) => f.name).join(', '), `${n0(ate.reduce((n, f) => n + f.kcal, 0))} kcal, ${n0(ate.reduce((n, f) => n + f.protein, 0))} g protein`, () => db.uneat(date, slot), ate.length === 1 && MEALS[ate[0].meal] ? (ate[0].meal === meal?.id ? `#/food/meal/${date}/${slot}` : `#/food/dish/${ate[0].meal}`) : null);
  if (skip) return row(meal ? mealPics(meal.id) : [], 'Not eaten', '', () => db.mark(date, slot, null));
  if (!meal) return <section className="slot"><h3>{label}</h3><p className="sub">Nothing fits your food choices.</p></section>;
  return <Swipe {...{ date, slot, label, meal, choices, leftover, bare, after }} />;
}
/** The card in the middle is your pick. It is saved once the cards stop moving. */
function Swipe({ date, slot, label, meal, choices, leftover, bare, after }) {
  const act = useAct(), list = useRef(null), timer = useRef(null), at0 = Math.max(0, choices.findIndex((c) => c.id === meal.id)), [at, setAt] = useState(at0), [busy, setBusy] = useState(false), now = choices[at] || meal, past = date <= db.today();
  const middle = (i) => { const el = list.current, li = el.children[i]; return li.offsetLeft - (el.clientWidth - li.offsetWidth) / 2; };
  const latest = useRef(null); latest.current = { now, meal };
  const save = () => { clearTimeout(timer.current); timer.current = null; const { now: n, meal: m } = latest.current; return n.id === m.id ? null : act(() => db.setMeal(date, slot, n.id)); };
  useLayoutEffect(() => { list.current.scrollLeft = middle(at0); }, []);
  useEffect(() => { const el = list.current, f = () => { el.scrollLeft = middle(at); }; addEventListener('resize', f); return () => removeEventListener('resize', f); }, [at]);
  useEffect(() => () => { if (timer.current) save(); }, []);
  const moved = () => {
    const el = list.current; let best = 0; for (let i = 1; i < choices.length; i++) if (Math.abs(middle(i) - el.scrollLeft) < Math.abs(middle(best) - el.scrollLeft)) best = i;
    if (best !== at) { setAt(best); buzz(4); }
    clearTimeout(timer.current); timer.current = setTimeout(save, 350);
  };
  const show = (i) => list.current.scrollTo({ left: middle(i), behavior: calm() ? 'auto' : 'smooth' });
  const eat = async () => { setBusy(true); buzz(15); await save(); await act(() => db.addFood(date, [entry(now, slot)])); setBusy(false); after?.(); };
  const skip = async () => { setBusy(true); await act(() => db.mark(date, slot, 'no')); setBusy(false); after?.(); };
  return (
    <section className="slot">
      {(!bare || (leftover && now.id === meal.id)) && <header><h3>{label}</h3>{leftover && now.id === meal.id && <small>last night's dinner</small>}<span className="num" aria-hidden="true">{at + 1}/{choices.length}</span></header>}
      <ul className="deck" ref={list} onScroll={moved} aria-label={`${label} choices`}>{choices.map((c, i) => <li key={c.id}><button aria-pressed={i === at} onClick={async () => { if (i !== at) return show(i); await save(); location.hash = `#/food/meal/${date}/${slot}`; }} aria-label={`${c.name}, ${n0(c.kcal)} kcal, ${c.protein} g protein. ${i === at ? 'Open the recipe' : 'Choose'}`}><Pic srcs={mealPics(c.id)} /><span><b>{c.name}</b><small><em>{n0(c.kcal)} kcal</em><em>{c.protein} g protein</em><em>{c.mins} min</em></small></span></button></li>)}</ul>
      {past ? <div className="didit"><button className="go" disabled={busy} onClick={eat}><Icon n="check" size={19} />I ate it<Buzz /></button><button className="go" data-tone="quiet" disabled={busy} onClick={skip}>Not eaten</button></div> : null}
      <div className="under">{past && <a className="link" href={`#/food/meal/${date}/${slot}/other`}>I ate something else</a>}<a className="link" href="#/food/all">All meals<Icon n="right" size={13} /></a></div>
    </section>
  );
}

const Filters = ({ slot, setSlot, kind, setKind, q, setQ }) => <><label className="find"><Icon n="search" size={19} /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a meal or an ingredient" aria-label="Find a meal or an ingredient" enterKeyHint="search" /></label><Seg label="Meal" value={slot} onChange={setSlot} list={[['', 'All'], ['breakfast', 'Breakfast'], ['main', 'Mains'], ['snack', 'Snacks']]} /><Chips label="Kind" value={kind} onChange={(k) => setKind(k === kind ? null : k)} list={Object.entries(KINDS).map(([k, [n]]) => [k, n])} /></>;
const isMine = (state, id) => Object.values(state.usual || {}).some((l) => l.includes(id));
const keep = { slot: '', kind: null, q: '', n: 24 };      // where you were in the list, for when you come back from a recipe
/** Every meal there is, as pictures you can search and filter. */
export function Cookbook({ state }) {
  const [v, set] = useState(keep), put = (x) => { const n = { ...v, n: 24, ...x }; Object.assign(keep, n); set(n); }, end = useRef(null);
  const all = find(Object.keys(MEALS).filter((id) => (!v.slot || MEALS[id].slot === v.slot) && (!v.kind || KINDS[v.kind][1](id)) && options(MEALS[id].slot, state.avoid).includes(id)), v.q).sort((a, b) => isMine(state, b) - isMine(state, a)), list = all.slice(0, v.n);
  useEffect(() => { const el = end.current; if (!el || list.length >= all.length) return; const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) put({ n: v.n + 24 }); }, { rootMargin: '800px' }); io.observe(el); return () => io.disconnect(); }, [v, all.length]);
  return (
    <div className="cookbook"><Filters slot={v.slot} setSlot={(slot) => put({ slot })} kind={v.kind} setKind={(kind) => put({ kind })} q={v.q} setQ={(q) => put({ q })} />
      <p className="sub count">{all.length} {all.length === 1 ? 'meal' : 'meals'}</p>
      <ul className="grid">{list.map((id) => <li key={id}><a href={`#/food/dish/${id}`}><Pic srcs={mealPics(id)} />{isMine(state, id) && <i className="fav"><Icon n="heart" size={15} fill /></i>}<b>{MEALS[id].name}</b><small>{MEALS[id].mins} min</small></a></li>)}</ul>
      {!all.length && <p className="note">Nothing found. Try one word, like rice or salmon.</p>}<i ref={end} /></div>
  );
}

export function MealPlan({ state, act }) {
  const t = planTarget(state), days = Array.from({ length: 7 }, (_, i) => shift(db.today(), i)), [open, setOpen] = useState(false), [q, setQ] = useState('');
  const flip = (id) => act(() => db.setAvoid(state.avoid.includes(id) ? state.avoid.filter((x) => x !== id) : [...state.avoid, id])), said = q.trim().toLowerCase(), foods = Object.entries(INGREDIENTS).filter(([, x]) => x.name.toLowerCase().includes(said)).sort((a, b) => state.avoid.includes(b[0]) - state.avoid.includes(a[0]));
  return (
    <>
      <Rough t={t} />
      {days.map((d) => { const sum = planOf(state, d).reduce((a, { meal }) => [a[0] + (meal?.kcal || 0), a[1] + (meal?.protein || 0)], [0, 0]); return <section className="mealday" key={d}><Sec title={dayName(d)}><p>{n0(sum[0])} kcal, {sum[1]} g protein</p></Sec><DayCards state={state} date={d} /></section>; })}
      <section><Sec title="Foods I don't eat" sub="Meals with them are left out" /><button className="go small" data-tone="quiet" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Close' : state.avoid.length ? `${state.avoid.length} left out` : 'Choose foods'}</button>
        {open && <div className="avoidlist"><label className="find"><Icon n="search" size={19} /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a food" aria-label="Find a food" /></label><ul>{foods.map(([id, x]) => <li key={id}><button aria-pressed={state.avoid.includes(id)} onClick={() => flip(id)}><span><img src={db.asset(ingPic(id))} alt="" loading="lazy" width="256" height="256" /></span>{x.name}</button></li>)}</ul><p className="note">With a serious allergy, still check every label.</p></div>}</section>
    </>
  );
}

/** Picture, numbers, what goes in and how to cook it. */
function Recipe({ meal, to, children, note }) {
  const { state } = useApp(), act = useAct(), slots = SLOTS.map(([k]) => k).filter((k) => options(k).includes(meal.id)), mine = isMine(state, meal.id);
  const like = () => { buzz(8); act(async () => { let s; for (const k of slots) { const l = state.usual?.[k] || []; if (l.includes(meal.id) === mine) s = await db.setUsual(k, mine ? l.filter((x) => x !== meal.id) : [...l, meal.id]); } return s; }); };
  return (
    <main className="recipe">
      <div className="plate"><Pic srcs={mealPics(meal.id)} alt={meal.name} /><BackButton to={to} /><button className="like glass" aria-pressed={mine} onClick={like} aria-label={mine ? 'Take out of your favourites' : 'Make this a favourite'}><Icon n="heart" size={23} fill={mine} /><Buzz /></button></div>
      <div className="sheet">
        <header><h1>{meal.name}</h1><p className="stats"><Stat value={n0(meal.kcal)} unit="kcal" /><Stat value={meal.mins} unit="min" /></p><Split meal={meal} /></header>
        {children}
        <section><Sec title="What goes in" sub={note || 'One portion, weighed raw'} />
          <ul className="ings">{Object.entries(meal.grams).map(([id, g]) => <li key={id}><img src={db.asset(ingPic(id))} alt="" loading="lazy" width="256" height="256" /><b>{INGREDIENTS[id].name}</b><small>{amount(id, g)}</small></li>)}</ul>
          {meal.s.length > 0 && <ul className="spices" aria-label="Spices">{meal.s.map((id) => <li key={id}><img src={db.asset(ingPic(id))} alt="" loading="lazy" width="256" height="256" />{SPICES[id]}</li>)}</ul>}</section>
        <section><Sec title="How to make it" /><ol className="cues">{meal.steps.map((s) => <li key={s}>{s}</li>)}</ol></section>
      </div>
    </main>
  );
}
const Split = ({ meal }) => <dl className="split3">{[['Protein', meal.protein, 4], ['Carbs', meal.carbs, 4], ['Fat', meal.fat, 9]].map(([n, g, k]) => <div key={n} data-k={n} style={{ flexGrow: Math.max(14, (g * k * 100) / meal.kcal) }}><dd className="num">{g} g</dd><i /><dt>{n}</dt></div>)}</dl>;

/** A planned meal of a day. */
export function Meal({ state, act, date, slot, start, log }) {
  const [other, setOther] = useState(false), row = /^\d{4}-\d\d-\d\d$/.test(date) && planOf(state, date).find((x) => x.slot === slot), meal = row?.meal;
  if (row && start === 'other') return <main className="page food other"><header className="head bare"><BackButton to="#/food" /></header><h1>What did you eat for {row.label.toLowerCase()}?</h1>{log(back('#/food'))}</main>;
  if (!meal) return <main className="fail"><h1>Meal not found</h1><a className="go" href="#/food/meals">See your meals</a></main>;
  const done = state.foods.some((f) => f.date === date && f.slot === slot), future = date > db.today(), mine = instead(state, date, slot, meal);
  return (
    <Recipe meal={meal} to="#/food" note={slot === 'dinner' ? 'One portion, weighed raw. Double it for tomorrow\'s lunch.' : undefined}>
      <section className="eatbox">{done ? <div className="state glass" data-is="done" role="status"><i><Icon n="check" size={19} /></i><span><b>{mine ? `You ate ${mine.name}` : 'Eaten'}</b>{mine && <small>{n0(mine.kcal)} kcal, {mine.protein} g protein</small>}</span><div><button className="chip" onClick={() => act(() => db.uneat(date, slot))}>Undo</button></div></div>
        : future ? <p className="sub">Planned for {dayName(date).replace('Tomorrow', 'tomorrow')}, {row.label.toLowerCase()}.</p>
          : <><div className="didit"><button className="go" onClick={() => { buzz(15); act(() => db.addFood(date, [entry(meal, slot)])); }}><Icon n="check" size={19} />I ate it<Buzz /></button><button className="go" data-tone="quiet" aria-expanded={other} onClick={() => setOther(!other)}>Something else</button></div>{other && log(() => setOther(false))}</>}</section>
    </Recipe>
  );
}
/** A meal from the cookbook, before it belongs to a day. */
export function Dish({ state, act, id }) {
  const [day, setDay] = useState(db.today()), t = planTarget(state), m = MEALS[id]; if (!m) return <main className="fail"><h1>Meal not found</h1><a className="go" href="#/food/all">All meals</a></main>;
  const slots = SLOTS.filter(([k]) => options(k).includes(id)), plan = planOf(state, day), share = slots.at(-1)[2], meal = portion(id, { kcal: t.kcal * share, protein: t.protein * share, fat: t.fat * share });
  const ate = (k) => state.foods.some((f) => f.date === day && f.slot === k);
  return (
    <Recipe meal={meal} to="#/food/all">
      <section className="eatbox"><Chips label="Day" value={day} onChange={setDay} list={Array.from({ length: 7 }, (_, i) => shift(db.today(), i)).map((d) => [d, dayName(d)])} />
        <div className="puts">{slots.map(([k, n]) => { const on = plan.find((x) => x.slot === k)?.meal?.id === id; return <button key={k} className="go" data-tone={on ? 'light' : 'quiet'} aria-pressed={on} disabled={ate(k)} onClick={() => { if (!on) { buzz(8); act(() => db.setMeal(day, k, id)); } }}>{on && <Icon n="check" size={17} />}{ate(k) ? `${n} is eaten` : on ? `On for ${n.toLowerCase()}` : `Have it for ${n.toLowerCase()}`}</button>; })}</div></section>
    </Recipe>
  );
}

export function Groceries({ state, act }) {
  const [days, setDays] = useState(7), t = planTarget(state), list = groceries(db.today(), days, t, picksOf(state), state.avoid, state.usual), all = Object.values(list).flat(), got = all.filter((x) => state.bought[x.id]).length;
  return (
    <div className="shop">
      <div className="basket card"><p><b className="num">{got}</b><small>of {all.length} in your cart</small></p><Seg label="How many days" value={days} onChange={setDays} list={[[3, '3 days'], [7, '7 days']]} /><i className="meter"><i style={{ width: `${all.length ? (got / all.length) * 100 : 0}%` }} /></i></div>
      {Object.entries(list).map(([aisle, items]) => { const left = items.filter((x) => !state.bought[x.id]).length; return <section key={aisle} className="aisle"><Sec title={AISLES[aisle]} sub={aisle === 'meat' && days > 3 ? 'Freeze what you cook after day 2' : aisle === 'spices' ? 'Check what you still have at home' : undefined}><p>{left ? `${left} left` : 'All in'}</p></Sec>
        <ul data-spices={aisle === 'spices' || undefined}>{items.map(({ id, g }) => <li key={id}><button aria-pressed={!!state.bought[id]} onClick={() => { buzz(8); act(() => db.setBought(id, !state.bought[id])); }}><img src={db.asset(ingPic(id))} alt="" loading="lazy" width="256" height="256" /><span><b>{foodName(id)}</b>{INGREDIENTS[id]?.buy && <small>{INGREDIENTS[id].buy}</small>}</span>{g > 0 && <strong className="num">{amount(id, g)}</strong>}<i><Icon n="check" size={15} /></i><Buzz /></button></li>)}</ul></section>; })}
      {got > 0 && <button className="go small" data-tone="quiet" onClick={() => act(db.clearBought)}><Icon n="undo" size={17} /> Empty the cart</button>}
      <p className="note">The brands are only examples, any brand works.</p>
    </div>
  );
}
