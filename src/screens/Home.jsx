import React, { useEffect, useRef, useState } from 'react';
import { useAct, useApp, useDay } from '../context.js';
import { StageView } from './Stage.jsx';
import { stage } from '../three/stage.js';
import { EXTRAS, SESSIONS, sessionFor, totalSets, minutes, sessionMuscles, weeklySets, AREAS, DAYS, dayNumber } from '../data/plan.js';
import { EXERCISES, GROUPS } from '../data/exercises.js';
import { week, upNext, live, logOf } from '../data/tools.js';
import { targets, sum, latestWeight, check } from '../data/food.js';
import { GOALS, ownPlan, focusAreas } from '../data/own.js';
import { DayPlan, NewExercise } from './Start.jsx';
import { MealPicker } from './Meals.jsx';
import { Rings, snap } from './Food.jsx';
import { Icon, Stat, Tabs, Thumb, Seg } from './ui.jsx';
import { AI } from '../web.js';
import * as db from '../api.js';

export const priorities = (state) => (ownPlan(state) ? focusAreas(ownPlan(state)) : state.analyses.findLast((a) => a.usable)?.priorities || []);
const FRONT = { az: 24, pol: 85, r: 0.68, at: [0, -0.03, 1.19] }, BACK = { ...FRONT, az: 156 };
const Stats = ({ s }) => <p className="stats"><Stat icon="dumbbell" value={s.items.length} label={`${s.items.length} exercises`} /><Stat icon="stack" value={totalSets(s)} unit="sets" /><Stat icon="clock" value={minutes(s)} unit="min" /></p>;

const long = (d) => new Date(`${d}T12:00`).toLocaleDateString('en-GB', { weekday: 'long' });
const REST = { id: 'rest', name: 'Rest day', items: [] };
const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
/** A session as a list: picture, name, sets and reps. */
const Todo = ({ items }) => <ol className="todo">{items.map((i) => <li key={i.id}><a href={`#/exercise/${i.id}`}><Thumb id={i.id} /><span><b>{EXERCISES[i.id].name}</b><small>Rest {clock(i.rest)}{i.boosted && <em> +1 set</em>}{(i.swapped || i.added) && <em> yours</em>}{i.pair && <em className="pair"> Superset</em>}</small></span><strong>{i.sets} × {i.reps[0]}–{i.reps[1]}{EXERCISES[i.id].unit || ''}</strong></a></li>)}</ol>;
/** Opens the workout with its sets and rest clock. Gone once it is done. */
function Go({ d, small }) {
  return d.id && !d.done ? <a className={`go${small ? ' small' : ''}`} data-quiet={!d.today || undefined} href={`#/workout/${d.id}`}>Start workout</a> : null;
}
/** Under every workout: complete, or not done. Sets you already ticked are kept. */
function DidIt({ date, session, slot, log, skipped }) {
  const { state } = useApp(), act = useAct(), a = live(state.active); if (!log && date > db.today()) return null;
  const complete = () => act(() => (a?.session === session ? db.finish(logOf(a, date)) : db.quick(date, session)));
  if (log) return <div className="finish" data-is="done" role="status"><b><Icon n="check" size={24} /> Workout complete</b><span><a className="link" href="#/body">See it</a>{log.quick && <button className="link" onClick={() => act(() => db.undoQuick(log.id))}>Undo</button>}</span></div>;
  if (skipped) return <div className="finish" data-is="no" role="status"><b>Workout not done</b><button className="link" onClick={() => act(() => db.mark(date, slot, null))}>Undo</button></div>;
  return <div className="finish"><h3>Did you complete the workout?</h3><button className="go wide" onClick={complete}><Icon n="check" size={22} /> Workout complete</button><button className="go wide" data-quiet onClick={() => act(() => db.mark(date, slot, 'no'))}>Workout not done</button></div>;
}
/** Change a workout: more or fewer sets, take a lift out, add one. */
function Edit({ s }) {
  const own = ownPlan(useApp().state), act = useAct(), [on, setOn] = useState(null), items = s.items, group = EXERCISES[items[0].id].group, plan = (v) => act(() => db.changePlan({ session: s.id, ...v }));
  const home = !!SESSIONS[s.id].home, [g, setG] = useState(home ? null : GROUPS.includes(group) ? group : 'Chest'), more = Object.entries(EXERCISES).filter(([id, e]) => (own ? (e.group === g || g === null) && (!home || e.home || e.own) : !!e.home === home && (home || e.group === g)) && !items.some((i) => i.id === id));
  return (
    <div className="edit"><div className="acts"><button className="chip" aria-expanded={on === 'edit'} onClick={() => setOn(on === 'edit' ? null : 'edit')}><Icon n="pen" size={18} /> Edit</button><button className="chip" aria-expanded={on === 'add'} onClick={() => setOn(on === 'add' ? null : 'add')}><Icon n="plus" size={18} /> Add exercise</button></div>
      {on === 'edit' && <ul>{items.map((i) => { const sets = i.sets - (i.boosted ? 1 : 0); return <li key={i.id}><b>{EXERCISES[i.id].name}</b><span><button disabled={sets < 2} onClick={() => plan({ type: 'sets', exercise: i.id, sets: sets - 1 })} aria-label={`One set less of ${EXERCISES[i.id].name}`}>−</button><em>{sets} sets</em><button disabled={sets > 5} onClick={() => plan({ type: 'sets', exercise: i.id, sets: sets + 1 })} aria-label={`One set more of ${EXERCISES[i.id].name}`}>+</button><button disabled={items.length < 2} onClick={() => plan({ type: 'drop', exercise: i.id })} aria-label={`Take out ${EXERCISES[i.id].name}`}>×</button></span></li>; })}</ul>}
      {on === 'add' && <>{!home && <Seg label="Muscle group" value={g} onChange={setG} list={[...GROUPS, ...(own ? extraGroups() : [])].map((n) => [n, n])} />}<ul className="strip">{more.map(([id, e]) => <li key={id}><button onClick={() => plan({ type: 'add', exercise: id })}><Thumb id={id} /><b>{e.name}</b></button></li>)}</ul>{!more.length && <p className="note">Every exercise here is already in this workout.</p>}<NewExercise session={s.id} group={g} /></>}
    </div>
  );
}

