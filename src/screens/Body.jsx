import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../context.js';
import { Icon, Ring, Spark, Tabs, Thumb } from './ui.jsx';
import { show } from './Exercises.jsx';
import { EXERCISES } from '../data/exercises.js';
import { history } from '../data/progress.js';
import { areaSets, calendar, topSet, diary, lines, doneSets, week } from '../data/tools.js';
import { StageView } from './Stage.jsx';
import { stage } from '../three/stage.js';
import { AREAS, DEFAULT_GOAL, SESSIONS } from '../data/plan.js';
import { GOALS, ownPlan } from '../data/own.js';
import { NATIVE } from '../native.js';
import { WEB, AI, PROFILES, backup, readBackup, restore, hasKey, forgetKey, logOut } from '../web.js';
import { LOOK } from '../data/prompts.js';
import * as db from '../api.js';

const VIEWS = ['front', 'side', 'back', 'abs', 'arms'], NAMES = { abs: 'Abs close-up', arms: 'Arms flexed' }, cap = (s) => NAMES[s] || s[0].toUpperCase() + s.slice(1);
const FRONT = { az: 22, pol: 85, r: 0.8, at: [0, -0.03, 0.86] };

export function Body({ tab }) {
  const { state } = useApp();
  if (!AI) return <main className="page physique"><header className="head"><h1>Progress</h1></header><Progress state={state} /></main>;
  return <main className="page physique"><header className="head"><h1>Body</h1><Tabs base="body" at={tab} label="Body" list={[['', 'Goal'], ['photos', 'Photos'], ['progress', 'Progress']]} /></header>{tab === 'photos' ? <Photos /> : tab === 'progress' ? <Progress state={state} /> : <><Goal a={state.analyses.findLast((x) => x.usable)} /><Refs /><footer className="credit">3D body adapted from <a href="https://github.com/cadenburleson/fitnit-anatomy">Fitnit Anatomy by Caden Burleson</a> (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>). BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International.</footer></>}</main>;
}
function usePhotos() {
  const { state, setState, setError } = useApp(), [busy, setBusy] = useState(null);
  const act = async (name, fn) => { setBusy(name); try { setState(await fn()); } catch (e) { setError(e.message); } setBusy(null); };
  const add = (view, date) => (e) => { const files = [...e.target.files]; e.target.value = ''; if (files.length) act(view, async () => { let s; for (const f of files) s = await db.addPhoto(f, view, date); return s; }); };
  const mine = state.photos.filter((p) => p.view !== 'reference'), refs = state.photos.filter((p) => p.view === 'reference'), a = state.analyses.at(-1);
  return { busy, act, add, mine, refs, a, newRefs: refs.some((r) => !a?.refs?.includes(r.id)), drop: (p) => act('remove', () => db.removePhoto(p.id)) };
}
/** A photo with a remove button that asks once. */
function Shot({ p, alt, drop, busy }) {
  const [sure, setSure] = useState(false);
  return <><img src={db.photoUrl(p)} alt={alt} />{sure ? <span className="sure"><button className="go small" disabled={!!busy} onClick={() => drop(p)}>Delete</button><button className="chip" onClick={() => setSure(false)}>Keep</button></span> : <button className="x" onClick={() => setSure(true)} disabled={!!busy} aria-label={`Delete photo: ${alt}`}>×</button>}</>;
}
function Refs() {
  const { busy, act, add, mine, refs, newRefs, drop } = usePhotos();
  return (
    <section>
      <h2>The look you want</h2>
      <div className="refs">{refs.map((p) => <div className="shot" key={p.id}><Shot p={p} alt="Reference physique" drop={drop} busy={busy} /></div>)}<div className="shot"><label><input type="file" accept="image/*,.heic" multiple onChange={add('reference', db.today())} disabled={!!busy} /><Icon n="plus" size={34} /><b>{busy === 'reference' ? 'Adding…' : 'Add photo'}</b></label></div></div>
      {refs.length > 0 && newRefs && <button className="go" disabled={!!busy} onClick={() => act('analyse', db.analyse)}>{busy === 'analyse' ? 'Studying the look…' : mine.length ? 'Compare me with this' : 'Set my goal from this'}</button>}
    </section>
  );
}
function Photos() {
  const { busy, act, add, mine, a, drop } = usePhotos(), [date, setDate] = useState(db.today());
  const fresh = a && mine.length > 0 && a.photos.includes(mine.at(-1).id), { state } = useApp(), seen = scored(state);
  return (
    <>
      <section className="first">
        <label className="date"><Icon n="calendar" /><input type="date" value={date} max={db.today()} aria-label="Date taken" onChange={(e) => e.target.value && setDate(e.target.value)} /></label>
        <div className="shots">{VIEWS.map((v) => { const p = mine.findLast((x) => x.view === v && x.date === date); return <div className="shot" key={v}>{p ? <Shot key={p.id} p={p} alt={`${cap(v)}, ${db.nice(p.date)}`} drop={drop} busy={busy} /> : <label><input type="file" accept="image/*,.heic" onChange={add(v, date)} disabled={!!busy} />{NAMES[v] ? <Icon n="camera" size={34} /> : <svg viewBox="0 0 80 160" aria-hidden="true"><Outline v={v} /></svg>}<b>{busy === v ? 'Adding…' : cap(v)}</b></label>}</div>; })}</div>
        <button className="go" disabled={!mine.length || !!busy} onClick={() => act('analyse', db.analyse)}>{busy === 'analyse' ? 'Studying every muscle…' : 'Analyse me'}</button>
        <p className="note">{fresh ? 'Up to date. ' : ''}Once a week is enough. Same spot, same light, relaxed. {NATIVE || WEB ? 'Saved on this phone.' : db.PHONE ? 'Saved privately in your Claude account.' : 'Saved on this Mac.'} Claude looks at them only when you press analyse.</p>
      </section>
      {a && a.photos.length > 0 && <Report a={a} before={seen.findLast((x) => x.id !== a.id && x.date < a.date)} />}
      <Days photos={mine} />
      <Compare photos={mine} />
    </>
  );
}

