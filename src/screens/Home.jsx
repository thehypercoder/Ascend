import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useAct, useApp, useDay } from '../context.js';
import { StageView } from './Stage.jsx';
import { stage } from '../three/stage.js';
import { EXTRAS, SESSIONS, sessionFor, totalSets, minutes, sessionMuscles, AREAS } from '../data/plan.js';
import { EXERCISES, GROUPS } from '../data/exercises.js';
import { week, upNext, live, logOf, planSets, steady } from '../data/tools.js';
import { target } from '../data/progress.js';
import { word, fromBehind, shape } from '../data/body.js';
import { targets, sum, latestWeight, check } from '../data/food.js';
import { GOALS, ownPlan, focusAreas } from '../data/own.js';
import { DayPlan, NewExercise } from './Start.jsx';
import { MealPicker } from './Meals.jsx';
import { Fuel, snap } from './Food.jsx';
import { Buzz, Chips, Flex, Icon, Load, Mark, Sec, Stat, Tabs, Thumb, buzz } from './ui.jsx';
import { AI, PROFILES } from '../web.js';
import * as db from '../api.js';

export const priorities = (state) => (ownPlan(state) ? focusAreas(ownPlan(state)) : state.analyses.findLast((a) => a.usable)?.priorities || []);
const FRONT = { az: 24, pol: 86, r: 0.7, at: [0, -0.03, 1.12] }, BACK = { ...FRONT, az: 156 };
const Stats = ({ s, brief }) => <p className="stats">{!brief && <Stat value={s.items.length} unit={s.items.length === 1 ? 'exercise' : 'exercises'} />}<Stat value={totalSets(s)} unit="sets" /><Stat value={minutes(s)} unit="min" /></p>;

