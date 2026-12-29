import React, { useEffect, useRef, useState } from 'react';
import { useAct, useApp, useDay, useOnce } from '../context.js';
import { Icon, Ring, Seg, Spark, Tabs } from './ui.jsx';
import { PHASES, targets, planTarget, sum, latestWeight, trend, recent, cleanFood, check } from '../data/food.js';
import { MealPicker, MealPlan, Meal, Groceries, Pic } from './Meals.jsx';
import { picture } from '../data/meals.js';
import { guess, appetite, weigh, said } from '../data/guess.js';
import { AI } from '../web.js';
import * as db from '../api.js';

const n0 = (n) => Math.round(n).toLocaleString('en-GB');
const shift = (d, n) => { const x = new Date(`${d}T12:00`); x.setDate(x.getDate() + n); return x.toLocaleDateString('en-CA'); };
const dayName = (d) => (d === db.today() ? 'Today' : d === shift(db.today(), -1) ? 'Yesterday' : d === shift(db.today(), 1) ? 'Tomorrow' : db.nice(d));

/** Calories and macros of a day as rings. */
export function Rings({ t, eaten }) {
  const left = t.kcal - eaten.kcal;
  return (
    <div className="rings">
      <Ring value={eaten.kcal} max={t.kcal} size={148} width={14} label={`${n0(eaten.kcal)} of ${n0(t.kcal)} kcal eaten`}><b>{n0(Math.abs(left))}</b><small>{left >= 0 ? 'kcal left' : 'kcal over'}</small></Ring>
      <dl>{[['Protein', 'protein', '#ff1a28'], ['Carbs', 'carbs', '#f5efee'], ['Fat', 'fat', '#ff8a4c']].map(([n, k, c]) => <div key={k}><Ring value={eaten[k]} max={t[k]} size={66} width={7} color={c} label={`${n0(eaten[k])} of ${t[k]} g ${n.toLowerCase()}`}><b>{n0(eaten[k])}</b></Ring><dt>{n}</dt><dd>{n0(t[k])} g</dd></div>)}</dl>
    </div>
  );
}

