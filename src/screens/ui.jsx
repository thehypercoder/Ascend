import React from 'react';
import { asset } from '../api.js';
import { EXERCISES } from '../data/exercises.js';

const D = {
  dumbbell: 'M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12', stack: 'M12 4 3 9l9 5 9-5zM3 14l9 5 9-5', clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2', swap: 'M4 8h13l-3-3M20 16H7l3 3', flame: 'M12 21c4 0 6.5-2.6 6.5-6.2 0-4.4-3.5-6-4-10.8-3 1.4-4.3 4-4.2 6.6C9 10 8.400 9 8.300 7.800 6.600 9.400 5.500 12 5.500 14.800 5.500 18.400 8 21 12 21z', plate: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 14.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z', camera: 'M4 8h3.500L9 5.500h6L16.500 8H20v11H4zM12 16.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7z', pen: 'M5 19l1-4L16.500 4.500l3 3L9 18z', plus: 'M12 5v14M5 12h14', trophy: 'M8 4h8v6a4 4 0 0 1-8 0zM8 6H4.500c0 3 1.500 5 3.800 5M16 6h3.500c0 3-1.500 5-3.800 5M12 14v3M8.500 20h7M10 17h4', check: 'M5 12.500 10 17.500 19.500 7', info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 7.800v.1', chart: 'M4 19h16M6 15l4-5 3 3 5-7', calendar: 'M5 5h14v15H5zM5 10h14M9 3v4M15 3v4', home: 'M4 11 12 4l8 7v9h-5v-6H9v6H4z', up: 'M12 19V5M6 11l6-6 6 6', target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16.500a4.500 4.500 0 1 0 0-9 4.500 4.500 0 0 0 0 9zM12 12v.1', bed: 'M3 18V7M3 15h18v3M21 15v-2a3 3 0 0 0-3-3H9v5M6 12v.1', cart: 'M3 5h2.500l2 10h10l2-7H6.500M9 19.500v.1M16 19.500v.1',
};
export const Icon = ({ n, size = 22 }) => <svg className="icon" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true"><path d={D[n]} /></svg>;
export const Thumb = ({ id }) => EXERCISES[id]?.own ? <span className="thumb mine"><Icon n={EXERCISES[id].group === 'Cardio' ? 'flame' : 'dumbbell'} size={34} /></span> : <img className="thumb" src={asset(`/thumbs/${id}.webp`)} alt="" loading="lazy" width="360" height="360" />;
/** Icon, number, unit. */
export const Stat = ({ icon, value, unit, label }) => <span className="stat" aria-label={label}><Icon n={icon} /><b>{value}</b>{unit && <small>{unit}</small>}</span>;

/** A progress ring. Past the target, the surplus shows in amber on a second lap. */
export function Ring({ value, max, size = 72, width = 8, color = 'var(--red)', children, label }) {
  const r = (size - width) / 2, c = 2 * Math.PI * r, k = max ? value / max : 0, arc = (f, col) => <circle cx={size / 2} cy={size / 2} r={r} stroke={col} strokeWidth={width} strokeDasharray={`${c * Math.min(1, f)} ${c}`} strokeLinecap="round" transform={`rotate(-90 ${size / 2} ${size / 2})`} />;
  return <span className="ring" style={{ width: size }} role="img" aria-label={label}><svg viewBox={`0 0 ${size} ${size}`}><circle cx={size / 2} cy={size / 2} r={r} stroke="#2a1c1f" strokeWidth={width} />{k > 0.004 && arc(k, color)}{k > 1.05 && arc(k - 1, 'var(--amber)')}</svg><span>{children}</span></span>;
}
export const Seg = ({ list, value, onChange, label }) => <div className="seg" role="group" aria-label={label}>{list.map(([k, n]) => <button type="button" key={k} aria-pressed={k === value} onClick={() => onChange(k)}>{n}</button>)}</div>;
/** Page sections, as links so that Back works. */
export const Tabs = ({ base, list, at, label }) => <nav className="seg tabs" aria-label={label}>{list.map(([k, n]) => <a key={k} href={`#/${base}${k && `/${k}`}`} aria-current={(at || '') === k ? 'page' : undefined}>{n}</a>)}</nav>;
/** Exercises as pictures you swipe through. */
export const Strip = ({ items, wrap }) => <ul className={`strip${wrap ? ' wrap' : ''}`}>{items.map((i) => <li key={i.id}><a href={`#/exercise/${i.id}`}><Thumb id={i.id} /><b>{EXERCISES[i.id].name}</b><small>{i.sets} × {i.reps[0]}–{i.reps[1]}{EXERCISES[i.id].unit || ''}{i.boosted && <em> +1 set</em>}{i.swapped && <em> yours</em>}</small></a></li>)}</ul>;
/** A line of numbers over time. points: [{x: ms, y}]. */
export function Spark({ points, h = 60, w: W = 300, label, dots }) {
  const lo = Math.min(...points.map((p) => p.y)), hi = Math.max(...points.map((p) => p.y)), pad = Math.max((hi - lo) * 0.18, hi * 0.004, 0.2), a = points[0].x, z = points.at(-1).x;
  const X = (p) => 5 + (z > a ? (p.x - a) / (z - a) : 1) * (W - 10), Y = (p) => h - 6 - ((p.y - lo + pad) / (hi - lo + 2 * pad)) * (h - 12), d = points.map((p, i) => `${i ? 'L' : 'M'}${X(p).toFixed(1)} ${Y(p).toFixed(1)}`).join('');
  return <svg className="spark" viewBox={`0 0 ${W} ${h}`} role="img" aria-label={label}>{points.length > 1 && <><path className="fill" d={`${d}L${X(points.at(-1))} ${h}L${X(points[0])} ${h}z`} /><path d={d} /></>}{(dots ? points : points.slice(-1)).map((p, i, l) => <circle key={i} cx={X(p)} cy={Y(p)} r={i === l.length - 1 ? 4.5 : 2.4} />)}</svg>;
}
export const back = (to) => () => { if (window.history.length > 1) window.history.back(); else location.hash = to; };
export const BackButton = ({ to }) => <button className="back" onClick={back(to)} aria-label="Back"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" /></svg></button>;