const long = (d) => new Date(`${d}T12:00`).toLocaleDateString('en-GB', { weekday: 'long' });
const REST = { id: 'rest', name: 'Rest day', items: [] };
const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
/** A session as a list: picture, name, weight for today, sets and reps. Supersets hang on one red line. */
function Todo({ items }) {
  const { state } = useApp();
  return <ol className="moves">{items.map((i, k) => { const e = EXERCISES[i.id], t = target(state.logs, i, e), up = i.pair && items[k - 1]?.pair === i.pair; return <li key={i.id} data-pair={i.pair ? (up ? 'last' : 'first') : undefined}><a href={`#/exercise/${i.id}`}><Thumb id={i.id} /><span><b>{e.name}</b><small>{t.kg && !e.fixed ? `${t.kg} kg, rest ` : 'Rest '}{clock(i.rest)}{i.boosted && <em> · 1 extra set</em>}{(i.swapped || i.added) && <em> · yours</em>}</small></span><strong className="num">{i.sets} × {i.reps[0]}–{i.reps[1]}{e.unit && <small> {e.unit}</small>}</strong></a></li>; })}</ol>;
}
/** Opens the workout with its sets and rest clock. Gone once it is done. */
const Go = ({ d, small }) => (d.id && !d.done ? <a className={`go ${small ? 'small' : 'wide'}`} data-tone={d.today ? 'light' : 'quiet'} href={`#/workout/${d.id}`}><Icon n="play" size={18} /> Start workout</a> : null);
/** One tap: complete, or not done. Sets you already ticked are kept. */
function DidIt({ date, session, slot, log, skipped }) {
  const { state } = useApp(), act = useAct(), a = live(state.active); if (!log && date > db.today()) return null;
  const complete = async () => { buzz(15); if (await act(() => (a?.session === session ? db.finish(logOf(a, date)) : db.quick(date, session)))) stage.pump(); };
  if (log) return <div className="state glass" data-is="done" role="status"><i><Icon n="check" size={19} /></i><span><b>Workout complete</b></span><div>{log.quick && <button className="chip" onClick={() => act(() => db.undoQuick(log.id))}>Undo</button>}<a className="chip" href="#/body">See it</a></div></div>;
  if (skipped) return <div className="state glass" data-is="no" role="status"><i><Icon n="x" size={16} /></i><span><b>Workout not done</b></span><div><button className="chip" onClick={() => act(() => db.mark(date, slot, null))}>Undo</button></div></div>;
  return <div className="didit"><button className="go" onClick={complete}><Icon n="check" size={18} />Workout complete<Buzz /></button><button className="go" data-tone="quiet" onClick={() => act(() => db.mark(date, slot, 'no'))}>Workout not done</button></div>;
}
/** Change a workout: more or fewer sets, take a lift out, add one. */
function Edit({ s }) {
  const own = ownPlan(useApp().state), act = useAct(), [on, setOn] = useState(null), items = s.items, group = EXERCISES[items[0].id].group, plan = (v) => act(() => db.changePlan({ session: s.id, ...v }));
  const home = !!SESSIONS[s.id].home, [g, setG] = useState(home ? null : GROUPS.includes(group) ? group : 'Chest'), more = Object.entries(EXERCISES).filter(([id, e]) => (own ? (e.group === g || g === null) && (!home || e.home || e.own) : !!e.home === home && (home || e.group === g)) && !items.some((i) => i.id === id));
  return (
    <div className="edit"><div className="acts"><button className="chip" aria-expanded={on === 'edit'} onClick={() => setOn(on === 'edit' ? null : 'edit')}><Icon n="sliders" size={17} /> Edit</button><button className="chip" aria-expanded={on === 'add'} onClick={() => setOn(on === 'add' ? null : 'add')}><Icon n="plus" size={15} /> Add exercise</button></div>
      {on === 'edit' && <ul className="card tune">{items.map((i) => { const sets = i.sets - (i.boosted ? 1 : 0); return <li key={i.id}><b>{EXERCISES[i.id].name}</b><span className="step"><button disabled={sets < 2} onClick={() => plan({ type: 'sets', exercise: i.id, sets: sets - 1 })} aria-label={`One set less of ${EXERCISES[i.id].name}`}><Icon n="minus" size={15} /></button><em>{sets} {sets === 1 ? 'set' : 'sets'}</em><button disabled={sets > 5} onClick={() => plan({ type: 'sets', exercise: i.id, sets: sets + 1 })} aria-label={`One set more of ${EXERCISES[i.id].name}`}><Icon n="plus" size={15} /></button></span><button className="out" disabled={items.length < 2} onClick={() => plan({ type: 'drop', exercise: i.id })} aria-label={`Take out ${EXERCISES[i.id].name}`}><Icon n="x" size={15} /></button></li>; })}</ul>}
      {on === 'add' && <div className="add">{!home && <Chips label="Muscle group" value={g} onChange={setG} list={[...GROUPS, ...(own ? extraGroups() : [])].map((n) => [n, n])} />}<ul className="row">{more.map(([id, e]) => <li key={id}><button onClick={() => plan({ type: 'add', exercise: id })}><span className="plus"><Thumb id={id} /><i><Icon n="plus" size={15} /></i></span><b>{e.name}</b></button></li>)}</ul>{!more.length && <p className="note">Every exercise here is already in this workout.</p>}<NewExercise session={s.id} group={g} /></div>}
    </div>
  );
}

