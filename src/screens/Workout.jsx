import React, { useEffect, useRef, useState } from 'react';
import { useAct, useApp } from '../context.js';
import { StageView, Slow } from './Stage.jsx';
import { priorities } from './Home.jsx';
import { show } from './Exercises.jsx';
import { shareCard } from './share.js';
import { Buzz, Drawer, Flex, Icon, Roll, Sec, Stat, Thumb, buzz } from './ui.jsx';
import { stage } from '../three/stage.js';
import { EXERCISES } from '../data/exercises.js';
import { SESSIONS, sessionFor, swapItem } from '../data/plan.js';
import { target, lastSets } from '../data/progress.js';
import { shape, word } from '../data/body.js';
import { BAR, plates, warmups, alternatives, records, beats, volume, doneSets, live, logOf, topSet, upNext } from '../data/tools.js';
import * as db from '../api.js';

const clock = (s) => { const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };
const { num } = db;
const fresh = (state, i) => { const t = target(state.logs, i, EXERCISES[i.id]); return Array.from({ length: i.sets }, () => ({ kg: t.kg || null, reps: t.reps, done: false })); };

function begin(state, kind) {
  const s = sessionFor(Object.hasOwn(SESSIONS, kind || '') ? kind : upNext(state.logs, db.today(), state)?.id || 'push', priorities(state), state.tweaks);
  return { id: crypto.randomUUID(), session: s.id, items: s.items, started: Date.now(), at: 0, sets: Object.fromEntries(s.items.map((i) => [i.id, fresh(state, i)])) };
}
// Short sounds. iPhones only allow them after a tap, so `ready` runs on every tick. "ambient" lets your music keep playing.
let sound = null;
const ready = () => { try { if (!sound) { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; sound = new (window.AudioContext || window.webkitAudioContext)(); } sound.resume(); } catch { /* no sound here */ } };
const tone = (hz, at, long, loud) => { if (sound?.state !== 'running') return; const o = sound.createOscillator(), g = sound.createGain(), t = sound.currentTime + at; o.frequency.value = hz; g.gain.setValueAtTime(loud, t); g.gain.exponentialRampToValueAtTime(0.001, t + long); o.connect(g).connect(sound.destination); o.start(t); o.stop(t + long + 0.02); };
const beep = () => { navigator.vibrate?.([200, 100, 200]); tone(880, 0, 0.18, 0.25); tone(880, 0.22, 0.18, 0.25); };
const cheer = () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.3, 0.12));

// The rest clock keeps running while you look at another page.
let resting = null;
const useNow = (ms = 500) => { const [now, set] = useState(Date.now()); useEffect(() => { const i = setInterval(() => set(Date.now()), ms); return () => clearInterval(i); }, []); return [now, set]; };

/** The workout that is still running, above the tab bar on every other page. */
export function Mini({ w }) {
  const [now] = useNow(), i = w.items[w.at], sets = w.sets[i.id], all = Object.values(w.sets).flat(), left = resting?.id === w.id ? Math.ceil((resting.end - now) / 1000) : 0, k = sets.filter((x) => x.done).length;
  return <a className="mini glass" href="#/workout" data-rest={left > 0 || undefined} aria-label={`Go on with ${SESSIONS[w.session]?.name || 'your workout'}`}><Thumb id={i.id} /><span><b>{EXERCISES[i.id].name}</b><small>{left > 0 ? 'Rest' : k < sets.length ? `Set ${k + 1} of ${sets.length}` : 'All sets done'}</small></span><strong className="num">{clock(left > 0 ? left : Math.max(0, Math.floor((now - w.started) / 1000)))}</strong><i style={{ transform: `scaleX(${all.filter((x) => x.done).length / all.length})` }} /></a>;
}