export function Food({ tab, rest = [] }) {
  const { state, setError } = useApp(), act = useAct();
  const [date, setDate] = useDay('day', db.today()), future = date > db.today(), [edit, setEdit] = useState(false);
  const kg = latestWeight(state.weights), t = targets(state.profile, kg), foods = state.foods.filter((f) => f.date === date), extra = foods.filter((f) => !f.slot);
  if (tab === 'meal') return <Meal key={rest.join()} state={state} act={act} date={rest[0]} slot={rest[1]} start={rest[2]} log={(done) => { const on = state.foods.filter((f) => f.date === rest[0]); return <Add act={act} date={rest[0]} foods={state.foods} setError={setError} t={t || planTarget(state)} eaten={sum(on)} slot={rest[1]} done={done} />; }} />;
  const tabs = <Tabs base="food" at={tab} label="Food" list={[['', 'My day'], ['meals', 'Week'], ['groceries', 'Groceries']]} />;
  if (tab === 'meals' || tab === 'groceries') return <main className="page food"><header className="head"><h1>{tab === 'meals' ? 'Your week' : 'Groceries'}</h1>{tabs}</header>{tab === 'meals' ? <MealPlan state={state} act={act} /> : <Groceries state={state} act={act} />}</main>;
  if (!t || edit) return <main className="page food"><header className="head"><h1>{t ? 'Your numbers' : 'Set up your food target'}</h1>{!t && tabs}</header><Setup p={state.profile} kg={kg} save={async (v) => { if (await act(() => db.saveProfile(v))) { setEdit(false); scrollTo(0, 0); } }} cancel={t && (() => setEdit(false))} /></main>;
  return (
    <main className="page food">
      <header className="head day"><h1>Food</h1><div className="daynav"><button onClick={() => setDate(shift(date, -1))} aria-label="Day before">‹</button><b>{dayName(date)}</b><button disabled={date >= shift(db.today(), 6)} onClick={() => setDate(shift(date, 1))} aria-label="Day after">›</button></div>{tabs}</header>
      <div className="split">
        <div>
          <Rings t={t} eaten={sum(foods)} />
          {foods.length > 0 && <p className="check" data-s={check(t, sum(foods)).state}>{check(t, sum(foods)).text}</p>}
          <section className="planned"><h2 className="sr">{future ? 'Planned meals' : 'Meals'}</h2><MealPicker date={date} /></section>
          {!future && <Add key={date} act={act} date={date} foods={state.foods} setError={setError} t={t} eaten={sum(foods)} />}
          {extra.length > 0 && <h2>Other food</h2>}
          {extra.length ? <ul className="eaten">{extra.map((f) => <li key={f.id}><Pic srcs={picture(f)} className="tiny" /><span><b>{f.name}</b><small>{f.amount}</small></span><span className="row-n"><b>{n0(f.kcal)} kcal</b><small>{n0(f.protein)} g protein</small></span><button onClick={() => act(() => db.removeFood(f.id))} aria-label={`Remove ${f.name}`}>×</button></li>)}</ul> : null}
          <Week foods={state.foods} t={t} date={date} pick={setDate} />
        </div>
        <aside>
          <Weight state={state} date={future ? db.today() : date} t={t} act={act} />
          <section className="tgt"><h2>{PHASES[t.phase].name}</h2><p className="stats"><span className="stat"><Icon n="target" /><b>{n0(t.kcal)}</b><small>kcal</small></span><span className="stat"><Icon n="flame" /><b>{n0(t.maintenance)}</b><small>burned</small></span></p>{t.note && <p className="avoid">{t.note}</p>}<button className="chip" onClick={() => setEdit(true)}>Change</button></section>
        </aside>
      </div>
    </main>
  );
}

/** Seven days against the target line, so you see at a glance whether you are on track. */
function Week({ foods, t, date, pick }) {
  const today = db.today(), days = Array.from({ length: 7 }, (_, i) => shift(today, i - 6)).map((d) => { const e = sum(foods.filter((f) => f.date === d)); return { d, e, c: check(t, e) }; });
  const logged = days.filter((x) => x.e.kcal && x.d !== today), hit = logged.filter((x) => x.c.state === 'hit').length;
  return (
    <section className="track"><h2>Last 7 days</h2>
      <ol>{days.map(({ d, e, c }) => <li key={d}><button aria-pressed={d === date} onClick={() => pick(d)} aria-label={`${dayName(d)}: ${n0(e.kcal)} kcal, ${n0(e.protein)} g protein. ${c.text}`}><i data-s={c.state}><i style={{ height: `${Math.min(100, (e.kcal / t.kcal) * 80)}%` }} /></i><b>{e.kcal ? n0(e.kcal) : '–'}</b><small>{new Date(`${d}T12:00`).toLocaleDateString('en-GB', { weekday: 'short' })}</small></button></li>)}</ol>
      <p className="note">{logged.length ? `${hit} of ${logged.length} logged days on target for calories and protein.` : `${AI ? 'Photograph' : 'Log'} every meal. The line is your target.`}</p>
    </section>
  );
}

// A photo taken on another page, waiting to be counted here.
let waiting = null;
export const snap = (e) => { waiting = e.target.files[0] || null; e.target.value = ''; if (waiting) location.hash = '#/food'; };