/** The home session of the day: abs, every day. */
function Evening({ d, edit }) {
  const { state } = useApp(); if (!d.evening) return null;
  const s = sessionFor(d.evening, ownPlan(state) ? priorities(state) : [], state.tweaks);
  return <section className="eve"><div className="picked-h"><h2>{d.eveningDone && <Icon n="check" size={24} />}{s.name} at home</h2><Stats s={s} />{!d.eveningDone && <a className="go small" data-quiet href={`#/workout/${s.id}`}>Start</a>}</div><Todo items={s.items} /><DidIt date={d.date} session={d.evening} slot="home" log={d.eveLog} skipped={d.eveSkipped} />{edit && <Edit key={s.id} s={s} />}</section>;
}

export function Today() {
  const { state } = useApp(), day = db.today(), days = week(state.logs, day, 0, state), first = days.find((x) => x.today) || days[0];
  const [sel, setSel] = useDay('day', first.date), d = days.find((x) => x.date === sel) || first, a = live(state.active);
  const [back, setBack] = useState(false), pr = priorities(state);
  const s = d.id ? sessionFor(d.id, pr, state.tweaks) : REST, t = targets(state.profile, latestWeight(state.weights)), next = upNext(state.logs, day, state);
  const extras = EXTRAS.map((id) => sessionFor(id, pr, state.tweaks)), eaten = sum(state.foods.filter((f) => f.date === d.date)), future = d.date > day, n = dayNumber(d.date, state.began);
  const photo = state.photos.some((p) => p.view !== 'reference' && p.date === day);
  useEffect(() => setBack(['pull', 'torso', 'home_pull'].includes(d.id)), [d.id]);
  return (
    <main className="today">
      <StageView className="hero" label={d.id ? `Muscles trained in ${s.name}` : 'Your body, resting'} deps={[s.id]} run={() => stage.body({ highlight: sessionMuscles(s), view: ['pull', 'torso', 'home_pull'].includes(d.id) ? BACK : FRONT })}>
        <ol className="week" aria-label="Days">{days.map((x) => <li key={x.date}><button aria-pressed={x.date === d.date} data-done={x.done || undefined} data-missed={(x.missed && !x.skipped) || undefined} data-skipped={x.skipped || undefined} data-today={x.today || undefined} onClick={() => setSel(x.date)} aria-label={`${long(x.date)}, ${x.id ? SESSIONS[x.id].name : 'rest'}${x.done ? ', done' : x.skipped ? ', not done' : x.missed ? ', missed' : ''}`}><span>{x.day}</span><b>{x.id ? SESSIONS[x.id].short : 'Rest'}</b><i>{x.done && <Icon n="check" size={13} />}</i></button></li>)}</ol>
        <button className="turn" onClick={() => { stage.frame(back ? FRONT : BACK); setBack(!back); }} aria-label={back ? 'Show front' : 'Show back'}><Icon n="swap" /></button>
        <div className="hero-t"><p className="when">{n > 0 && n <= DAYS && `Day ${n} of ${DAYS} · `}{d.today ? 'Today' : long(d.date)}{d.done ? ', done' : d.skipped ? ', not done' : d.missed ? ', missed' : ''}</p><h1>{s.name}</h1>{d.id ? <Stats s={s} /> : <p>Muscle grows today. Eat and sleep.{next && ` Next: ${SESSIONS[next.id].name}, ${long(next.date)}.`}</p>}<Go d={d} /></div>
      </StageView>
      <section className="lead">
        {d.id && <section className="gym"><Todo items={s.items} /><DidIt date={d.date} session={d.id} slot="gym" log={d.log} skipped={d.skipped} /></section>}
        <Evening d={d} />
        <section className="fuel"><h2><a href="#/food">Food {d.today ? 'today' : `on ${long(d.date)}`}</a></h2>{t ? !future && <><Rings t={t} eaten={eaten} /><p className="check" data-s={check(t, eaten).state}>{check(t, eaten).text}</p>{AI && <label className="go wide shoot"><input type="file" accept="image/*,.heic" onChange={snap} /><Icon n="camera" /> Photo of my meal</label>}</> : <a className="nudge" href="#/food"><Icon n="target" size={28} /><b>Add your age to get your calories</b></a>}<MealPicker date={d.date} /></section>
        {d.today && !a && ownPlan(state)?.place !== 'home' && <section><h2>No gym today?</h2><div className="duo">{extras.map((x) => <a key={x.id} href={`#/workout/${x.id}`}><Thumb id={x.items[0].id} /><span><b>{x.name}</b><small>{minutes(x)} min</small></span></a>)}</div></section>}
        {AI && !photo && <a className="nudge" href="#/body/photos"><Icon n="camera" size={28} /><b>Photos to track your body</b></a>}
      </section>
    </main>
  );
}

