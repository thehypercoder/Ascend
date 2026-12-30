import React, { useEffect, useState } from 'react';
import { useAct, useApp, useOnce } from '../context.js';
import { GOALS, LEVELS, PLACES, FOCUS, focusAreas, weekFor, ownPlan } from '../data/own.js';
import { AREAS, workoutInfo } from '../data/plan.js';
import { EXERCISES, GROUPS } from '../data/exercises.js';
import { targets, latestWeight } from '../data/food.js';
import { Chips, Icon, Sec, Thumb, buzz } from './ui.jsx';
import { StageView } from './Stage.jsx';
import { stage } from '../three/stage.js';
import { shape } from '../data/body.js';
import * as db from '../api.js';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], FULL = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const pairs = (o) => Object.entries(o).map(([k, x]) => [k, x.name, x.text]);
const Choice = ({ name, list, value, onChange }) => <div className="choices">{list.map(([id, title, text]) => <label key={id} data-on={value === id || undefined}><input type="radio" name={name} checked={value === id} onChange={() => onChange(id)} /><b>{title}</b>{text && <span>{text}</span>}</label>)}</div>;

const NEAR = { az: 24, pol: 86, r: 0.44, at: [0, -0.03, 1.27] };
/** What the 3D body shows for a goal: which muscles are lit, and how much bigger they get. */
const LOOKS = { ripped: [['abs', 'upper_chest', 'side_delts'], 1], muscle: [['chest', 'upper_chest', 'side_delts', 'biceps'], 1.5], lean: [['abs'], 0.7], strong: [['chest', 'upper_chest', 'triceps', 'front_delts'], 1.3], fit: [[], 0.7] };
const muscles = (areas) => areas.flatMap((a) => AREAS[a].muscles);
/** The 3D body answers with you: it changes to your goal, trains where you train, and lights up what you want to grow. */
function show(at, v, days) {
  if (at === 1 && v.place) return stage.exercise(v.place === 'home' ? 'db_floor_press' : 'incline_db_press', EXERCISES[v.place === 'home' ? 'db_floor_press' : 'incline_db_press']);
  const [lit, big] = LOOKS[v.goal] || [[], 0.7], focus = focusAreas(v), body = shape({ logs: [] }, 'goal', focus), k = big * (at === 2 ? 0.55 + 0.1 * days : 1);
  return stage.body({ view: at === 3 && v.focus.at(-1) === 'Back' ? { ...NEAR, az: 156 } : NEAR, time: 0.7, spin: at > 3 ? 0.35 : 0, growth: new Map([...body].map(([m, x]) => [m, x * k])), highlight: { primary: muscles(at === 3 ? focus : at === 5 && focus.length ? focus : at === 0 || at === 5 ? lit : []) } });
}
/** The first thing someone new sees: a few short steps, each saying what the answer changes. Also opened later to change it. */
export function Start() {
  const { state, who } = useApp(), act = useAct(), once = useOnce(), own = ownPlan(state), first = !!state.own?.setup, p = state.profile || {};
  const [at, setAt] = useState(0), [v, setV] = useState(() => ({ goal: own?.goal || '', level: own?.level || '', place: own?.place || '', dumbbell: own?.dumbbell ?? '', days: own ? own.week.map(Boolean) : Array(7).fill(false), abs: own ? own.abs : true, focus: own?.focus || [], sex: p.sex || '', age: p.age ?? '', height: p.height ?? '', activity: p.activity || '', kg: latestWeight(state.weights) ?? '' }));
  const put = (x) => setV({ ...v, ...x }), days = v.days.filter(Boolean).length, body = { sex: v.sex, age: db.num(v.age), height: db.num(v.height), kg: db.num(v.kg), activity: v.activity }, t = v.goal ? targets({ ...body, phase: GOALS[v.goal].phase, adjust: p.adjust || 0 }, body.kg) : null;
  useEffect(() => { scrollTo(0, 0); }, [at]);
  const same = own && own.place === v.place && v.days.every((d, i) => d === !!own.week[i]), week = v.place && days ? (same ? own.week : weekFor(v.place, v.days)) : [];
  const save = () => once(async () => { if (await act(() => db.saveOwn({ goal: v.goal, level: v.level, place: v.place, dumbbell: v.place === 'home' ? db.num(v.dumbbell) || null : own?.dumbbell ?? null, days: v.days, abs: v.abs, focus: v.focus, body }))) location.hash = first ? '#/' : '#/train'; });
  const field = (k, label, mode) => <label>{label}<input inputMode={mode} value={v[k]} onChange={(e) => put({ [k]: e.target.value })} /></label>;
  const steps = [
    { h: first && who ? `What do you want, ${who}?` : 'What do you want?', p: 'This decides how much you eat and how your workouts are built.', ok: v.goal, ui: <Choice name="goal" list={pairs(GOALS)} value={v.goal} onChange={(goal) => put({ goal })} /> },
    { h: 'Where do you train?', p: 'You only get exercises you can really do there.', ok: v.place && v.level, ui: <>
      <Choice name="place" list={pairs(PLACES)} value={v.place} onChange={(place) => put({ place })} />
      {v.place === 'home' && <div className="fields one">{field('dumbbell', 'Weight of each dumbbell in kg', 'decimal')}<p className="note">Leave it empty if you can change the weight.</p></div>}
      <h2>Have you lifted before?</h2><Choice name="level" list={pairs(LEVELS)} value={v.level} onChange={(level) => put({ level })} /></> },
    { h: 'Which days can you train?', p: 'Tap your days. Three good days beat six you cannot keep up.', ok: days > 0 && days < 7, ui: <>
      <div className="daypick">{DAYS.map((d, i) => <button type="button" key={d} aria-pressed={v.days[i]} aria-label={FULL[i]} onClick={() => put({ days: v.days.map((x, k) => (k === i ? !x : x)) })}>{d}</button>)}</div>
      <p className="note" role="status">{days === 7 ? 'Leave one day free. Muscle grows while you rest.' : days ? `${days} ${days === 1 ? 'day' : 'days'} a week.` : ''}</p>
      <h2>Short abs workout at home every day?</h2><Choice name="abs" list={[['yes', 'Yes', 'About 10 to 20 minutes on a mat, some days with push-ups or rows'], ['no', 'No', 'Only the days you picked']]} value={v.abs ? 'yes' : 'no'} onChange={(x) => put({ abs: x === 'yes', ...(x === 'no' ? { focus: v.focus.filter((f) => f !== 'Abs') } : {}) })} /></> },
    { h: 'What should grow most?', p: 'Pick up to two. They get an extra set. Skip it to train everything evenly.', ok: true, ui: <div className="focuses">{Object.keys(FOCUS).map((f) => { const on = v.focus.includes(f); return <label key={f} data-on={on || undefined}><input type="checkbox" checked={on} disabled={!on && v.focus.length > 1} onChange={() => { buzz(6); put({ focus: on ? v.focus.filter((x) => x !== f) : [...v.focus, f], ...(f === 'Abs' && !on ? { abs: true } : {}) }); }} /><img src={db.asset(`/figure/${f.toLowerCase()}.webp`)} alt="" width="480" height="640" /><b>{f}</b></label>; })}</div> },
    { h: 'About you', p: 'Only used to work out your calories and protein. It stays on this phone.', ok: t, ui: <>
      <div className="fields">{field('age', 'Age', 'numeric')}{field('height', 'Height in cm', 'decimal')}{field('kg', 'Weight in kg', 'decimal')}</div>
      <Choice name="sex" list={[['male', 'Male'], ['female', 'Female']]} value={v.sex} onChange={(sex) => put({ sex })} />
      <h2>Your day, apart from training</h2><Choice name="activity" list={[['sit', 'Mostly sitting'], ['move', 'On my feet']]} value={v.activity} onChange={(activity) => put({ activity })} /></> },
    { h: 'Your plan', p: v.goal && GOALS[v.goal].why, ok: true, ui: <>
      <ol className="myweek">{week.map((id, i) => { const s = id && workoutInfo(id); return <li key={DAYS[i]}><small>{DAYS[i]}</small>{s ? <><Thumb id={s.items[0].id} /><b>{s.name}</b></> : <b className="sub">Rest</b>}</li>; })}</ol>
      {t && <><h2>What you eat a day</h2><dl className="tally"><div><dd className="num">{t.kcal.toLocaleString('en-US')}</dd><dt>kcal</dt></div><div><dd className="num">{t.protein}</dd><dt>g protein</dt></div></dl>{t.note && <p className="note">{t.note}</p>}</>}
      <p className="note">Nothing is fixed. On the Train page you can change any day, add or take out exercises, and make your own.</p></> },
  ], s = steps[at], end = at === steps.length - 1;
  return (
    <main className="start">
      <StageView className="demo" label="" deps={[at === 1 ? v.place : JSON.stringify([at, v.goal, at === 2 && days, v.focus])]} run={() => show(at, v, days)}><i className="steps" role="img" aria-label={`Step ${at + 1} of ${steps.length}`}>{steps.map((_, i) => <i key={i} data-on={i <= at || undefined} />)}</i></StageView>
      <div className="sheet" key={at}>
        <header><h1>{s.h}</h1><p className="sub">{s.p}</p></header>
        <section>{s.ui}</section>
        {own && at === 0 && <button className="link" onClick={() => act(() => db.standardPlan()).then((ok) => { if (ok) location.hash = '#/train'; })}>Go back to the standard plan</button>}
      </div>
      <div className="deckfoot"><button className="go wide" data-tone={end ? undefined : 'light'} disabled={!s.ok} onClick={() => { buzz(8); end ? save() : setAt(at + 1); }}>{end ? (first ? 'Start with this plan' : 'Use this plan') : 'Next'}</button>
        <div>{at > 0 ? <button className="link" onClick={() => setAt(at - 1)}><Icon n="left" size={14} />Back</button> : <span />}{first ? <button className="link" onClick={() => act(() => db.standardPlan())}>Skip, use the standard plan</button> : <a className="link" href="#/train">Cancel</a>}</div></div>
    </main>
  );
}

