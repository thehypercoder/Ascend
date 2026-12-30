import React from 'react';
import { useApp } from '../context.js';
import { StageView, Controls } from './Stage.jsx';
import { BackButton, Icon, Sec, Spark } from './ui.jsx';
import { stage } from '../three/stage.js';
import { EXERCISES } from '../data/exercises.js';
import { history } from '../data/progress.js';
import { topSet } from '../data/tools.js';
import names from '../data/muscle-names.json';
import { nice } from '../api.js';

const list = (ids) => [...new Set(ids.map((i) => names[i]))];
export const show = (s, e) => (s.kg ? `${s.kg} kg × ${s.reps}` : `${s.reps} ${e.unit ? 's' : 'reps'}`);
export function Exercise({ id }) {
  const { state } = useApp(), e = EXERCISES[id];
  if (!e) return <main className="fail"><h1>Exercise not found</h1><a className="go" href="#/train/exercises">See all exercises</a></main>;
  const h = history(state.logs, id), val = (x) => x.v || Math.max(...x.sets.map((s) => s.reps)), best = h.length ? h.reduce((a, b) => (val(b) > val(a) ? b : a)) : null, main = list(e.primary);
  return (
    <main className="exercise">
      <StageView className="demo tall" label={e.own ? `Muscles trained by ${e.name}` : `3D simulation of ${e.name}`} deps={[id]} run={() => (e.own ? stage.body({ highlight: { primary: e.primary, secondary: [] }, view: { az: e.group === 'Back' ? 156 : 24, pol: 85, r: 0.96, at: [0, -0.03, 0.88] } }) : stage.exercise(id, e))}><BackButton to="#/train/exercises" />{!e.own && <Controls />}</StageView>
      <div className="sheet">
        <header><h1>{e.name}</h1><ul className="tags">{main.map((m) => <li key={m} className="main">{m}</li>)}{list(e.secondary).filter((m) => !main.includes(m)).map((m) => <li key={m}>{m}</li>)}</ul></header>
        {best && <section className="best card"><header><div><small>Your best</small><strong className="num">{show(topSet(best.sets), e)}</strong></div><small>{nice(best.date)}</small></header>{h.length > 1 && <Spark points={h.map((x) => ({ x: Date.parse(x.date), y: val(x) }))} h={96} dots label={`Strength over ${h.length} workouts`} />}</section>}
        {e.own ? <p className="sub">Your own exercise. Your weights and records are tracked like the others.</p> : <section><Sec title="How to do it" /><ol className="cues">{e.cues.map((c) => <li key={c}>{c}</li>)}</ol><p className="avoid"><Icon n="prohibit" size={22} /><span><b>Avoid</b> {e.avoid}</span></p></section>}
        {h.length > 0 && <section><Sec title="Last times" /><ul className="past">{h.slice(-4).reverse().map((x) => <li key={x.date}><b>{nice(x.date)}</b><span>{x.sets.map((s, i) => <em key={i} className="num">{s.kg ? `${s.kg}×` : ''}{s.reps}</em>)}</span></li>)}</ul></section>}
        {!e.home && !e.station.sure && <p className="note">Your gym may not have this machine. You can swap it during the workout.</p>}
      </div>
    </main>
  );
}