const BLANK = { name: '', amount: '', kcal: '', protein: '', carbs: '', fat: '' };
/** Photo, words or by hand. With `slot` it replaces that planned meal. */
function Add({ act, date, foods, setError, t, eaten, slot, done }) {
  const [text, setText] = useState(''), [pic, setPic] = useState(null), [busy, setBusy] = useState(false), [draft, setDraft] = useState(null), [note, setNote] = useState('');
  const once = useOnce(), quick = recent(foods), blank = BLANK;
  const estimate = async (e, shot = pic) => {
    e?.preventDefault(); setBusy(true);
    try { const r = await db.estimate(text, shot); setDraft(r.items.length ? r.items : null); setNote(r.note); } catch (x) { setError(x.message); }
    setBusy(false);
  };
  const choose = (e) => { const f = e.target.files[0]; e.target.value = ''; take(f); };
  const take = async (f) => { if (!f) return; const shot = { blob: await db.shrink(f, 1200), url: URL.createObjectURL(f) }; setPic(shot); setDraft(null); estimate(null, shot); };      // a photo is counted straight away
  useEffect(() => { if (slot) return; const f = waiting; waiting = null; take(f); }, []);
  const total = sum((draft || []).map((f) => Object.fromEntries(['kcal', 'protein', 'carbs', 'fat'].map((k) => [k, db.num(f[k]) || 0])))), plus = sum([eaten, total]);
  const set = (i, k, v) => setDraft(draft.map((f, j) => (j === i ? { ...f, [k]: v } : f)));
  const save = async () => {
    const clean = draft.map((f) => cleanFood({ ...f, kcal: f.kcal === '' ? NaN : db.num(f.kcal), ...Object.fromEntries(['protein', 'carbs', 'fat'].map((k) => [k, f[k] === '' ? 0 : db.num(f[k])])) }));
    if (clean.includes(null)) return setError('Each food needs a name and its calories.');
    if (await act(() => db.addFood(date, slot ? clean.map((f) => ({ ...f, slot })) : clean))) { done?.(); setDraft(null); setText(''); setPic(null); setNote(''); }
  };
  return (
    <section className="addfood">
      {!AI ? !draft && <Rough {...{ act, date, slot, done, eats: appetite(t.kcal) }} byHand={(name) => setDraft([{ ...blank, name }])} /> : <form onSubmit={estimate}>
        <textarea id="ate" aria-label="What did you eat?" rows="1" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && (text.trim() || pic) && !busy) estimate(e); }} placeholder={pic ? 'Add details, like 200 g rice, then count again' : 'What did you eat?'} />
        {pic && <div className="pic"><img src={pic.url} alt="Your meal" /><button type="button" onClick={() => setPic(null)} aria-label="Remove photo">×</button></div>}
        <div className="log3"><label className="file"><input type="file" accept="image/*,.heic" disabled={busy} onChange={choose} /><Icon n="camera" size={26} />{pic ? 'Retake' : 'Photo'}</label><button type="button" onClick={() => { setNote(''); setDraft([...(draft || []), blank]); }}><Icon n="pen" size={26} />By hand</button><button className="send" disabled={busy || (!text.trim() && !pic)}><Icon n="flame" size={26} />{busy ? 'Counting…' : draft && pic ? 'Count again' : 'Count it'}</button></div>
      </form>}
      {note && <p className="note est">{note}</p>}
      {draft && <div className="draft">
        {AI && <p className="sub">Estimates can be 20% off. Weigh your food for better numbers.</p>}
        {draft.map((f, i) => <fieldset key={i}><legend className="sr">Food {i + 1}</legend>
          <input className="fname" value={f.name} placeholder="Name" aria-label="Name" onChange={(e) => set(i, 'name', e.target.value)} /><button type="button" onClick={() => setDraft(draft.length > 1 ? draft.filter((_, j) => j !== i) : null)} aria-label="Leave this out">×</button>
          {f.amount && <small>{f.amount}</small>}
          <div>{[['kcal', 'kcal'], ['protein', 'Protein'], ['carbs', 'Carbs'], ['fat', 'Fat']].map(([k, l]) => <label key={k}>{l}<input inputMode="decimal" value={f[k]} onChange={(e) => set(i, k, e.target.value)} /></label>)}</div>
        </fieldset>)}
        <p className="after"><b>{n0(total.kcal)} kcal, {n0(total.protein)} g protein</b><small>After this: {check(t, plus).text.toLowerCase()}</small></p>
        <div className="acts"><button className="go" onClick={() => once(save)}>Add {draft.length > 1 ? `${draft.length} foods` : 'food'}</button>{!AI && <button className="chip" onClick={() => setDraft([...draft, blank])}>Another food</button>}</div>
      </div>}
      {!draft && quick.length > 0 && <div className="quick"><h3 className={slot ? '' : 'sr'}>{slot ? 'Or tap one you had before' : 'Add again'}</h3>{quick.map((f) => <button className="chip" key={f.id} onClick={() => once(async () => { if (await act(() => db.addFood(date, [{ ...f, slot }]))) done?.(); })}><Pic srcs={picture(f)} className="mini" />{f.name} <small>{n0(f.kcal)}</small></button>)}</div>}
    </section>
  );
}

