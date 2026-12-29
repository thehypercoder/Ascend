import React, { useEffect, useRef, useState } from 'react';
import { useAct, useApp } from '../context.js';
import { StageView, Controls } from './Stage.jsx';
import { priorities } from './Home.jsx';
import { show } from './Exercises.jsx';
import { Icon, Ring, Stat, Thumb } from './ui.jsx';
import { stage } from '../three/stage.js';
import { EXERCISES } from '../data/exercises.js';
import { SESSIONS, sessionFor, swapItem } from '../data/plan.js';
import { target, lastSets } from '../data/progress.js';
import { BAR, plates, warmups, alternatives, records, volume, doneSets, live, logOf, topSet, upNext } from '../data/tools.js';
import * as db from '../api.js';

const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const { num } = db;
const fresh = (state, i) => { const t = target(state.logs, i, EXERCISES[i.id]); return Array.from({ length: i.sets }, () => ({ kg: t.kg || null, reps: t.reps, done: false })); };

function begin(state, kind) {
  const s = sessionFor(Object.hasOwn(SESSIONS, kind || '') ? kind : upNext(state.logs, db.today(), state)?.id || 'push', priorities(state), state.tweaks);
  return { id: crypto.randomUUID(), session: s.id, items: s.items, started: Date.now(), at: 0, sets: Object.fromEntries(s.items.map((i) => [i.id, fresh(state, i)])) };
}
// Two short beeps when the rest is over. iPhones only allow sound that a tap has started, so `ready` runs on every tick.
let sound = null;
const ready = () => { try { sound ||= new (window.AudioContext || window.webkitAudioContext)(); sound.resume(); } catch { /* no sound here */ } };
const beep = () => { navigator.vibrate?.([200, 100, 200]); if (sound?.state !== 'running') return; for (const d of [0, 0.22]) { const o = sound.createOscillator(), g = sound.createGain(), t = sound.currentTime + d; o.frequency.value = 880; g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18); o.connect(g).connect(sound.destination); o.start(t); o.stop(t + 0.2); } };

// The rest clock keeps running while you look at another page.
let resting = null;