const HEAT = { az: 24, pol: 85, r: 0.9, at: [0, -0.03, 0.88] };
function Progress({ state }) {
  const [back, setBack] = useState(false), sets = areaSets(state.logs), cal = calendar(state.logs, db.today()), kg = state.weights.slice(-60);
  const lit = (lo, hi) => Object.entries(sets).filter(([, n]) => n >= lo && n < hi).flatMap(([a]) => AREAS[a].muscles);
  const lifts = [...new Set(state.logs.toReversed().flatMap((l) => Object.keys(l.sets)))].filter((id) => EXERCISES[id]).map((id) => ({ id, h: history(state.logs, id).filter((x) => x.v > 0) })).filter((x) => x.h.length).slice(0, 12);
  return (
    <>
      <section className="goal first">
        <StageView className="goal-stage" label="Muscles trained in the last 7 days" deps={[state.logs.length]} run={() => stage.body({ highlight: { primary: lit(8, 1e9), secondary: lit(1, 8) }, view: back ? { ...HEAT, az: 156 } : HEAT })}><button className="turn" onClick={() => { stage.frame(back ? HEAT : { ...HEAT, az: 156 }); setBack(!back); }} aria-label={back ? 'Show front' : 'Show back'}><Icon n="swap" /></button></StageView>
        <div className="goal-t"><h2>Last 7 days</h2><dl className="bars">{Object.entries(sets).sort((a, b) => b[1] - a[1]).map(([a, n]) => <div key={a}><dt>{AREAS[a].name}</dt><dd><i data-g={n < 8 ? 'low' : undefined} style={{ width: `${Math.min(100, n * 5)}%` }} /><span>{Math.round(n)}</span></dd></div>)}</dl><p className="legend"><i className="k1" />8+ sets<i className="k2" />1 to 7</p></div>
      </section>
      <Diary state={state} />
      {AI && <FromPhotos state={state} />}
      <section><h2>Training days</h2><ol className="cal" aria-label={`${cal.filter((d) => d.sets).length} training days in 14 weeks`}>{cal.map((d) => <li key={d.date} title={`${db.nice(d.date)}: ${d.sets} sets`} data-l={d.future ? 'x' : !d.sets ? 0 : d.sets < 12 ? 1 : d.sets < 20 ? 2 : 3} />)}</ol></section>
      <section><h2>Weight{kg.length > 0 && <small> {kg.at(-1).kg} kg</small>}</h2>{kg.length > 1 ? <Spark points={kg.map((p) => ({ x: Date.parse(p.date), y: p.kg }))} h={110} dots label={`Weight from ${kg[0].kg} to ${kg.at(-1).kg} kg`} /> : <a className="chip" href="#/food">Log your weight</a>}</section>
      <section><h2>Strength</h2>{lifts.length ? <ul className="lifts">{lifts.map(({ id, h }) => { const up = Math.round((h.at(-1).v / h[0].v - 1) * 100); return <li key={id}><a href={`#/exercise/${id}`}><Thumb id={id} /><span><b>{EXERCISES[id].name}</b><small>{show(topSet(h.at(-1).sets), EXERCISES[id])}{h.length > 1 && <em data-up={up > 0 || undefined}> {up > 0 ? '+' : ''}{up}%</em>}</small></span><Spark points={h.slice(-20).map((x) => ({ x: Date.parse(x.date), y: x.v }))} h={46} w={92} label={`${EXERCISES[id].name} over time`} /></a></li>; })}</ul> : <a className="nudge" href="#/workout"><Icon n="dumbbell" size={28} /><b>Finish a workout to start your charts</b></a>}</section>
      {PROFILES && <Profile />}
      {WEB && <Backup />}
    </>
  );
}

