import React, { useEffect, useRef, useState } from 'react';
import { stage } from '../three/stage.js';
import { Icon } from './ui.jsx';

/** Puts the shared 3D figure on screen. `run` tells the stage what to show; it re-runs when `deps` change. */
export function StageView({ run, deps = [], label, children, className = '' }) {
  const ref = useRef(null), [load, setLoad] = useState(stage.x?.state.ready ? 'ready' : 'loading'), [tip, setTip] = useState(null), [tries, setTries] = useState(0);
  useEffect(() => {
    const el = ref.current; let on = true; stage.mount(el); stage.touchScroll = true;
    stage.load().then(() => { if (on) setLoad('ready'); }, () => { if (on) (tries ? setLoad('failed') : setTimeout(() => on && setTries(1), 1200)); });      // a phone short of memory gets a second try
    stage.onPick = (m) => setTip(m);
    return () => { on = false; stage.onPick = null; stage.unmount(el); };
  }, [tries]);
  useEffect(() => { setTip(null); stage.canvas.setAttribute('aria-label', label); stage.load().then(run, () => {}); }, [...deps, tries]);
  // a cover fades as the page slides over it, and the figure rests once it is out of sight
  useEffect(() => {
    if (!className.includes('cover')) return; const el = ref.current; let off = false, last = -1;
    const f = () => { const k = Math.min(1, Math.max(0, scrollY / (el.clientHeight * 0.62))), gone = scrollY > el.clientHeight - 40; if (Math.abs(k - last) > 0.004 || k === 0 || k === 1) el.style.setProperty('--k', (last = k).toFixed(3)); if (gone !== off && stage.host === el && stage.x) { off = gone; if (gone) stage.x.stop(); else stage.x.start(); } };
    f(); addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f);
  }, []);
  return (
    <div className={`stage ${className}`} ref={ref}>
      {load === 'loading' && <Loading />}
      {load === 'failed' && <p className="stage-note">The 3D view could not start. Reload the page, or try another browser.</p>}
      {tip && <div className="tip glass" role="status"><b>{tip.name}</b>{tip.commonName && tip.commonName !== tip.name && <span>{tip.commonName}</span>}<button onClick={() => setTip(null)} aria-label="Close"><Icon n="x" size={16} /></button></div>}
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
/** Slow motion only, for the workout. */
export function Slow() {
  const [on, setOn] = useState(false);
  return <button className="slowmo glass" aria-pressed={on} onClick={() => { stage.speed(on ? 1 : 0.35); setOn(!on); }}>Slow</button>;
}
const PHASE = { concentric: 'Lift', hold: 'Squeeze', eccentric: 'Lower', stretch: 'Stretch' };
/** Play, scrub, slow motion and camera angles for an exercise. */
export function Controls() {
  const [on, setOn] = useState(true), [slow, setSlow] = useState(false), [phase, setPhase] = useState(null), [view, setView] = useState('3D');
  const bar = useRef(null);
  useEffect(() => stage.on('playback', (p) => { if (!p) return; setPhase(p.phase); if (bar.current && document.activeElement !== bar.current) { bar.current.value = p.progress; bar.current.style.setProperty('--v', p.progress); } }), []);
  const V = [['3D', null], ['Front', 0], ['Side', 90], ['Back', 180]];
  return (
    <div className="controls">
      <div className="seg glass" role="group" aria-label="Camera">{V.map(([n, a]) => <button key={n} aria-pressed={view === n} onClick={() => { setView(n); stage.look(a); }}>{n}</button>)}</div>
      <div className="player glass">
        <button onClick={() => { stage.play(!on); setOn(!on); }} aria-label={on ? 'Pause' : 'Play'}><Icon n={on ? 'pause' : 'play'} size={22} /></button>
        <input ref={bar} type="range" min="0" max="0.999" step="0.001" defaultValue="0" aria-label="Position in the rep" onInput={(e) => { stage.play(false); setOn(false); stage.seek(+e.target.value); e.target.style.setProperty('--v', e.target.value); }} onPointerUp={(e) => e.target.blur()} />
        <span className="phase" data-p={phase}>{PHASE[phase] || ''}</span>
        <button className="slow" aria-pressed={slow} onClick={() => { stage.speed(slow ? 1 : 0.35); setSlow(!slow); }}>Slow</button>
      </div>
    </div>
  );
}