/** Opens the workout you asked for. If another one is still open, you decide what happens to it first. */
export function Workout({ kind }) {
  const { state } = useApp(), act = useAct(), [mine, setMine] = useState(null), a = live(state.active), other = a && Object.hasOwn(SESSIONS, kind || '') && a.session !== kind && a.id !== mine;
  if (!other) return <Session kind={kind} from={a} own={setMine} />;
  const done = doneSets(a), name = SESSIONS[a.session]?.name || 'Your last workout';
  return (
    <main className="page unfinished"><h1>{name} isn't finished</h1><p className="stats"><Stat icon="stack" value={`${done}/${Object.values(a.sets).flat().length}`} unit="sets done" /></p>
      <div className="acts"><a className="go" href="#/workout">Continue it</a>{done > 0 && <button className="chip" onClick={() => act(() => db.finish(logOf(a)))}>Save it and start {SESSIONS[kind].name.toLowerCase()}</button>}<button className="chip" onClick={() => act(() => db.saveActive(null))}>Delete it and start {SESSIONS[kind].name.toLowerCase()}</button></div></main>
  );
}
function Session({ kind, from, own }) {
  const { state, setState, setError } = useApp();
  const [w, setW] = useState(() => from || begin(state, kind));
  useEffect(() => own(w.id), []);
  const [restEnd, setRestEnd] = useState(() => (resting?.id === w.id && resting.end > Date.now() ? resting.end : null)), [restMax, setMax] = useState(resting?.max || 60), [now, setNow] = useState(Date.now()), [ending, setEnding] = useState(false), [busy, setBusy] = useState(false), [tool, setTool] = useState(null);
  const timer = useRef(null), over = useRef(false), rang = useRef(null);
  const item = w.items[w.at], e = EXERCISES[item.id], t = target(state.logs, item, e), sets = w.sets[item.id], prev = lastSets(state.logs, item.id)?.sets || [];
  const all = Object.values(w.sets).flat(), done = all.filter((x) => x.done).length;

  useEffect(() => { const i = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(i); }, []);
  useEffect(() => { let lock = null, off = false; const on = () => { if (!document.hidden) navigator.wakeLock?.request('screen').then((l) => { if (off) l.release(); else lock = l; }, () => {}); }; on(); document.addEventListener('visibilitychange', on); return () => { off = true; document.removeEventListener('visibilitychange', on); lock?.release(); }; }, []);      // keep the screen on
  // save shortly after every change, and at once when leaving, so nothing is lost if the page closes
  const latest = useRef(w); latest.current = w;
  const flush = () => { clearTimeout(timer.current); timer.current = null; const v = latest.current; setState((s) => ({ ...s, active: v })); db.saveActive(v).catch((x) => setError(x.message)); };
  const setRest = (end, max) => { resting = end ? { id: w.id, end, max: max || restMax } : null; if (max) setMax(max); setRestEnd(end); };
  // looking through the exercises is not starting: nothing is saved until you tick a set or type a number
  const change = (n) => { latest.current = n; setW(n); if (!live(n)) return; clearTimeout(timer.current); timer.current = setTimeout(flush, 400); };
  useEffect(() => { const f = () => { if (document.hidden && timer.current && !over.current) flush(); }; document.addEventListener('visibilitychange', f); return () => { document.removeEventListener('visibilitychange', f); if (timer.current && !over.current) flush(); }; }, []);

  const set = (k, v) => change({ ...w, touched: true, sets: { ...w.sets, [item.id]: sets.map((x, i) => (i === k ? { ...x, ...v } : x)) } });
  const check = (k) => {
    const x = sets[k], on = !x.done; ready();
    if (on && x.reps === null) return setError(`Enter how many ${e.unit ? 'seconds' : 'reps'} you did first.`);
    const now2 = sets.map((y, i) => (i === k ? { ...y, done: on } : on && i > k && !y.done && y.kg === (t.kg || null) ? { ...y, kg: x.kg } : y)), n = (l) => l.filter((y) => y.done).length;
    // superset: after a set, the other lift is up
    const turn = on && partner >= 0 && n(w.sets[w.items[partner].id]) < n(now2);
    change({ ...w, touched: true, last: Date.now(), at: turn ? partner : w.at, sets: { ...w.sets, [item.id]: now2 } }); if (turn) setTool(null);
    setRest(on ? Date.now() + item.rest * 1000 : null, item.rest); setNow(Date.now());
  };
  const partner = item.pair ? w.items.findIndex((i, k) => k !== w.at && i.pair === item.pair) : -1;
  const all1 = () => { if (sets.some((x) => x.reps === null)) return setError('Enter your reps first.'); change({ ...w, touched: true, last: Date.now(), sets: { ...w.sets, [item.id]: sets.map((x) => ({ ...x, done: true })) } }); setRest(null); };
  const go = (i) => { setRest(null); setTool(null); change({ ...w, at: i }); };
  const swap = (to) => { const n = swapItem(item, to), sets2 = { ...w.sets, [to]: w.sets[to]?.length ? w.sets[to] : fresh(state, n) }; if (!sets.some((x) => x.done)) delete sets2[item.id]; setTool(null); setRest(null); change({ ...w, touched: true, items: w.items.map((i, k) => (k === w.at ? n : i)), sets: sets2 }); };
  const end = async (keep) => {
    setBusy(true); over.current = true; clearTimeout(timer.current); timer.current = null;
    try {
      const s = keep === 'quick' ? (await db.saveActive(null), await db.quick(db.today(), w.session)) : keep ? await db.finish(logOf({ ...w, last: Date.now() })) : await db.saveActive(null);
      resting = null; location.hash = keep === true ? '#/done' : '#/'; setState(s);
    } catch (x) { over.current = false; setError(x.message); setBusy(false); }
  };
  const left = restEnd ? Math.ceil((restEnd - now) / 1000) : null, allDone = sets.every((x) => x.done), nextAt = w.items.findIndex((i, k) => k > w.at && !w.sets[i.id].every((x) => x.done)), last = nextAt < 0;
  useEffect(() => { if (left !== null && left <= 0 && rang.current !== restEnd) { rang.current = restEnd; if (left > -3) beep(); } }, [left]);
  const kg = sets.find((x) => !x.done)?.kg ?? sets.at(-1)?.kg, warm = warmups(item.id, kg), others = alternatives(item.id, w.items.map((i) => i.id)), bar = BAR[item.id];
  const tools = [others.length && ['swap', 'swap', 'Swap'], warm.length && ['warm', 'flame', 'Warm-up'], bar !== undefined && kg > bar && ['plates', 'plate', 'Plates'], !e.own && ['how', 'info', 'How to']].filter(Boolean);

  return (
    <main className="workout">
      <StageView className="sim" label={`3D simulation of ${e.name}`} deps={[item.id]} run={() => (e.own ? stage.body({ highlight: { primary: e.primary, secondary: [] }, view: { az: e.group === 'Back' ? 156 : 24, pol: 85, r: 0.96, at: [0, -0.03, 0.88] } }) : stage.exercise(item.id, e))}>
        <a className="back" href="#/" aria-label="Back to today"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" /></svg></a>
        <i className="bar-top"><i style={{ width: `${(done / all.length) * 100}%` }} /></i>
        {left !== null ? <div className="rest" data-over={left <= 0 || undefined} role="timer"><Ring value={Math.max(0, left)} max={restMax} size={116} width={9} label={`Rest, ${left} seconds left`}><b>{left > 0 ? clock(left) : 'Go'}</b></Ring><div><button onClick={() => { rang.current = null; setRest(Math.max(restEnd, Date.now()) + 30000); }}>+30 s</button><button onClick={() => setRest(null)}>Skip</button></div></div> : !e.own && <Controls key={item.id} views={false} />}
      </StageView>
      <section className="log">
        <h1>{e.name}</h1>
        {partner >= 0 && <p className="pairline"><Icon n="swap" size={18} /> Superset with {EXERCISES[w.items[partner].id].name.toLowerCase()}</p>}
        <p className="goal-line"><b>{t.kg ? `${t.kg} kg × ${t.reps}` : `${item.reps[0]}–${item.reps[1]} ${e.unit ? 's' : 'reps'}`}</b><small>{!prev.length ? (t.kg ? 'your start' : 'stop with 1 to 2 left') : t.kg > (prev[0].kg || 0) ? 'more weight today' : 'beat last time'}{e.perSide ? ', each side' : ''}</small></p>
        <table className="sets"><thead><tr><th>Set</th><th>Last</th><th>{e.bodyweight ? '+ kg' : 'kg'}</th><th>{e.unit ? 'Sec' : 'Reps'}</th><th><span className="sr">Done</span></th></tr></thead>
          <tbody>{sets.map((x, k) => <tr key={k} data-done={x.done || undefined}><td>{k + 1}</td><td className="prev">{prev[k] ? `${prev[k].kg ? `${prev[k].kg} × ` : ''}${prev[k].reps}` : '–'}</td>
            <td><Num key={item.id} value={x.kg} onChange={(v) => set(k, { kg: v })} label={`Weight for set ${k + 1}, in kg`} /></td>
            <td><Num key={item.id} value={x.reps} int onChange={(reps) => set(k, { reps })} label={`${e.unit ? 'Seconds' : 'Reps'} for set ${k + 1}`} /></td>
            <td><button className="tick" aria-pressed={x.done} aria-label={`Set ${k + 1} done`} onClick={() => check(k)}><Icon n="check" size={26} /></button></td></tr>)}</tbody></table>
        {!allDone && <button className="link" onClick={all1}>All {sets.length} sets done</button>}
        <div className="tools">{tools.map(([k, i, n]) => <button key={k} aria-expanded={tool === k} onClick={() => setTool(tool === k ? null : k)}><Icon n={i} size={24} />{n}</button>)}</div>
        {tool === 'swap' && <ul className="strip">{others.map((id) => <li key={id}><button onClick={() => swap(id)}><Thumb id={id} /><b>{EXERCISES[id].name}</b></button></li>)}</ul>}
        {tool === 'warm' && <ol className="warm">{warm.map((x) => <li key={x.kg}><b>{x.kg} kg</b><small>× {x.reps}</small></li>)}<li data-main><b>{kg} kg</b><small>go</small></li></ol>}
        {tool === 'plates' && <Plates kg={kg} bar={bar} />}
        {tool === 'how' && <div className="how"><ol className="cues">{e.cues.map((c) => <li key={c}>{c}</li>)}</ol><p className="avoid"><b>Avoid</b> {e.avoid}</p></div>}
        <button className="go wide" data-quiet={!allDone || undefined} onClick={() => (last ? setEnding(true) : go(nextAt))}>{last ? 'Workout complete' : `Next: ${EXERCISES[w.items[nextAt].id].name}`}</button>
        <ul className="queue">{w.items.map((i, k) => <li key={i.id}><button aria-current={k === w.at || undefined} data-done={w.sets[i.id].every((x) => x.done) || undefined} onClick={() => go(k)} aria-label={EXERCISES[i.id].name}><Thumb id={i.id} /></button></li>)}</ul>
        {!ending && !last && <button className="link" onClick={() => setEnding(true)}>End workout early</button>}
        {ending && <div className="confirm" role="alertdialog" aria-label="End workout"><p>{done ? `${done} of ${all.length} sets done. Save it?` : 'No sets ticked yet. Did you do it?'}</p><div>{done > 0 ? <button className="go" disabled={busy} onClick={() => end(true)}>Save workout</button> : <button className="go" disabled={busy} onClick={() => end('quick')}>Yes, all of it</button>}<button disabled={busy} onClick={() => setEnding(false)}>Keep going</button><button className="danger" disabled={busy} onClick={() => end(false)}>Discard</button></div></div>}
      </section>
    </main>
  );
}
function Plates({ kg, bar }) {
  const { side, left } = plates(kg, bar), H = { 25: 74, 20: 74, 15: 64, 10: 54, 5: 42, 2.5: 34, 1.25: 28 };
  return <figure className="plates" aria-label={`Each side: ${side.join(', ') || 'nothing'} kg`}><div><i className="sleeve" />{side.map((p, i) => <b key={i} data-p={p} style={{ height: H[p] }}>{p}</b>)}<i className="tip-end" /></div><figcaption>Each side{bar ? `, on a ${bar} kg bar` : ''}{left ? `. ${left} kg cannot be loaded` : ''}</figcaption></figure>;
}
function Num({ value, onChange, label, int }) {
  const [v, setV] = useState(value ?? '');
  useEffect(() => { if (num(v) !== value) setV(value ?? ''); }, [value]);
  return <input inputMode={int ? 'numeric' : 'decimal'} value={v} placeholder="–" aria-label={label} onFocus={(e) => e.target.select()} onChange={(e) => { setV(e.target.value); const n = num(e.target.value); onChange(int && n !== null ? Math.round(n) : n); }} />;
}