/** The public version keeps everything in this app only, so it can be saved to a file and put back. */
/** Day by day: which workouts you did, and every exercise in them. */
function Diary({ state }) {
  const own = ownPlan(state), [more, setMore] = useState(false), all = diary(state.logs, state.marks), w = week(state.logs, db.today(), 0, state), gym = w.filter((d) => d.id), show = more ? all : all.slice(0, 7);
  const name = (d) => new Date(`${d}T12:00`).toLocaleDateString('en-GB', { weekday: 'long' });
  return (
    <section className="diary"><h2>What you did</h2>
      <ol className="weekbar" aria-label={`${gym.filter((d) => d.done).length} of ${gym.length} gym workouts this week`}>{w.map((d) => <li key={d.date} data-s={d.done || (!d.id && d.eveningDone) ? 'done' : d.skipped || d.missed ? 'no' : undefined}><i>{(d.done || (!d.id && d.eveningDone)) && <Icon n="check" size={16} />}</i><small>{d.day}</small></li>)}</ol>
      <p><b>{gym.filter((d) => d.done).length} of {gym.length}</b> {own ? '' : 'gym '}workouts this week{w.some((d) => d.evening) && <>, <b>{w.filter((d) => d.eveningDone).length} of 7</b> at home</>}</p>
      {!all.length && <p className="note">Tap "Workout complete" on Today, and it shows up here with every exercise.</p>}
      {show.map((d, k) => <article key={d.date}><h3>{name(d.date)} <small>{db.nice(d.date)}</small></h3>
        {d.logs.map((l) => <details key={l.id} open={k === 0 || undefined}><summary><Icon n="check" size={20} /><span><b>{SESSIONS[l.session]?.name || 'Workout'}</b><small>{doneSets(l)} {doneSets(l) === 1 ? 'set' : 'sets'} · {l.minutes} min{l.quick ? ' · as planned' : ''}</small></span></summary><ul>{lines(l).map((x) => <li key={x.id}><Thumb id={x.id} /><b>{EXERCISES[x.id].name}</b><span>{x.text}</span></li>)}</ul></details>)}
        {d.not.map((x) => <p className="notdone" key={x}>{x === 'gym' ? (own ? 'Workout' : 'Gym workout') : 'Home workout'} not done</p>)}</article>)}
      {all.length > 7 && <button className="chip" onClick={() => setMore(!more)}>{more ? 'Show less' : `Show all ${all.length} days`}</button>}
    </section>
  );
}
function Profile() {
  const { who, state } = useApp(), own = ownPlan(state), [sure, setSure] = useState(false);
  return <section className="profile"><h2>{who}</h2><p className="note">Your own profile. Other people on this phone have their own, and none of it mixes.</p>{own && <p>{GOALS[own.goal].name}, {own.week.filter(Boolean).length} {own.week.filter(Boolean).length === 1 ? 'day' : 'days'} a week.</p>}<div className="acts"><a className="chip" href="#/start">{own ? 'Change my goal and plan' : 'Make my own plan'}</a><a className="chip" href="#/food">My food target</a>{sure ? <><button className="go small" onClick={logOut}>Log out</button><button className="chip" onClick={() => setSure(false)}>Stay</button></> : <button className="chip" onClick={() => setSure(true)}>Log out or switch</button>}</div>{sure && <p className="note">You need your password to get back in.</p>}</section>;
}
function Backup() {
  const { setError } = useApp(), [file, setFile] = useState(null), [found, setFound] = useState(null), [key, setKey] = useState(false), [busy, setBusy] = useState(false);
  useEffect(() => { hasKey().then(setKey, () => {}); }, []);
  const run = (fn) => async (e) => { setBusy(true); try { await fn(e); } catch (x) { if (x.name !== 'AbortError') setError(x.message); } setBusy(false); };
  // Sharing needs a fresh tap, and a big backup takes a moment, so it is made first and saved with a second tap.
  const save = run(async () => {
    if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
    setFile(null);
  });
  const pick = run(async (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) setFound(await readBackup(f)); });
  return (
    <section className="backup"><h2>Backup</h2><p className="note">Your data is only on this phone. Deleting Ascend from your home screen deletes it, so save a backup now and then.</p>
      {found ? <><p>This replaces everything in Ascend with the backup.</p><div className="acts"><button className="go small" disabled={busy} onClick={run(async () => { await restore(found); location.hash = '#/'; location.reload(); })}>Replace</button><button className="chip" onClick={() => setFound(null)}>Cancel</button></div></>
        : <div className="acts">{file ? <button className="go small" disabled={busy} onClick={save}>Save the file</button> : <button className="chip" disabled={busy} onClick={run(async () => setFile(await backup()))}>{busy ? 'Working…' : 'Make a backup'}</button>}<label className="chip">Restore<input type="file" accept=".json,application/json" onChange={pick} disabled={busy} /></label>{key && <button className="chip" onClick={run(async () => { await forgetKey(); setKey(false); })}>Remove Claude key</button>}</div>}
    </section>
  );
}
function Goal({ a }) {
  const own = a?.usable, [k, setK] = useState(1), [back, setBack] = useState(false);
  const goal = useMemo(() => (own ? Object.fromEntries(a.goal.targets.map((t) => [t.area, t.growth])) : DEFAULT_GOAL), [a]);
  const top = own ? a.priorities : ['side_delts', 'lats', 'upper_chest'];
  const growth = (f) => new Map(Object.entries(goal).flatMap(([id, g]) => (AREAS[id] ? AREAS[id].muscles.map((m) => [m, AREAS[id].grow * g * f]) : [])));
  const lit = { primary: top.flatMap((t) => AREAS[t]?.muscles || []) };
  const raf = useRef(0);
  useEffect(() => { cancelAnimationFrame(raf.current); raf.current = requestAnimationFrame(() => { if (stage.x?.state.ready) stage.grow(growth(k)); }); }, [k]);
  return (
    <section className="goal">
      <StageView className="goal-stage" label="Your goal body in 3D" deps={[a?.id]} run={() => stage.body({ highlight: lit, growth: growth(k), view: back ? { ...FRONT, az: 158 } : FRONT })}>
        <button className="turn" onClick={() => { stage.frame(back ? FRONT : { ...FRONT, az: 158 }); setBack(!back); }} aria-label={back ? 'Show front' : 'Show back'}><Icon n="swap" /></button>
      </StageView>
      <div className="goal-t">
        <h2>{own ? a.goal.headline : 'Big, lean, V-taper'}</h2>
        <label className="slide"><span>Now</span><input type="range" min="0" max="1" step="0.01" value={k} onChange={(e) => setK(+e.target.value)} aria-label="From starting shape to goal" /><span>Goal</span></label>
        <ol className="prio">{top.map((t) => <li key={t}>{AREAS[t].name}</li>)}</ol>
        <p className="note">A model of the goal, not a prediction of your body.</p>
      </div>
    </section>
  );
}