/** Opens the workout you asked for. If another one is still open, you decide what happens to it first. */
export function Workout({ kind }) {
  const { state } = useApp(), act = useAct(), [mine, setMine] = useState(null), a = live(state.active), other = a && Object.hasOwn(SESSIONS, kind || '') && a.session !== kind && a.id !== mine;
  if (!other) return <Session kind={kind} from={a} own={setMine} />;
  const done = doneSets(a), name = SESSIONS[a.session]?.name || 'Your last workout';
  return (
    <main className="unfinished"><i className="shape"><Thumb id={a.items[a.at].id} /></i><h1>{name} isn't finished</h1><p className="sub">{done} of {Object.values(a.sets).flat().length} sets done</p>
      <a className="go wide" data-tone="light" href="#/workout">Go on with it</a>{done > 0 && <button className="go wide" onClick={() => act(() => db.finish(logOf(a)))}>Save it, then start {SESSIONS[kind].name.toLowerCase()}</button>}<button className="go wide" data-tone="quiet" onClick={() => act(() => db.saveActive(null))}>Delete it, then start {SESSIONS[kind].name.toLowerCase()}</button><a className="link" href="#/">Cancel</a></main>
  );
}
function Session({ kind, from, own }) {
  const { state, setState, setError } = useApp();
  const [w, setW] = useState(() => from || begin(state, kind));
  useEffect(() => own(w.id), []);
  const [restEnd, setRestEnd] = useState(() => (resting?.id === w.id && resting.end > Date.now() ? resting.end : null)), [restMax, setMax] = useState(resting?.max || 60), [now, setNow] = useNow(), [busy, setBusy] = useState(false), [tool, setTool] = useState(null), [pick, setPick] = useState(null), [hold, setHold] = useState(null), [record, setRecord] = useState(null);
  const timer = useRef(null), over = useRef(false), rang = useRef(null);
  const item = w.items[w.at], e = EXERCISES[item.id], t = target(state.logs, item, e), sets = w.sets[item.id], prev = lastSets(state.logs, item.id)?.sets || [];
  const all = Object.values(w.sets).flat(), done = all.filter((x) => x.done).length, open = sets.findIndex((x) => !x.done), at = pick !== null && sets[pick] ? pick : open < 0 ? sets.length - 1 : open, x = sets[at], unit = e.unit ? 's' : 'reps';

  useEffect(() => { let lock = null, off = false; const on = () => { if (!document.hidden) navigator.wakeLock?.request('screen').then((l) => { if (off) l.release(); else lock = l; }, () => {}); }; on(); document.addEventListener('visibilitychange', on); return () => { off = true; document.removeEventListener('visibilitychange', on); lock?.release(); }; }, []);      // keep the screen on
  // save shortly after every change, and at once when leaving, so nothing is lost if the page closes
  const latest = useRef(w); latest.current = w;
  const flush = () => { clearTimeout(timer.current); timer.current = null; const v = latest.current; setState((s) => ({ ...s, active: v })); db.saveActive(v).catch((x) => setError(x.message)); };
  const setRest = (end, max) => { resting = end ? { id: w.id, end, max: max || restMax } : null; if (max) setMax(max); setRestEnd(end); setNow(Date.now()); };
  // looking through the exercises is not starting: nothing is saved until you tick a set or type a number
  const change = (n) => { latest.current = n; setW(n); if (!live(n)) return; clearTimeout(timer.current); timer.current = setTimeout(flush, 400); };
  useEffect(() => { const f = () => { if (document.hidden && timer.current && !over.current) flush(); }; document.addEventListener('visibilitychange', f); return () => { document.removeEventListener('visibilitychange', f); if (timer.current && !over.current) flush(); }; }, []);

  const put = (v) => { const c = latest.current; change({ ...c, touched: true, sets: { ...c.sets, [item.id]: c.sets[item.id].map((y, i) => (i === at ? { ...y, ...v } : y)) } }); };
  const partner = item.pair ? w.items.findIndex((i, k) => k !== w.at && i.pair === item.pair) : -1, count = (l) => l.filter((y) => y.done).length;
  /** Ticks a set, or takes it back. What is up next opens by itself: the other lift of a superset, or the next exercise. */
  const check = (k, reps = sets[k].reps) => {
    const on = !sets[k].done; ready(); buzz(12);
    if (on && !reps) return setError(`Enter how many ${e.unit ? 'seconds' : 'reps'} you did first.`);
    const list = sets.map((y, i) => (i === k ? { ...y, reps, done: on } : on && i > k && !y.done && y.kg === (t.kg || null) ? { ...y, kg: sets[k].kg } : y)), full = list.every((y) => y.done), after = { ...w.sets, [item.id]: list };
    const waits = (i) => !after[w.items[i].id].every((y) => y.done), theirs = partner >= 0 ? after[w.items[partner].id] : [], turn = on && count(theirs) < theirs.length && (count(theirs) < count(list) || (partner < w.at && count(theirs) === count(list))), next = turn ? partner : on && full ? [...w.items.keys()].find((i) => i > w.at && waits(i)) ?? [...w.items.keys()].find(waits) : undefined;
    change({ ...w, touched: true, last: Date.now(), at: next ?? w.at, sets: after }); setPick(null); setHold(null); if (on) tone(1320, 0, 0.07, 0.06);
    if (on && beats(state.logs, item.id, { ...sets[k], reps }, sets)) { setRecord({ id: item.id, set: { ...sets[k], reps }, on: Date.now() }); cheer(); }
    setRest(on && Object.values(after).flat().some((y) => !y.done) ? Date.now() + item.rest * 1000 : null, item.rest);
  };
  const all1 = () => { ready(); if (sets.some((y) => !y.reps)) return setError('Enter your reps first.'); const after = { ...w.sets, [item.id]: sets.map((y) => ({ ...y, done: true })) }, next = w.items.findIndex((i, k) => k > w.at && !after[i.id].every((y) => y.done)); change({ ...w, touched: true, last: Date.now(), at: next < 0 ? w.at : next, sets: after }); setPick(null); setRest(null); };
  const more = () => change({ ...w, touched: true, sets: { ...w.sets, [item.id]: [...sets, { kg: sets.at(-1).kg, reps: sets.at(-1).reps, done: false }] } });
  const less = () => { change({ ...w, touched: true, sets: { ...w.sets, [item.id]: sets.slice(0, -1) } }); setPick(null); };
  const go = (i) => { setRest(null); setTool(null); setPick(null); setHold(null); change({ ...w, at: i }); };
  const swap = (to) => { const n = swapItem(item, to), sets2 = { ...w.sets, [to]: w.sets[to]?.length ? w.sets[to] : fresh(state, n) }; if (!sets.some((y) => y.done)) delete sets2[item.id]; setTool(null); setRest(null); setPick(null); change({ ...w, touched: true, items: w.items.map((i, k) => (k === w.at ? n : i)), sets: sets2 }); };
  const end = async (keep) => {
    setBusy(true); over.current = true; clearTimeout(timer.current); timer.current = null;
    try {
      const s = keep === 'quick' ? (await db.saveActive(null), await db.quick(db.today(), w.session)) : keep ? await db.finish(logOf({ ...w, last: Date.now() })) : await db.saveActive(null);
      resting = null; if (keep === true) cheer(); location.hash = keep === true ? '#/done' : '#/'; setState(s);
    } catch (y) { over.current = false; setError(y.message); setBusy(false); }
  };
  const left = restEnd ? Math.ceil((restEnd - now) / 1000) : null, every = done === all.length, held = hold ? Math.floor((now - hold) / 1000) : null;
  useEffect(() => { if (left !== null && left <= 0) { if (rang.current !== restEnd) { rang.current = restEnd; if (left > -3) beep(); } if (left < -2) setRest(null); } }, [left]);
  useEffect(() => { if (held !== null && held >= x.reps) { beep(); check(at, x.reps); } }, [held]);
  useEffect(() => { if (record) { const i = setTimeout(() => setRecord(null), 3800); return () => clearTimeout(i); } }, [record]);
  const others = alternatives(item.id, w.items.map((i) => i.id)), warm = warmups(item.id, x.kg), bar = BAR[item.id];
  const tools = [!e.own && ['how', 'info', 'How to'], others.length && ['swap', 'swap', 'Swap'], warm.length && ['warm', 'flame', 'Warm-up'], bar !== undefined && x.kg > bar && ['plates', 'plate', 'Plates']].filter(Boolean);
  const say = (y) => `${y.kg ? `${y.kg} kg × ` : ''}${y.reps ?? '–'}${y.kg ? '' : ` ${unit}`}`;

  return (
    <main className="workout">
      <StageView className="demo" label={`3D simulation of ${e.name}`} deps={[item.id]} run={() => (e.own ? stage.body({ highlight: { primary: e.primary, secondary: [] }, view: { az: e.group === 'Back' ? 156 : 24, pol: 85, r: 0.96, at: [0, -0.03, 0.88] } }) : stage.exercise(item.id, e))}>
        <div className="wtop"><a className="dot glass" href="#/" aria-label="Back to today"><Icon n="down" size={20} /></a><p className="num" role="timer" aria-label="Time so far">{clock(Math.max(0, Math.floor((now - w.started) / 1000)))}</p><button className="dot glass" onClick={() => setTool('list')} aria-label="All exercises"><Icon n="stack" size={22} /></button></div>
        <ol className="segs" aria-label={`${done} of ${all.length} sets done`}>{w.items.map((i, k) => <li key={i.id} data-now={k === w.at || undefined} style={{ flexGrow: w.sets[i.id].length, '--f': count(w.sets[i.id]) / w.sets[i.id].length }} />)}</ol>
        {record && <p className="record" role="status" key={record.on}><Icon n="trophy" size={22} /><span><b>New record</b>{show(record.set, EXERCISES[record.id])}</span></p>}
        {!e.own && <Slow key={item.id} />}
      </StageView>
      <section className="panel" data-mode={every ? 'end' : left !== null ? 'rest' : hold ? 'hold' : undefined}>
        {left !== null && <i className="drain" style={{ '--f': Math.max(0, Math.min(1, left / restMax)) }} />}{hold && <i className="drain" style={{ '--f': Math.min(1, (now - hold) / 1000 / x.reps) }} />}
        <header><h1>{e.name}</h1><p className="sub">{every ? `${done} sets, ${clock(Math.max(0, Math.floor((now - w.started) / 1000)))}` : <>Set {at + 1} of {sets.length}{prev[at] ? `, last time ${say(prev[at])}` : t.kg ? '' : e.bodyweight ? '' : ', stop with 1 or 2 left'}{e.perSide ? ', each side' : ''}</>}</p>{partner >= 0 && !every && <p className="pairline"><Icon n="link" size={15} />Superset with {EXERCISES[w.items[partner].id].name.toLowerCase()}</p>}</header>
        {every ? <div className="finale"><p className="num">All done</p><button className="go wide tall" disabled={busy} onClick={() => end(true)}><Icon n="check" size={22} /> Workout complete</button></div>
          : left !== null ? <div className="resting" role="timer" aria-label={`Rest, ${Math.max(0, left)} seconds left`} data-over={left <= 0 || undefined}><b className="num">{left > 0 ? clock(left) : 'Go'}</b><p>Next: {say(x)}</p><div><button className="go" data-tone="quiet" onClick={() => setRest(Math.max(Date.now() + 1000, restEnd - 15000))}>−15 s</button><button className="go" data-tone="light" onClick={() => setRest(null)}>Skip</button><button className="go" data-tone="quiet" onClick={() => { rang.current = null; setRest(Math.max(restEnd, Date.now()) + 15000, Math.max(restMax, left + 15)); }}>+15 s</button></div></div>
            : hold ? <div className="resting"><b className="num">{clock(held)}</b><p>Hold for {x.reps} s</p><div className="one"><button className="go" data-tone="light" onClick={() => check(at, Math.max(1, held))}>Stop at {held} s</button></div></div>
              : <><div className="enter">{(!e.bodyweight || x.kg || prev.some((y) => y.kg)) && !e.unit && <Step key={`k${item.id}${at}`} value={x.kg} by={e.step || 2.5} first={bar || e.step || 2.5} onChange={(kg) => put({ kg })} unit={e.bodyweight ? 'kg added' : /dumbbell/i.test(e.name) || e.station.name === 'Dumbbell wall' ? 'kg each' : 'kg'} label={`Weight for set ${at + 1}, in kg`} />}<Step key={`r${item.id}${at}`} value={x.reps} by={e.unit ? 5 : 1} first={item.reps[0]} int onChange={(reps) => put({ reps })} unit={e.unit ? 'seconds' : 'reps'} label={`${e.unit ? 'Seconds' : 'Reps'} for set ${at + 1}`} /></div>
                <div className="hit">{e.unit && !x.done && <button className="go tall" data-tone="light" onClick={() => { ready(); setHold(Date.now()); setNow(Date.now()); }}><Icon n="play" size={18} /> Start</button>}<button className="go tall" data-tone={x.done ? 'quiet' : undefined} onClick={() => check(at)}>{x.done ? <><Icon n="undo" size={19} /> Take back set {at + 1}</> : <><Icon n="check" size={22} /> Set {at + 1} done</>}<Buzz /></button></div></>}
        <ol className="setrow">{sets.map((y, k) => <li key={k}><button aria-pressed={k === at} data-done={y.done || undefined} onClick={() => { setRest(null); setHold(null); setPick(k); }} aria-label={`Set ${k + 1}: ${say(y)}${y.done ? ', done' : ''}`}><small>{y.done ? <Icon n="check" size={13} /> : k + 1}</small><b className="num">{y.kg ? `${y.kg}×` : ''}{y.reps ?? '–'}</b></button></li>)}<li><button className="add" onClick={more} aria-label="Add a set"><Icon n="plus" size={16} /></button></li></ol>
        <div className="tools">{tools.map(([k, i, n]) => <button key={k} onClick={() => setTool(k)}><Icon n={i} size={22} />{n}</button>)}</div>
        <div className="quiet">{open >= 0 && <button className="link" onClick={all1}>All {sets.length} sets done</button>}{sets.length > 1 && !sets.at(-1).done && <button className="link" onClick={less}>One set less</button>}</div>
      </section>
      {tool === 'list' && <Drawer title={SESSIONS[w.session]?.name || 'Your workout'} close={() => setTool(null)}><ol className="queue">{w.items.map((i, k) => { const l = w.sets[i.id], n = count(l); return <li key={i.id}><button aria-current={k === w.at || undefined} data-done={n === l.length || undefined} onClick={() => go(k)}><Thumb id={i.id} /><span><b>{EXERCISES[i.id].name}</b><small>{n} of {l.length} sets{i.pair ? ', superset' : ''}</small></span>{n === l.length ? <i><Icon n="check" size={16} /></i> : k === w.at && <em>Now</em>}</button></li>; })}</ol>
        <div className="ending">{done > 0 ? <button className="go wide" disabled={busy} onClick={() => end(true)}>Save workout, {done} of {all.length} sets</button> : <button className="go wide" disabled={busy} onClick={() => end('quick')}><Icon n="check" size={20} /> I did all of it</button>}<button className="go wide" data-tone="quiet" disabled={busy} onClick={() => end(false)}>Throw this workout away</button></div></Drawer>}
      {tool === 'swap' && <Drawer title="Swap for" close={() => setTool(null)}><ul className="grid">{others.map((id) => <li key={id}><button onClick={() => swap(id)}><Thumb id={id} /><b>{EXERCISES[id].name}</b></button></li>)}</ul></Drawer>}
      {tool === 'warm' && <Drawer title="Warm up first" close={() => setTool(null)}><ol className="warm">{warm.map((y) => <li key={y.kg}><b className="num">{y.kg}</b><small>kg × {y.reps}</small></li>)}<li data-main><b className="num">{x.kg}</b><small>kg, first set</small></li></ol></Drawer>}
      {tool === 'plates' && <Drawer title={`${x.kg} kg on the bar`} close={() => setTool(null)}><Plates kg={x.kg} bar={bar} /></Drawer>}
      {tool === 'how' && <Drawer title={e.name} close={() => setTool(null)}><ol className="cues">{e.cues.map((c) => <li key={c}>{c}</li>)}</ol><p className="avoid"><Icon n="prohibit" size={22} /><span><b>Avoid</b> {e.avoid}</span></p></Drawer>}
    </main>
  );
}
function Plates({ kg, bar }) {
  const { side, left } = plates(kg, bar), H = { 25: 132, 20: 132, 15: 114, 10: 96, 5: 74, 2.5: 60, 1.25: 48 };
  return <figure className="plates" aria-label={`Each side: ${side.join(', ') || 'nothing'} kg`}><div><i className="sleeve" />{side.map((p, i) => <b key={i} data-p={p} style={{ height: H[p] }}>{p}</b>)}<i className="tip-end" /></div><figcaption>Each side{bar ? `, on a ${bar} kg bar` : ''}{left ? `. ${left} kg cannot be loaded` : ''}</figcaption></figure>;
}
/** A big number with minus and plus. Hold a button to go faster, or tap the number to type it. */
function Step({ value, onChange, by, first, unit, label, int }) {
  const now = useRef(value), t = useRef(null), ran = useRef(false); now.current = value;
  const bump = (d) => { const n = now.current == null ? first : Math.max(int ? 1 : 0, Math.round((now.current + d * by) * 100) / 100); now.current = n; onChange(n); buzz(5); };
  const stop = () => { clearTimeout(t.current); t.current = null; }; useEffect(() => stop, []);
  const hold = (d) => ({ onPointerDown: () => { stop(); ran.current = false; let n = 0; const go = () => { ran.current = true; bump(d); t.current = setTimeout(go, n++ < 6 ? 130 : 60); }; t.current = setTimeout(go, 420); }, onPointerUp: stop, onPointerLeave: stop, onPointerCancel: stop, onContextMenu: (e) => e.preventDefault(), onClick: () => { stop(); if (ran.current) ran.current = false; else bump(d); } });
  return <div className="stepper"><button {...hold(-1)} aria-label={`Less ${unit}`}><Icon n="minus" size={22} /><Buzz /></button><label><Num value={value} int={int} onChange={onChange} label={label} /><small>{unit}</small></label><button {...hold(1)} aria-label={`More ${unit}`}><Icon n="plus" size={22} /><Buzz /></button></div>;
}
function Num({ value, onChange, label, int }) {
  const [v, setV] = useState(value ?? '');
  useEffect(() => { if (num(v) !== value) setV(value ?? ''); }, [value]);
  return <input className="num" inputMode={int ? 'numeric' : 'decimal'} value={v} data-n={String(v).length} placeholder="–" aria-label={label} enterKeyHint="done" onKeyDown={(e) => { if (e.key === 'Enter') e.target.blur(); }} onFocus={(e) => e.target.select()} onChange={(e) => { setV(e.target.value); const n = num(e.target.value); onChange(int && n !== null ? Math.round(n) : n); }} />;
}

