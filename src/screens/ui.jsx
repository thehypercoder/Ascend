import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { asset } from '../api.js';
import { EXERCISES } from '../data/exercises.js';
import { RANGE } from '../data/body.js';
import { ICONS } from './icons.js';

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const n0 = (n) => Math.round(n).toLocaleString('en-US');
export const Icon = ({ n, size = 22, fill }) => { const d = ICONS[n]; return <svg className="icon" viewBox="0 0 256 256" width={size} height={size} aria-hidden="true"><path d={Array.isArray(d) ? d[fill ? 1 : 0] : d} /></svg>; };
export const Mark = () => <svg className="mark" viewBox="0 0 32 32" aria-hidden="true"><path d="M16 6 27 26h-6l-5-9.6L11 26H5z" /></svg>;

/** The small tick you feel on an iPhone. Safari only gives it when a real tap flips a switch, so an unseen one lies over the button. */
const IPHONE = /iPhone/.test(navigator.userAgent);
export const Buzz = () => (IPHONE ? <label className="buzz" aria-hidden="true"><input type="checkbox" switch="" tabIndex={-1} onClick={(e) => e.stopPropagation()} /></label> : null);
export const buzz = (ms = 10) => { try { navigator.vibrate?.(ms); } catch { /* not on this phone */ } };

export const Thumb = ({ id }) => EXERCISES[id]?.own ? <span className="thumb mine"><Icon n={EXERCISES[id].group === 'Cardio' ? 'flame' : 'dumbbell'} size={30} /></span> : <img className="thumb" src={asset(`/thumbs/${id}.webp`)} alt="" loading="lazy" width="360" height="360" />;
/** A number with its unit. */
export const Stat = ({ value, unit, label }) => <span className="stat" aria-label={label}><b>{value}</b>{unit && <small>{unit}</small>}</span>;