/** Type what you ate in your own words and get a rough count, with portions sized to you. */
function Rough({ act, date, slot, done, eats, byHand }) {
  const [text, setText] = useState(''), [size, setSize] = useState(1), [own, setOwn] = useState({}), once = useOnce(), { items, unknown } = guess(text, eats);
  const rows = items.map(({ food: f, g, sure }) => { const n = own[f.name] ?? (sure ? g : Math.max(1, f.piece && f.piece <= 110 ? Math.max(1, Math.round(g * size / f.piece)) * f.piece : Math.round(g * size / 5) * 5 || g)); return { f, g: n, step: f.piece && f.piece <= 110 ? f.piece : f.portion >= 100 ? 25 : 5, ...weigh(f, n) }; }), all = sum(rows);
  const save = async () => {
    if (!rows.length) return;
    const ok = await act(() => db.addFood(date, rows.map((r) => ({ name: r.f.name, amount: `about ${said(r.f, r.g)}`, kcal: r.kcal, protein: r.protein, carbs: r.carbs, fat: r.fat, slot }))));
    if (ok) { setText(''); setOwn({}); setSize(1); document.activeElement?.blur(); done?.(); }
  };
  return (
    <form className="rough" onSubmit={(e) => { e.preventDefault(); once(save); }}>
      <label>{!slot && <h2>Ate something else?</h2>}<input value={text} onChange={(e) => setText(e.target.value)} placeholder="Like: meat and pork" aria-label="What did you eat?" enterKeyHint="done" autoComplete="off" /></label>
      {rows.length > 0 && <div className="draft">
        <Seg label="How much" value={size} onChange={(v) => { setSize(v); setOwn({}); }} list={[[0.7, 'Small'], [1, 'Normal'], [1.4, 'Big']]} />
        <ul>{rows.map((r) => <li key={r.f.name}><span><b>{r.f.name}</b><small>{said(r.f, r.g)} · {n0(r.kcal)} kcal · {r.protein} g protein</small></span><button type="button" disabled={r.g <= r.step} onClick={() => setOwn({ ...own, [r.f.name]: Math.max(r.step, r.g - r.step) })} aria-label={`Less ${r.f.name.toLowerCase()}`}>−</button><button type="button" disabled={r.g >= 3000} onClick={() => setOwn({ ...own, [r.f.name]: r.g + r.step })} aria-label={`More ${r.f.name.toLowerCase()}`}>+</button></li>)}</ul>
        <p className="after"><b>About {n0(all.kcal)} kcal, {n0(all.protein)} g protein</b><small>A rough guess, with portions sized to you</small></p>
        <button className="go wide"><Icon n="check" size={22} /> I ate it</button>
      </div>}
      {unknown.length > 0 && <p className="note" role="status">I don't know {unknown.map((w) => `"${w}"`).join(' or ')}. Try a simpler word{rows.length ? ', or it won\'t be counted' : ''}.</p>}
      {text.trim() && <button type="button" className="link" onClick={() => byHand(rows.length === 1 ? rows[0].f.name : text.trim())}>I know the calories</button>}
    </form>
  );
}