/** The home session of the day: abs, every day. */
function Evening({ d, edit }) {
  const { state } = useApp(); if (!d.evening) return null;
  const s = sessionFor(d.evening, ownPlan(state) ? priorities(state) : [], state.tweaks);
  return <section className="card eve"><header><h2>{s.name} at home</h2><Stats s={s} brief />{!d.eveningDone && <a className="go small" data-tone={d.today ? 'light' : 'quiet'} href={`#/workout/${s.id}`}><Icon n="play" size={15} /> Start</a>}</header><Todo items={s.items} /><DidIt date={d.date} session={d.evening} slot="home" log={d.eveLog} skipped={d.eveSkipped} />{edit && <Edit key={s.id} s={s} />}</section>;
}
/** Monday to Sunday. Red is done, a ring is not done, and the small dot is today. */
const WeekStrip = ({ days, sel, pick }) => <ol className="week7" aria-label="Days">{days.map((x) => <li key={x.date}><button aria-pressed={x.date === sel} data-s={x.done ? 'done' : x.missed || x.skipped ? 'no' : x.id ? 'plan' : x.eveningDone ? 'done' : 'rest'} data-today={x.today || undefined} onClick={() => pick(x.date)} aria-label={`${long(x.date)}, ${x.id ? SESSIONS[x.id].name : 'rest'}${x.done ? ', done' : x.skipped ? ', not done' : x.missed ? ', missed' : ''}`}><small>{x.day}</small><i>{x.done || (!x.id && x.eveningDone) ? <Icon n="check" size={17} /> : +x.date.slice(8)}</i><Buzz /></button></li>)}</ol>;
export const Avatar = () => { const { who } = useApp(); return PROFILES ? <a className="me glass" href="#/me" aria-label={`${who}, your profile`}>{[...who][0]}</a> : null; };

export function Today() {
  const { state } = useApp(), day = db.today(), days = week(state.logs, day, 0, state), first = days.find((x) => x.today) || days[0];
  const [sel, setSel] = useDay('day', first.date), d = days.find((x) => x.date === sel) || first, pr = priorities(state), s = d.id ? sessionFor(d.id, pr, state.tweaks) : REST, behind = fromBehind(s);
  const [back, setBack] = useState(behind), t = targets(state.profile, latestWeight(state.weights)), next = upNext(state.logs, day, state), future = d.date > day, run = steady(state.logs, day, state).weeks;
  const extras = EXTRAS.map((id) => sessionFor(id, pr, state.tweaks)), eaten = sum(state.foods.filter((f) => f.date === d.date)), photo = state.photos.some((p) => p.view !== 'reference' && p.date === day);
  useEffect(() => setBack(behind), [d.id]);
  return (
    <main className="today">
      <StageView className="cover" label={d.id ? `Muscles trained in ${s.name}` : 'Your body, resting'} deps={[s.id]} run={() => stage.body({ highlight: sessionMuscles(s), growth: shape(state), view: behind ? BACK : FRONT })}>
        <Flex className="word">{word(s)}</Flex>
        <div className="cover-top"><header><p><Mark />{run > 1 ? <span><b className="num">{run}</b> <small>weeks in a row</small></span> : <span>Ascend</span>}</p><Avatar /></header><WeekStrip days={days} sel={d.date} pick={setSel} /></div>
        <button className="turn glass" onClick={() => { stage.frame(back ? FRONT : BACK); setBack(!back); }} aria-label={back ? 'Show front' : 'Show back'}><Icon n="turn" size={19} /></button>
        <div className="cover-t">
          <header>{!d.today && <p className="when">{long(d.date)}{d.missed && !d.skipped ? ', missed' : ''}</p>}<h1 className={word(s) === s.name ? 'sr' : ''}>{s.name}</h1>{d.id ? <Stats s={s} /> : <p className="sub">Muscle grows today. Eat and sleep.{next && ` Next: ${SESSIONS[next.id].name}, ${long(next.date)}.`}</p>}</header>
          {d.id && <><Go d={d} /><DidIt date={d.date} session={d.id} slot="gym" log={d.log} skipped={d.skipped} /></>}
        </div>
      </StageView>
      <div className="sheet">
        {d.id && <section><Sec title="Your exercises"><a className="more" href="#/train">Change<Icon n="right" size={14} /></a></Sec><Todo items={s.items} /></section>}
        <Evening d={d} />
        <section className="fuel"><Sec title={d.today ? 'Food today' : `Food on ${long(d.date)}`}><a className="more" href="#/food">All food<Icon n="right" size={14} /></a></Sec>{t ? !future && <Fuel t={t} eaten={eaten} small /> : <a className="nudge" href="#/food"><Icon n="target" size={28} /><b>Add your age to get your calories</b><Icon n="right" size={16} /></a>}{AI && t && !future && <label className="go wide shoot" data-tone="quiet"><input type="file" accept="image/*,.heic" onChange={snap} /><Icon n="camera" /> Photo of my meal</label>}<MealPicker date={d.date} next /></section>
        {d.today && !live(state.active) && ownPlan(state)?.place !== 'home' && <section><Sec title="No gym today?" /><div className="duo">{extras.map((x) => <a key={x.id} href={`#/workout/${x.id}`}><Thumb id={x.items[0].id} /><span><b>{x.name}</b><small>{x.items.length} exercises, {minutes(x)} min</small></span><Icon n="right" size={16} /></a>)}</div></section>}
        {AI && !photo && <a className="nudge" href="#/body/photos"><Icon n="camera" size={28} /><b>Photos to track your body</b><Icon n="right" size={16} /></a>}
      </div>
    </main>
  );
}