const WHY = [['stack', 'Heavy and light', 'Chest and back get a low-rep day and a higher-rep day, like David Laid\'s 6-day split'], ['swap', 'Arm supersets', 'Curls and triceps back to back, the way Rich Piana trained arms, with far fewer sets so you recover'], ['up', 'Triceps overhead', 'They grew about 1.4 times as much as with arms down in a 2022 study'], ['flame', 'Just enough food', 'In trained lifters a big surplus mostly added fat, so you eat close to what you burn']];
const RULES = [['flame', 'Push hard', 'Stop 1 to 2 reps before failure'], ['up', 'Add weight', 'When every set hits the top number'], ['bed', 'Worn out?', 'Skip push-ups and rows at home first, not the gym'], ['info', 'Sharp pain?', 'Stop and swap the lift']];
const extraGroups = () => ['Legs', 'Cardio'].filter((g) => Object.values(EXERCISES).some((e) => e.group === g));
/** Why someone's own plan looks the way it does. */
function whyOwn(o) {
  const n = o.week.filter(Boolean).length;
  return [['target', GOALS[o.goal].name, GOALS[o.goal].why], ['calendar', `${n} ${n === 1 ? 'day' : 'days'} a week`, n > 3 ? 'Each day has its own muscles, so the rest recovers' : 'Bigger days that cover more, so you miss as little as possible'],
    o.focus.length ? ['up', `More ${o.focus.join(' and ').toLowerCase()}`, 'One extra set on the lifts that train it'] : ['stack', 'Everything evenly', 'No muscle gets extra sets'], o.level === 'new' ? ['info', 'Room to learn', 'At most 3 sets each while the moves are new'] : ['flame', 'Full sets', 'You have trained before, so you can handle the work']];
}
export function Train({ tab }) {
  const { state, setState, setError } = useApp();
  const day = db.today(), weeks = [week(state.logs, day, 0, state), week(state.logs, day, 1, state)], all = weeks.flat(), up = upNext(state.logs, day, state) || all[0];
  const [sel, setSel] = useDay('train', up.date), d = all.find((x) => x.date === sel) || up, pr = priorities(state), s = d.id ? sessionFor(d.id, pr, state.tweaks) : REST, w = weeklySets(pr, state.tweaks), max = Math.max(...Object.values(w));
  const changed = Object.values(state.tweaks).some((t) => Object.keys(t.swap || {}).length || Object.keys(t.sets || {}).length || t.add?.length || t.drop?.length);
  const own = ownPlan(state), next = useRef(null); useEffect(() => { const el = next.current; if (el) el.parentNode.scrollLeft = el.offsetLeft - 20; }, [tab]);
  const head = <header className="head"><h1>Train</h1><Tabs base="train" at={tab} label="Train" list={[['', 'Plan'], ['exercises', 'Exercises']]} /></header>;
  if (tab === 'exercises') return <main className="page">{head}<Library /></main>;
  return (
    <main className="page">
      {head}
      {weeks.map((list, k) => <section className="wk" key={k}><h2>{k ? 'Next week' : day < list[0].date ? 'Week 1' : 'This week'}</h2><ol className="cycle">{list.map((x) => <li key={x.date} ref={x === up || x.date === up.date ? next : null}><button aria-pressed={x.date === d.date} data-state={x.done ? 'done' : x.missed ? 'missed' : 'later'} onClick={() => setSel(x.date)}>{x.id && <Thumb id={SESSIONS[x.id].items[0].id} />}<b>{x.id ? SESSIONS[x.id].name : 'Rest'}</b>{x.done && <Icon n="check" size={18} />}<small data-today={x.today || undefined}>{x.day}</small></button></li>)}</ol></section>)}
      <section className="picked"><div className="picked-h"><h2>{s.name}</h2>{d.id ? <Stats s={s} /> : <p className="sub">Muscle grows today. Eat and sleep.</p>}<Go d={d} small /></div>{own && <DayPlan key={d.day} day={['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(d.day)} />}{d.id && <><Todo items={s.items} /><DidIt date={d.date} session={d.id} slot="gym" log={d.log} skipped={d.skipped} /><Edit key={s.id} s={s} /></>}<Evening d={d} edit /></section>
      <section className="why"><h2>Why this plan</h2><ul className="rules">{(own ? whyOwn(own) : WHY).map(([i, b, x]) => <li key={b}><Icon n={i} size={26} /><b>{b}</b><small>{x}</small></li>)}</ul>{own && <a className="chip" href="#/start">Change my goal and plan</a>}</section>
      <div className="split even">
        <section><h2>Sets a week</h2><dl className="bars">{Object.entries(w).sort((a, b) => b[1] - a[1]).map(([g, n]) => <div key={g}><dt>{g}</dt><dd><i style={{ width: `${(n / max) * 100}%` }} data-g={g} /><span>{Number.isInteger(n) ? n : n.toFixed(1)}</span></dd></div>)}</dl>{pr.length > 0 && <p className="note">Extra sets for {own ? `${own.focus.join(' and ').toLowerCase()}, as you chose` : `${pr.slice(0, 2).map((a) => AREAS[a].name.toLowerCase()).join(' and ')}, from your last analysis`}.</p>}</section>
        <section><h2>Rules</h2><ul className="rules">{RULES.map(([i, b, x]) => <li key={b}><Icon n={i} size={26} /><b>{b}</b><small>{x}</small></li>)}</ul><div className="acts">{AI && <a className="chip" href="#/coach">Change the plan with the coach</a>}{changed && <button className="link" onClick={() => db.resetPlan().then(setState, (e) => setError(e.message))}>Undo my changes</button>}</div></section>
      </div>
    </main>
  );
}

function Library() {
  const [g, setG] = useState('All'), list = Object.entries(EXERCISES).filter(([, e]) => g === 'All' || (g === 'Home' ? e.home : g === 'Mine' ? e.own : e.group === g && !e.home)), mine = Object.values(EXERCISES).some((e) => e.own);
  return <><Seg label="Muscle group" value={g} onChange={setG} list={['All', ...GROUPS, 'Home', ...(mine ? ['Mine'] : [])].map((n) => [n, n])} /><NewExercise onMade={() => setG('Mine')} /><ul className="grid">{list.map(([id, e]) => <li key={id}><a href={`#/exercise/${id}`}><Thumb id={id} /><b>{e.name}</b></a></li>)}</ul></>;
}
