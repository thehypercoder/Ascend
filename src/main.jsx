import './native.js';      // first: it sets up what the rest needs inside the iPhone app
import React, { useEffect, useLayoutEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/archivo/wdth.css';
import './app.css';
import * as db from './api.js';
import { AI, PROFILES, whoIsHere, needsInstall } from './web.js';
import { Account } from './screens/Account.jsx';
import { validProfile } from './data/food.js';
import { Start } from './screens/Start.jsx';
import { Ctx } from './context.js';
import { Today, Train } from './screens/Home.jsx';
import { Exercise } from './screens/Exercises.jsx';
import { Workout, Done } from './screens/Workout.jsx';
import { Food } from './screens/Food.jsx';
import { Coach } from './screens/Coach.jsx';
import { Body } from './screens/Body.jsx';

const TABS = [['', 'Today', 'M4 11 12 4l8 7v9h-5v-6H9v6H4z'], ['train', 'Train', 'M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12'], ['food', 'Food', 'M7 3v8M4.5 3v5a2.5 2.5 0 0 0 5 0V3M7 11v10M17 21v-7h-3c0-6 1-10 3-11z'], ['coach', 'Coach', 'M5 5h14v11h-7l-4 4v-4H5z'], ['body', 'Body', 'M12 7a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM5 10l7-1 7 1-3 5v6H8v-6z']].filter(([k]) => AI || k !== 'coach').map((t) => (AI || t[0] !== 'body' ? t : ['body', 'Progress', 'M4 19h16M6 15l4-5 3 3 5-7']));

// Only #/… is a page of the app. The QR code's link ends in another # part, which keeps iPhones from opening the Claude app.
const path = () => (location.hash.startsWith('#/') ? location.hash.slice(2) : '');
/** If one page breaks, the rest of the app keeps working. */
class Safe extends React.Component {
  state = { broken: false };
  static getDerivedStateFromError() { return { broken: true }; }
  render() { return this.state.broken ? <main className="fail"><h1>This page didn't load</h1><p>Your data is safe.</p><button className="go" onClick={() => location.reload()}>Try again</button></main> : this.props.children; }
}
// Going back puts you where you were on that page. A new page starts at the top.
history.scrollRestoration = 'manual';
const seen = {}, visit = () => { const k = history.state?.k; if (k) return k; const n = `${Date.now()}${Math.random()}`; history.replaceState({ k: n }, ''); return n; };
let here = visit(); addEventListener('scroll', () => { seen[here] = scrollY; }, { passive: true });
function App({ who, isNew }) {
  const [state, setState] = useState(null), [error, setError] = useState(null);
  const [{ route, y }, setRoute] = useState({ route: path(), y: 0 });
  useLayoutEffect(() => { scrollTo(0, y); }, [route, y]);
  useEffect(() => db.onChange(setState, setError), []);
  useEffect(() => { db.getState().then(async (s) => {
    if (!isNew) return setState(s);
    if (!validProfile(s.profile) && !s.logs.length && !s.foods.length) s = await db.newcomer(db.today());      // someone new sets up their own plan first
    setState(s);
  }).catch((e) => setError(e.message)); const f = () => { here = visit(); setRoute({ route: path(), y: seen[here] || 0 }); setError(null); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  const [, wake] = useState(''); useEffect(() => { const f = () => { if (!document.hidden) wake(db.today()); }; document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); }, []);      // left open overnight: show the new day
  if (error && !state) return <main className="fail"><h1>Ascend can't load</h1><p>{error}</p><button className="go" onClick={() => location.reload()}>Try again</button></main>;
  if (!state) return <main className="boot" role="status"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 6 27 26h-6l-5-9.6L11 26H5z" /></svg><span className="sr">Loading Ascend</span></main>;
  if (state.own?.setup) return <Ctx.Provider value={{ state, setState, setError, who }}><Safe><div className="alone"><Start /></div></Safe>{error && <div className="toast" role="alert"><span>{error}</span><button onClick={() => setError(null)}>Dismiss</button></div>}</Ctx.Provider>;
  const [page, id, ...more] = route.split('/');
  const screens = { train: () => <Train tab={id} />, exercise: () => <Exercise key={id} id={id} />, workout: () => <Workout key={id || 'now'} kind={id} />, done: () => <Done />, food: () => <Food tab={id} rest={more} />, ...(AI ? { coach: () => <Coach /> } : {}), body: () => <Body tab={id} />, ...(PROFILES ? { start: () => <Start /> } : {}) };
  const screen = (screens[page] || (() => <Today />))(), tab = { exercise: 'train', start: 'train', workout: '', done: '' }[page] ?? page ?? '';
  return (
    <Ctx.Provider value={{ state, setState, setError, who }}>
      <nav className="nav" aria-label="Main">
        <a className="brand" href="#/" aria-label="Ascend, today"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 6 27 26h-6l-5-9.6L11 26H5z" /></svg><span>Ascend</span></a>
        {TABS.map(([k, name, d]) => <a key={k} href={`#/${k}`} aria-current={tab === k ? 'page' : undefined} onClick={() => { if (route === k) scrollTo({ top: 0, behavior: 'smooth' }); }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>{name}</a>)}
      </nav>
      <Safe key={route}>{screen}</Safe>
      {error && <div className="toast" role="alert"><span>{error}</span><button onClick={() => setError(null)}>Dismiss</button></div>}
    </Ctx.Provider>
  );
}
/** The public link on an iPhone, opened in Safari. */
const Install = () => <main className="install"><img src="./icon.png" alt="" width="96" height="96" /><h1>Get Ascend</h1><ol><li>Tap <b>Share</b> <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2" /></svg>. If you do not see it, first tap the button beside the address, or <b>…</b>.</li><li>Tap <b>Add to Home Screen</b>, then <b>Add</b>. It may be under <b>View More</b>.</li><li>Open <b>Ascend</b> from your home screen.</li></ol><p>Everything you log stays on your phone.</p></main>;
/** Create a profile or log in first. The Mac version has one user and skips this. */
function Gate() {
  const [here, setHere] = useState(null), [who, setWho] = useState(null), [broken, setBroken] = useState(false);
  useEffect(() => { whoIsHere().then((h) => { setHere(h); setWho(h.me); }, () => setBroken(true)); }, []);
  if (broken) return <main className="fail"><h1>Ascend can't load</h1><p>Your phone did not open the saved data. Private browsing can cause this.</p><button className="go" onClick={() => location.reload()}>Try again</button></main>;
  if (!here) return <main className="boot" role="status"><span className="sr">Loading Ascend</span></main>;
  return who ? <App who={who.name} isNew={who.isNew} /> : <Account names={here.names} onIn={setWho} />;
}
createRoot(document.getElementById('root')).render(needsInstall() ? <Install /> : PROFILES ? <Gate /> : <App />);