function Report({ a, before }) {
  if (!a.usable) return <section className="report"><h2>Those photos were hard to read</h2><p>{a.summary}</p><p className="sub">{a.photo_tip}</p></section>;
  const old = before && Object.fromEntries([...(before.look || []).map((x) => [`look ${x.part}`, x.score]), ...before.areas.map((x) => [x.area, x.score])]);
  const top = (x) => a.priorities.includes(x.area), list = [...a.areas].sort((x, y) => top(y) - top(x) || x.score - y.score);
  return (
    <section className="report">
      <h2>Your analysis <small>{db.nice(a.date)}</small></h2>
      {a.look?.length > 0 && <ul className="scores">{a.look.map((x) => <li key={x.part}><Ring value={x.score} max={10} size={76} width={8} label={`${LOOK[x.part]}: ${x.score} of 10`}><b>{x.score}</b></Ring><small>{LOOK[x.part]}</small><Moved x={x} old={old?.[`look ${x.part}`]} /></li>)}</ul>}
      {a.bodyfat && <p className="fat"><b>{a.bodyfat.low}–{a.bodyfat.high}%</b> body fat, by eye</p>}
      <p className="big">{a.summary}</p>
      {a.changes && <p><b>Since last time:</b> {a.changes}</p>}
      <h3>Every muscle</h3>
      <ul className="mlist">{list.map((x) => <li key={x.area}><Ring value={x.score} max={10} size={54} width={6} color={top(x) ? 'var(--red)' : '#8b7679'} label={`${x.score} of 10`}><b>{x.score}</b></Ring><div><b>{AREAS[x.area].name}</b>{top(x) && <em>Work on this</em>}<Moved x={x} old={old?.[x.area]} /><p>{x.note}</p></div></li>)}</ul>
      {a.look?.some((x) => x.note) && <><h3>Your look</h3><dl className="looks">{a.look.map((x) => <div key={x.part}><dt>{LOOK[x.part]}</dt><dd>{x.note}</dd></div>)}</dl></>}
      {a.strengths.length > 0 && <ul className="tags good">{a.strengths.map((s) => <li key={s}>{s}</li>)}</ul>}
      {a.photo_tip && <p className="note">Next photos: {a.photo_tip}</p>}
      <p className="note">A visual estimate. Light, pose and pump change it.</p>
    </section>
  );
}
/** Analyses of your own photos, oldest first. Looking at the same photos again replaces the earlier look. */
const scored = (state) => state.analyses.filter((x) => x.usable && x.photos.length && x.areas.length).filter((x, i, l) => String(l[i + 1]?.photos) !== String(x.photos));
/** How a score moved since the analysis before, or what the photos show when the number stayed. */
function Moved({ x, old }) {
  const d = old ? x.score - old : 0, up = d > 0 || (!d && x.change === 'better'), down = d < 0 || (!d && x.change === 'worse');
  return up || down ? <span className="moved" data-up={up || undefined}>{d ? `${d > 0 ? '+' : ''}${d}` : up ? 'Better' : 'Down'}</span> : null;
}
/** Every score over time. Needs two analyses. */
function FromPhotos({ state }) {
  const all = scored(state); if (!all.length) return <section><h2>From your photos</h2><a className="nudge" href="#/body/photos"><Icon n="camera" size={28} /><b>Take your photos to track every muscle</b></a></section>;
  const line = (name, get) => { const p = all.map((a) => ({ x: Date.parse(a.date), y: get(a) })).filter((q) => q.y); return p.length ? { name, p } : null; };
  const rows = [...Object.entries(LOOK).map(([k, n]) => line(n, (a) => a.look?.find((x) => x.part === k)?.score)), ...Object.entries(AREAS).map(([k, v]) => line(v.name, (a) => a.areas.find((x) => x.area === k)?.score))].filter(Boolean);
  const fat = all.filter((a) => a.bodyfat);
  return (
    <section><h2>From your photos</h2>
      {fat.length > 0 && <p className="fat"><b>{fat.at(-1).bodyfat.low}–{fat.at(-1).bodyfat.high}%</b> body fat, by eye{fat.length > 1 && `. It was ${fat[0].bodyfat.low}–${fat[0].bodyfat.high}% on ${db.nice(fat[0].date)}`}</p>}
      <ul className="trends">{rows.map(({ name, p }) => { const d = p.at(-1).y - p[0].y; return <li key={name}><span><b>{name}</b><small>{p.at(-1).y} of 10{d !== 0 && <em data-up={d > 0 || undefined}> {d > 0 ? '+' : ''}{d}</em>}</small></span>{p.length > 1 && <Spark points={p} h={40} w={92} label={`${name} from ${p[0].y} to ${p.at(-1).y} of 10`} />}</li>; })}</ul>
      {all.length < 2 && <p className="note">Your charts start with your second analysis.</p>}
    </section>
  );
}