/** A word that flexes to the full width of its box: the width axis of the typeface does the lifting. */
export function Flex({ children: word, className = '' }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current, [show, probe] = el.children; let on = true;
    const fit = () => {
      const W = el.clientWidth, H = el.clientHeight; if (!on || !W || !H) return;
      const at = (w) => { probe.style.fontStretch = `${w}%`; return probe.offsetWidth; }, size = H / 0.7, need = (W / size) * 100, a = at(62), b = at(100), c = at(125);      // a capital is 0.7 of its size tall
      const wd = need <= a ? 62 : need >= c ? 125 : need < b ? 62 + ((need - a) / (b - a)) * 38 : 100 + ((need - b) / (c - b)) * 25;
      show.style.fontSize = `${need < a ? (size * need) / a : size}px`; show.style.fontStretch = `${wd}%`;
    };
    fit(); document.fonts?.ready.then(fit); const ro = new ResizeObserver(fit); ro.observe(el);
    return () => { on = false; ro.disconnect(); };
  }, [word]);
  return <span className={`flex ${className}`} ref={ref} aria-hidden="true"><span>{word}</span><i>{word}</i></span>;
}
/** A number that rolls to its new value. */
export function Roll({ value, from }) {
  const [v, setV] = useState(from ?? value), now = useRef(from ?? value);
  useEffect(() => {
    if (calm() || document.hidden) { now.current = value; setV(value); return; }
    const a = now.current, t0 = performance.now(), ms = Math.min(900, 300 + Math.abs(value - a) * 0.5); let id = 0;
    const step = (t) => { const k = Math.min(1, Math.max(0, (t - t0) / ms)); now.current = a + (value - a) * (1 - (1 - k) ** 4); setV(now.current); if (k < 1) id = requestAnimationFrame(step); };
    id = requestAnimationFrame(step); return () => cancelAnimationFrame(id);
  }, [value]);
  return <>{n0(v)}</>;
}
/** A progress ring. Past the target, the surplus shows in ember on a second lap. */
export function Ring({ value, max, size = 72, width = 8, color = 'var(--red)', children, label }) {
  const r = (size - width) / 2, c = 2 * Math.PI * r, k = max ? value / max : 0, arc = (f, col) => <circle className="arc" cx={size / 2} cy={size / 2} r={r} stroke={col} strokeWidth={width} strokeDasharray={`${c * Math.min(1, f)} ${c}`} strokeLinecap="round" transform={`rotate(-90 ${size / 2} ${size / 2})`} />;
  return <span className="ring" style={{ width: size }} role="img" aria-label={label}><svg viewBox={`0 0 ${size} ${size}`}><circle cx={size / 2} cy={size / 2} r={r} stroke="var(--track)" strokeWidth={width} />{k > 0.004 && arc(k, color)}{k > 1.05 && arc(k - 1, 'var(--ember)')}</svg><span>{children}</span></span>;
}
export const Seg = ({ list, value, onChange, label }) => <div className="seg" role="group" aria-label={label}>{list.map(([k, n]) => <button type="button" key={k} aria-pressed={k === value} onClick={() => onChange(k)}>{n}</button>)}</div>;
/** Page sections, as links so that Back works. */
export const Tabs = ({ base, list, at, label }) => <nav className="seg tabs" aria-label={label}>{list.map(([k, n]) => <a key={k} href={`#/${base}${k && `/${k}`}`} aria-current={(at || '') === k ? 'page' : undefined}>{n}</a>)}</nav>;
/** Small round choices you can combine or switch, like filters. */
export const Chips = ({ list, value, onChange, label }) => <div className="chips" role="group" aria-label={label}>{list.map(([k, n]) => <button type="button" className="chip" key={k} aria-pressed={k === value} onClick={() => onChange(k)}>{n}</button>)}</div>;
/** The title of a part of a page, with one thing to do beside it. */
export const Sec = ({ title, sub, children }) => <header className="sec"><div><h2>{title}</h2>{sub && <p>{sub}</p>}</div>{children}</header>;
/** A line of numbers over time. points: [{x: ms, y}]. `trend` draws a calm average through single dots. */
export function Spark({ points, h = 60, w: W = 300, label, dots, trend }) {
  const mean = trend ? points.map((p) => { const near = points.filter((q) => Math.abs(q.x - p.x) <= 4 * 864e5); return { x: p.x, y: near.reduce((s, q) => s + q.y, 0) / near.length }; }) : points;
  const lo = Math.min(...points.map((p) => p.y)), hi = Math.max(...points.map((p) => p.y)), pad = Math.max((hi - lo) * 0.18, hi * 0.004, 0.2), a = points[0].x, z = points.at(-1).x;
  const X = (p) => 5 + (z > a ? (p.x - a) / (z - a) : 1) * (W - 10), Y = (p) => h - 6 - ((p.y - lo + pad) / (hi - lo + 2 * pad)) * (h - 12), d = mean.map((p, i) => `${i ? 'L' : 'M'}${X(p).toFixed(1)} ${Y(p).toFixed(1)}`).join('');
  return <svg className="spark" viewBox={`0 0 ${W} ${h}`} role="img" aria-label={label}>{points.length > 1 && <><path className="fill" d={`${d}L${X(points.at(-1))} ${h}L${X(points[0])} ${h}z`} /><path d={d} /></>}{trend && points.map((p, i) => <circle key={i} className="raw" cx={X(p)} cy={Y(p)} r={1.7} />)}{(dots ? mean : mean.slice(-1)).map((p, i, l) => <circle key={`m${i}`} cx={X(p)} cy={Y(p)} r={i === l.length - 1 ? 4.2 : 2.2} />)}</svg>;
}
/** Sets a week per muscle. The lit band on every line is the range that works well for most people. */
export function Load({ rows }) {
  const max = Math.max(24, ...rows.map(([, n]) => n));
  return <ul className="load" style={{ '--a': RANGE[0] / max, '--b': RANGE[1] / max }}>{rows.map(([name, n]) => <li key={name} data-in={n >= RANGE[0] || undefined}><span>{name}</span><i><i style={{ width: `${Math.min(100, (n / max) * 100)}%` }} /></i><b className="num">{Number.isInteger(n) ? n : n.toFixed(1)}</b></li>)}</ul>;
}
/** A panel that slides up over the page. */
export function Drawer({ title, close, children }) {
  const ref = useRef(null); useEffect(() => { const d = ref.current; d.showModal(); return () => d.close(); }, []);
  return <dialog className="drawer" ref={ref} aria-label={title} onCancel={(e) => { e.preventDefault(); close(); }} onClick={(e) => { if (e.target === ref.current) close(); }}><div><header><h2>{title}</h2><button className="x" onClick={close} aria-label="Close"><Icon n="x" size={16} /></button></header>{children}</div></dialog>;
}
export const back = (to) => () => { if (window.history.length > 1) window.history.back(); else location.hash = to; };
export const BackButton = ({ to }) => <button className="back glass" onClick={back(to)} aria-label="Back"><Icon n="left" size={20} /></button>;