/** Which workout belongs to a weekday, for someone with their own plan. */
export function DayPlan({ day }) {
  const { state } = useApp(), act = useAct(), own = ownPlan(state), [making, setMaking] = useState(false); if (!own) return null;
  const now = own.week[day], mine = Object.entries(own.sessions || {}).filter(([, x]) => !x.hidden).map(([k]) => k), ready = ['push', 'pull', 'delts', 'torso', 'guns', 'arms', 'home_push', 'home_pull', 'home'], opt = (k) => <option key={k} value={k}>{workoutInfo(k).name}</option>;
  if (making) return <Make day={day} close={() => setMaking(false)} />;
  return (
    <div className="dayplan"><label>Every {FULL[day]}<select value={now || ''} onChange={(e) => act(() => db.setWeekday(day, e.target.value || null))}><option value="">Rest</option>{mine.length > 0 && <optgroup label="Your own">{mine.map(opt)}</optgroup>}<optgroup label="Gym">{ready.slice(0, 6).map(opt)}</optgroup><optgroup label="Home">{ready.slice(6).map(opt)}</optgroup></select></label>
      <div className="acts"><button className="chip" onClick={() => setMaking(true)}><Icon n="plus" size={18} /> Make my own workout</button>{mine.includes(now) && <button className="link" onClick={() => act(() => db.dropWorkout(now))}>Delete this workout</button>}</div></div>
  );
}
/** Build a workout from any exercises. */
function Make({ day, close }) {
  const act = useAct(), once = useOnce(), [name, setName] = useState(''), [items, setItems] = useState([]), [g, setG] = useState('Chest'), groups = [...GROUPS, ...['Legs', 'Cardio'].filter((x) => Object.values(EXERCISES).some((e) => e.group === x))];
  return (
    <section className="make"><Sec title="Your own workout" /><label>Name<input value={name} maxLength="40" placeholder="Like: Legs and core" onChange={(e) => setName(e.target.value)} /></label>
      <p className="note" role="status">{items.length ? `${items.length} picked: ${items.map((i) => EXERCISES[i].name).join(', ')}` : 'Tap the exercises you want, in order.'}</p>
      <Chips label="Muscle group" value={g} onChange={setG} list={groups.map((n) => [n, n])} />
      <ul className="row">{Object.entries(EXERCISES).filter(([, e]) => e.group === g).map(([id, e]) => { const on = items.includes(id); return <li key={id}><button aria-pressed={on} disabled={!on && items.length > 11} onClick={() => setItems(on ? items.filter((x) => x !== id) : [...items, id])}><Thumb id={id} /><b>{e.name}</b></button></li>; })}</ul>
      <NewExercise group={g} onMade={(k, e) => { setItems((l) => [...l, k]); setG(e.group); }} />
      <div className="acts"><button className="go small" disabled={name.trim().length < 2 || !items.length} onClick={() => once(async () => { if (await act(() => db.newWorkout({ name, items, day }))) close(); })}>Save for {FULL[day]}s</button><button className="link" onClick={close}>Cancel</button></div></section>
  );
}
/** An exercise that is not in the list: a name and what it trains. */
export function NewExercise({ session, group, onMade }) {
  const { state } = useApp(), act = useAct(), once = useOnce(), [on, setOn] = useState(false), [v, setV] = useState({ name: '', group: group || 'Legs', kind: 'kg' }); if (!ownPlan(state)) return null;
  if (!on) return <button type="button" className="link" onClick={() => { setV({ name: '', group: group || 'Legs', kind: 'kg' }); setOn(true); }}>Not in the list? Add your own exercise</button>;
  const save = () => once(async () => { const key = `own_${crypto.randomUUID().slice(0, 12)}`, e = { key, name: v.name, group: v.group, body: v.kind === 'body', time: v.kind === 'time', session }; if (await act(() => db.newExercise(e))) { setOn(false); onMade?.(key, e); } });
  return (
    <form className="newex" onSubmit={(e) => { e.preventDefault(); save(); }}><label>Exercise<input value={v.name} maxLength="40" placeholder="Like: Squat" onChange={(e) => setV({ ...v, name: e.target.value })} /></label>
      <div className="two"><label>Trains<select value={v.group} onChange={(e) => setV({ ...v, group: e.target.value })}>{[...GROUPS, 'Legs', 'Cardio'].map((n) => <option key={n}>{n}</option>)}</select></label><label>Counted in<select value={v.kind} onChange={(e) => setV({ ...v, kind: e.target.value })}><option value="kg">kg and reps</option><option value="body">Reps only</option><option value="time">Seconds</option></select></label></div>
      <div className="acts"><button className="go small" disabled={v.name.trim().length < 2}>Add it</button><button type="button" className="link" onClick={() => setOn(false)}>Cancel</button></div></form>
  );
}