/** Every photo of one view in order, to play or scrub through. */
function Days({ photos }) {
  const [view, setView] = useState('front'), [at, setAt] = useState(null), [on, setOn] = useState(false);
  const views = VIEWS.filter((v) => photos.filter((p) => p.view === v).length > 1), v = views.includes(view) ? view : views[0];
  const set = photos.filter((p) => p.view === v), i = Math.min(at ?? set.length - 1, set.length - 1);
  useEffect(() => { if (!on) return; if (i >= set.length - 1) return setOn(false); const t = setTimeout(() => setAt(i + 1), 450); return () => clearTimeout(t); }, [on, i, set.length]);
  if (!v) return null;
  return (
    <section>
      <h2>Day by day</h2>
      {views.length > 1 && <div className="seg" role="group" aria-label="View">{views.map((x) => <button key={x} aria-pressed={x === v} onClick={() => { setView(x); setAt(null); setOn(false); }}>{cap(x)}</button>)}</div>}
      <div className="days"><img src={db.photoUrl(set[i])} alt={`${cap(v)}, ${db.nice(set[i].date)}`} /><b>{db.nice(set[i].date)}</b></div>
      <div className="transport"><button className="round" aria-label={on ? 'Pause' : 'Play'} onClick={() => { if (!on && i >= set.length - 1) setAt(0); setOn(!on); }}><svg viewBox="0 0 24 24"><path d={on ? 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z' : 'M8 5l11 7-11 7z'} /></svg></button><input type="range" min="0" max={set.length - 1} value={i} onChange={(e) => { setOn(false); setAt(+e.target.value); }} aria-label="Date" /><span>{i + 1} of {set.length}</span></div>
    </section>
  );
}

function Compare({ photos }) {
  const usable = VIEWS.filter((v) => new Set(photos.filter((p) => p.view === v).map((p) => p.date)).size > 1);
  const [view, setView] = useState(null), [cut, setCut] = useState(50), [from, setFrom] = useState(null), [to, setTo] = useState(null);
  const v = usable.includes(view) ? view : usable[0];
  if (!v) return null;
  const set = photos.filter((p) => p.view === v), A = set.find((p) => p.id === from) || set[0], B = set.find((p) => p.id === to) || set.at(-1);
  return (
    <section>
      <h2>Before and after</h2>
      {usable.length > 1 && <div className="seg" role="group" aria-label="View">{usable.map((x) => <button key={x} aria-pressed={x === v} onClick={() => setView(x)}>{cap(x)}</button>)}</div>}
      <div className="compare" style={{ '--cut': `${cut}%` }}><img src={db.photoUrl(B)} alt={`${cap(v)}, ${db.nice(B.date)}`} /><img className="old" src={db.photoUrl(A)} alt={`${cap(v)}, ${db.nice(A.date)}`} /><i /><input type="range" min="0" max="100" value={cut} onChange={(e) => setCut(+e.target.value)} aria-label="Slide between before and after" /></div>
      <div className="pick"><label>Before <select value={A.id} onChange={(e) => setFrom(e.target.value)}>{set.map((p) => <option key={p.id} value={p.id}>{db.nice(p.date)}</option>)}</select></label><label>After <select value={B.id} onChange={(e) => setTo(e.target.value)}>{set.map((p) => <option key={p.id} value={p.id}>{db.nice(p.date)}</option>)}</select></label></div>
    </section>
  );
}
function Outline({ v }) {
  return v === 'side' ? <path d="M40 8a10 11 0 1 1 0 22 10 11 0 1 1 0-22M33 34c-8 10-7 26-4 40-3 24 2 44 4 74h13c1-30 7-48 3-74 3-14 4-30-4-40z" /> : <path d="M40 8a10 11 0 1 1 0 22 10 11 0 1 1 0-22M31 33c-14 2-17 8-18 24l-4 30 6 1 8-32 3 24-3 34 4 34h10l3-42 3 42h10l4-34-3-34 3-24 8 32 6-1-4-30c-1-16-4-22-18-24z" />;
}