/** The finish screen: what you trained, how much, and what you beat. */
export function Done() {
  const { state } = useApp(), log = state.logs.findLast((l) => !l.quick), [card, setCard] = useState(null);
  if (!log) return <main className="fail"><h1>No workouts yet</h1><p>Your first one shows up here.</p><a className="go" href="#/">Start</a></main>;
  const ids = Object.keys(log.sets).filter((id) => EXERCISES[id] && log.sets[id].some((s) => s.done)), prs = records(state.logs, log), kg = volume(log), name = SESSIONS[log.session]?.name || 'Workout', big = word({ id: log.session, items: ids.map((id) => ({ id, sets: 1 })) });
  const primary = [...new Set(ids.flatMap((id) => EXERCISES[id].primary))], secondary = [...new Set(ids.flatMap((id) => EXERCISES[id].secondary))].filter((m) => !primary.includes(m));
  const best = ids.filter((id) => !prs.includes(id)), item = (id) => <li key={id}><a href={`#/exercise/${id}`}><Thumb id={id} /><strong className="num">{show(topSet(log.sets[id]), EXERCISES[id])}</strong><small>{EXERCISES[id].name}</small></a></li>;
  const run = async () => { await stage.body({ highlight: { primary, secondary }, growth: shape(state), spin: 0.5, view: { az: 24, pol: 86, r: 0.68, at: [0, -0.03, 1.12] } }); setTimeout(() => stage.pump(0.016), 350); setCard(await shareCard({ word: big, title: name, stats: [[doneSets(log), 'sets'], ...(kg > 0 ? [[Math.round(kg).toLocaleString('en-US'), 'kg']] : []), [log.minutes, 'min']], records: prs.length }).catch(() => null)); };
  const share = async () => { try { if (navigator.canShare?.({ files: [card] })) await navigator.share({ files: [card] }); else { const a = document.createElement('a'); a.href = URL.createObjectURL(card); a.download = card.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); } } catch { /* closed without sharing */ } };
  return (
    <main className="today finished">
      <StageView className="cover" label="Muscles you trained" deps={[log.id]} run={run}><Flex className="word">Done</Flex>
        <div className="cover-top"><header><a className="dot glass" href="#/" aria-label="Close"><Icon n="x" size={18} /></a>{card && <button className="dot glass" onClick={share} aria-label="Share this workout"><Icon n="share" size={21} /></button>}</header></div>
        <div className="cover-t"><header><h1>{name}</h1></header><dl className="tally">{[[doneSets(log), 'sets'], ...(kg > 0 ? [[kg, 'kg moved']] : []), [log.minutes, 'min']].map(([n, l]) => <div key={l}><dd className="num"><Roll value={n} from={0} /></dd><dt>{l}</dt></div>)}</dl><a className="go wide" data-tone="light" href="#/food">Eat now</a></div></StageView>
      <div className="sheet">
        {prs.length > 0 && <section><Sec title={prs.length === 1 ? 'New record' : `${prs.length} new records`}><Icon n="trophy" size={26} /></Sec><ul className="row big">{prs.map(item)}</ul></section>}
        {best.length > 0 && <section><Sec title="Your best sets" /><ul className="row">{best.map(item)}</ul></section>}
        <a className="nudge" href="#/body"><Icon n="chart" size={28} /><b>See your progress</b><Icon n="right" size={16} /></a>
      </div>
    </main>
  );
}
