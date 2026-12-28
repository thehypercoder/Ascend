import React, { useEffect, useRef, useState } from 'react';
import { stage } from '../three/stage.js';

/** Puts the shared 3D figure on screen. `run` tells the stage what to show; it re-runs when `deps` change. */
export function StageView({ run, deps = [], label, children, className = '' }) {
  const ref = useRef(null), [load, setLoad] = useState(stage.x?.state.ready ? 'ready' : 'loading'), [tip, setTip] = useState(null);
  useEffect(() => {
    const el = ref.current; stage.mount(el); stage.touchScroll = true;
    stage.canvas.setAttribute('aria-label', label);
    stage.load().then(() => setLoad('ready'), () => setLoad('failed'));
    stage.onPick = (m) => setTip(m);
    return () => { stage.onPick = null; stage.unmount(el); };
  }, []);
  useEffect(() => { setTip(null); stage.canvas.setAttribute('aria-label', label); stage.load().then(run, () => {}); }, deps);
  return (
    <div className={`stage ${className}`} ref={ref}>
      {load === 'loading' && <Loading />}
      {load === 'failed' && <p className="stage-note">The 3D view could not start. Reload the page, or try another browser.</p>}
      {tip && <div className="tip" role="status"><b>{tip.name}</b>{tip.commonName && tip.commonName !== tip.name && <span>{tip.commonName}</span>}<button onClick={() => setTip(null)} aria-label="Close">×</button></div>}
      {children}
    </div>
  );
}

/** The model is a few megabytes, so the first visit shows how far along it is. */
function Loading() {
  const [k, setK] = useState(0);
  useEffect(() => { const i = setInterval(() => setK(stage.progress), 120); return () => clearInterval(i); }, []);
  return <p className="stage-note" role="status"><i className="load-bar"><i style={{ width: `${Math.max(4, k * 100)}%` }} /></i><span className="sr">Loading the 3D body</span></p>;
}
const PHASE = { concentric: 'Lift', hold: 'Squeeze', eccentric: 'Lower', stretch: 'Stretch' };
/** Play, scrub, slow motion and camera angles for an exercise. */
export function Controls({ views = true }) {
  const [on, setOn] = useState(true), [slow, setSlow] = useState(false), [phase, setPhase] = useState(null), [view, setView] = useState('3D');
  const bar = useRef(null);
  useEffect(() => stage.on('playback', (p) => { if (!p) return; setPhase(p.phase); if (bar.current && document.activeElement !== bar.current) bar.current.value = p.progress; }), []);
  const V = [['3D', null], ['Front', 0], ['Side', 90], ['Back', 180]];
  return (
    <div className="controls">
      {views && <div className="seg" role="group" aria-label="Camera">{V.map(([n, a]) => <button key={n} aria-pressed={view === n} onClick={() => { setView(n); stage.look(a); }}>{n}</button>)}</div>}
      <div className="transport">
        <button className="round" onClick={() => { stage.play(!on); setOn(!on); }} aria-label={on ? 'Pause' : 'Play'}><svg viewBox="0 0 24 24"><path d={on ? 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z' : 'M8 5l11 7-11 7z'} /></svg></button>
        <input ref={bar} type="range" min="0" max="0.999" step="0.001" defaultValue="0" aria-label="Position in the rep" onInput={(e) => { stage.play(false); setOn(false); stage.seek(+e.target.value); }} onPointerUp={(e) => e.target.blur()} />
        <span className="phase" data-p={phase}>{PHASE[phase] || ''}</span>
        <button className="chip" aria-pressed={slow} onClick={() => { stage.speed(slow ? 1 : 0.35); setSlow(!slow); }}>Slow</button>
      </div>
    </div>
  );
}