const WHY = [['stack', 'Heavy and light', 'Chest and back get a low-rep day and a higher-rep day, like David Laid\'s 6-day split'], ['link', 'Arm supersets', 'Curls and triceps back to back, the way Rich Piana trained arms, with far fewer sets so you recover'], ['up', 'Triceps overhead', 'They grew about 1.4 times as much as with arms down in a 2022 study'], ['flame', 'Just enough food', 'In trained lifters a big surplus mostly added fat, so you eat close to what you burn']];
const RULES = [['flame', 'Push hard', 'Stop 1 to 2 reps before failure'], ['up', 'Add weight', 'When every set hits the top number'], ['bed', 'Worn out?', 'Skip push-ups and rows at home first, not the gym'], ['info', 'Sharp pain?', 'Stop and swap the lift']];
const extraGroups = () => ['Legs', 'Cardio'].filter((g) => Object.values(EXERCISES).some((e) => e.group === g));
/** Why someone's own plan looks the way it does. */
function whyOwn(o) {
  const n = o.week.filter(Boolean).length;
  return [['target', GOALS[o.goal].name, GOALS[o.goal].why], ['calendar', `${n} ${n === 1 ? 'day' : 'days'} a week`, n > 3 ? 'Each day has its own muscles, so the rest recovers' : 'Bigger days that cover more, so you miss as little as possible'],
    o.focus.length ? ['up', `More ${o.focus.join(' and ').toLowerCase()}`, 'One extra set on the lifts that train it'] : ['stack', 'Everything evenly', 'No muscle gets extra sets'], o.level === 'new' ? ['info', 'Room to learn', 'At most 3 sets each while the moves are new'] : ['flame', 'Full sets', 'You have trained before, so you can handle the work']];
}
export const figure = (name) => db.asset(`/figure/${name === 'Train' ? 'torso' : name.toLowerCase()}.webp`);
export const Head = ({ title, children }) => <header className="head"><div><h1>{title}</h1><Avatar /></div>{children}</header>;
const TrainHead = ({ tab }) => <Head title="Train"><Tabs base="train" at={tab} label="Train" list={[['', 'My plan'], ['exercises', 'Exercises']]} /></Head>;
export function Train({ tab }) {
  const { state, setState, setError } = useApp(), day = db.today(), weeks = [week(state.logs, day, 0, state), week(state.logs, day, 1, state)], all = weeks.flat(), up = upNext(state.logs, day, state) || all[0];
  const [sel, setSel] = useDay('train', up.date), d = all.find((x) => x.date === sel) || up, pr = priorities(state), s = d.id ? sessionFor(d.id, pr, state.tweaks) : REST;
  const changed = Object.values(state.tweaks).some((t) => Object.keys(t.swap || {}).length || Object.keys(t.sets || {}).length || t.add?.length || t.drop?.length);
  const own = ownPlan(state), here = useRef(null); useLayoutEffect(() => { const el = here.current, x = (n) => n.getBoundingClientRect().left; if (el) el.parentNode.scrollLeft += x(el) - x(el.parentNode) - 20; }, [tab]);
  if (tab === 'exercises') return <main className="page"><TrainHead tab={tab} /><Library /></main>;
  return (
    <main className="page">
      <TrainHead tab={tab} />
      <ol className="posters">{all.map((x, k) => { const p = x.id ? { ...SESSIONS[x.id], id: x.id } : REST; return <li key={x.date} ref={x.date === up.date ? here : null} data-week={k === 7 ? 'Next week' : undefined}><button aria-pressed={x.date === d.date} data-s={x.done ? 'done' : x.missed || x.skipped ? 'no' : undefined} onClick={() => setSel(x.date)} aria-label={`${long(x.date)}, ${p.name}${x.done ? ', done' : x.skipped ? ', not done' : x.missed ? ', missed' : ''}`}><img src={figure(word(p))} alt="" width="480" height="640" /><small data-today={x.today || undefined}>{x.today ? 'Today' : x.day}</small>{x.done && <i><Icon n="check" size={14} /></i>}<b>{word(p)}</b></button></li>; })}</ol>
      <section className="picked"><Sec title={s.name} sub={d.id ? <Stats s={s} brief /> : 'Muscle grows today. Eat and sleep.'}><Go d={d} small /></Sec>{own && <DayPlan key={d.day} day={['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(d.day)} />}{d.id && <><Todo items={s.items} /><DidIt date={d.date} session={d.id} slot="gym" log={d.log} skipped={d.skipped} /><Edit key={s.id} s={s} /></>}</section>
      <Evening d={d} edit />
      <section><Sec title="Sets a week" sub="The lit part is where most people grow best" /><Load rows={planSets(pr, state.tweaks)} />{pr.length > 0 && <p className="note">Extra sets for {own ? `${own.focus.join(' and ').toLowerCase()}, as you chose` : `${pr.slice(0, 2).map((a) => AREAS[a].name.toLowerCase()).join(' and ')}, from your last analysis`}.</p>}</section>
      <section><Sec title="Why this plan" /><ul className="whys">{(own ? whyOwn(own) : WHY).map(([i, b, x]) => <li key={b} className="card"><Icon n={i} size={26} /><b>{b}</b><p>{x}</p></li>)}</ul>{own && <a className="go small" data-tone="quiet" href="#/start">Change my goal and plan</a>}</section>
      <section><Sec title="Four rules" /><ul className="rules">{RULES.map(([i, b, x]) => <li key={b}><Icon n={i} size={24} /><b>{b}</b><small>{x}</small></li>)}</ul>{(AI || changed) && <div className="acts">{AI && <a className="chip" href="#/coach">Change the plan with the coach</a>}{changed && <button className="chip" onClick={() => db.resetPlan().then(setState, (e) => setError(e.message))}><Icon n="undo" size={16} /> Undo my changes</button>}</div>}</section>
    </main>
  );
}

function Library() {
  const [g, setG] = useState('All'), [q, setQ] = useState(''), said = q.trim().toLowerCase(), all = Object.entries(EXERCISES), mine = all.some(([, e]) => e.own);
  const list = all.filter(([, e]) => (said ? `${e.name} ${e.group}`.toLowerCase().includes(said) : g === 'All' || (g === 'Home' ? e.home : g === 'Mine' ? e.own : e.group === g && !e.home)));
  const pics = { All: 'torso', Mine: 'home' };
  return (
    <><label className="find"><Icon n="search" size={19} /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find an exercise" aria-label="Find an exercise" enterKeyHint="search" /></label>
      {!said && <ul className="muscles">{['All', ...GROUPS, 'Home', ...(mine ? ['Mine'] : [])].map((n) => <li key={n}><button aria-pressed={n === g} onClick={() => setG(n)}><img src={figure(pics[n] || n)} alt="" width="480" height="640" /><b>{n}</b></button></li>)}</ul>}
      <ul className="grid">{list.map(([id, e]) => <li key={id}><a href={`#/exercise/${id}`}><Thumb id={id} /><b>{e.name}</b><small>{e.home ? 'At home' : e.group}</small></a></li>)}</ul>
      {!list.length && <p className="note">No exercise with that name.</p>}<NewExercise onMade={() => { setQ(''); setG('Mine'); }} /></>
  );
}