function Weight({ state, date, t, act }) {
  const w = state.weights, now = w.find((x) => x.date === date), [v, setV] = useState(''), tr = trend(w, state.profile, t.phase), last = w.slice(-30);
  const save = async (e) => { e.preventDefault(); if (await act(() => db.saveWeight(date, db.num(v)))) setV(''); };
  const goal = { gain: 'going up slowly', recomp: 'staying level', cut: 'going down steadily' }[t.phase];
  return (
    <section className="weight">
      <h2>Body weight</h2>
      <form onSubmit={save}><input inputMode="decimal" value={v} onChange={(e) => setV(e.target.value)} placeholder={String((now || w.at(-1)).kg)} aria-label={`Weight on ${dayName(date)} in kg`} /><span>kg</span><button className="chip" disabled={!db.num(v)}>{now ? 'Update' : 'Save'}</button></form>
      {last.length > 1 && <Spark points={last.map((p) => ({ x: Date.parse(p.date), y: p.kg }))} h={90} dots label={`Weight from ${last[0].kg} kg to ${last.at(-1).kg} kg`} />}
      {!tr.ready ? <p className="note">Weigh in for two weeks and your calories adjust to you.</p> : <p>{Math.abs(tr.kgWeek) < 0.05 ? 'Holding level' : `${tr.kgWeek > 0 ? 'Up' : 'Down'} ${Math.abs(tr.kgWeek).toFixed(1)} kg a week`}. {tr.change ? `For a ${PHASES[t.phase].name.toLowerCase()} it should be ${goal}.` : 'Right on track, keep going.'}</p>}
      {tr.ready && !!tr.change && <button className="go small" onClick={() => act(() => db.adjust(tr.change))}>Eat {Math.abs(tr.change)} kcal {tr.change > 0 ? 'more' : 'less'} a day</button>}
    </section>
  );
}

function Setup({ p, kg, save, cancel }) {
  const [v, setV] = useState({ sex: 'male', age: '', height: '', activity: 'sit', phase: 'recomp', ...p, kg: kg ?? '' }), [busy, setBusy] = useState(false);
  const f = (k) => ({ value: v[k], onChange: (e) => setV({ ...v, [k]: e.target.value }) }), clean = { ...v, age: db.num(v.age), height: db.num(v.height), kg: db.num(v.kg) };
  const t = targets({ ...clean, adjust: p?.adjust || 0 }, clean.kg);
  const choice = (k, list) => <div className="choices">{list.map(([id, name, text]) => <label key={id} data-on={v[k] === id || undefined}><input type="radio" name={k} checked={v[k] === id} onChange={() => setV({ ...v, [k]: id })} /><b>{name}</b>{text && <span>{text}</span>}</label>)}</div>;
  return (
    <form className="setup" onSubmit={async (e) => { e.preventDefault(); setBusy(true); await save(clean); setBusy(false); }}>
      <div className="fields"><label>Age<input inputMode="numeric" required {...f('age')} /></label><label>Height in cm<input inputMode="decimal" required {...f('height')} /></label><label>Weight in kg<input inputMode="decimal" required {...f('kg')} /></label></div>
      <fieldset><legend>Sex</legend>{choice('sex', [['male', 'Male'], ['female', 'Female']])}</fieldset>
      <fieldset><legend>Your day</legend>{choice('activity', [['sit', 'Mostly sitting', ''], ['move', 'On my feet', '']])}</fieldset>
      <fieldset><legend>Goal</legend>{choice('phase', Object.entries(PHASES).map(([id, x]) => [id, x.name, x.text]))}</fieldset>
      {t && <><Rings t={t} eaten={t} />{t.note && <p className="avoid">{t.note}</p>}</>}
      <div className="acts"><button className="go" disabled={busy || !t}>Save my target</button>{cancel && <button type="button" className="link" onClick={cancel}>Cancel</button>}</div>
    </form>
  );
}