/** The finish screen: what you trained, how much, and what you beat. */
export function Done() {
  const { state } = useApp(), log = state.logs.findLast((l) => !l.quick);
  if (!log) return <main className="page"><h1>No workouts yet</h1><p><a href="#/">Start your first one</a></p></main>;
  const ids = Object.keys(log.sets).filter((id) => EXERCISES[id] && log.sets[id].some((s) => s.done)), prs = records(state.logs, log), kg = volume(log);
  const primary = [...new Set(ids.flatMap((id) => EXERCISES[id].primary))], secondary = [...new Set(ids.flatMap((id) => EXERCISES[id].secondary))].filter((m) => !primary.includes(m));
  return (
    <main className="today done">
      <StageView className="hero" label="Muscles you trained" deps={[log.id]} run={() => stage.body({ highlight: { primary, secondary }, spin: 0.5, view: { az: 24, pol: 85, r: 0.62, at: [0, -0.03, 1.12] } })}><div className="hero-t"><h1>{SESSIONS[log.session]?.name} done</h1><p className="stats"><Stat icon="stack" value={doneSets(log)} unit="sets" /><Stat icon="clock" value={log.minutes} unit="min" />{kg > 0 && <Stat icon="dumbbell" value={kg.toLocaleString('en-GB')} unit="kg" />}</p></div></StageView>
      <section className="lead">
        {prs.length > 0 && <section className="prs"><h2><Icon n="trophy" size={28} /> {prs.length === 1 ? 'New record' : `${prs.length} new records`}</h2><ul className="strip">{prs.map((id) => <li key={id}><a href={`#/exercise/${id}`}><Thumb id={id} /><b>{show(topSet(log.sets[id]), EXERCISES[id])}</b><small>{EXERCISES[id].name}</small></a></li>)}</ul></section>}
        <h2>Your best sets</h2><ul className="strip wrap">{ids.filter((id) => !prs.includes(id)).map((id) => <li key={id}><a href={`#/exercise/${id}`}><Thumb id={id} /><b>{show(topSet(log.sets[id]), EXERCISES[id])}</b><small>{EXERCISES[id].name}</small></a></li>)}</ul>
        <div className="acts"><a className="go" href="#/food">Eat now</a><a className="chip" href="#/body/progress">My progress</a></div>
      </section>
    </main>
  );
}
