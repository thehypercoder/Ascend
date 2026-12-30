import './native.js';      // first: it sets up what the rest needs inside the iPhone app
import React, { useEffect, useLayoutEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import '@fontsource-variable/archivo/wdth.css';
import './app.css';
import * as db from './api.js';
import { AI, PROFILES, whoIsHere, needsInstall } from './web.js';
import { Account, Hero } from './screens/Account.jsx';
import { validProfile } from './data/food.js';
import { live } from './data/tools.js';
import { Start } from './screens/Start.jsx';
import { Ctx } from './context.js';
import { Today, Train } from './screens/Home.jsx';
import { Exercise } from './screens/Exercises.jsx';
import { Workout, Done, Mini } from './screens/Workout.jsx';
import { Food } from './screens/Food.jsx';
import { Coach } from './screens/Coach.jsx';
import { Body } from './screens/Body.jsx';
import { Me } from './screens/Me.jsx';
import { Icon, Mark, calm } from './screens/ui.jsx';

const TABS = [['', 'Today', 'home'], ['train', 'Train', 'dumbbell'], ['food', 'Food', 'food'], ...(AI ? [['coach', 'Coach', 'coach'], ['body', 'Body', 'person']] : [['body', 'Progress', 'chart']])];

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
let here = visit(), swiped = false; addEventListener('scroll', () => { seen[here] = scrollY; }, { passive: true });
addEventListener('popstate', (e) => { swiped = !!e.hasUAVisualTransition; });      // the phone already slid the page away: do not animate it twice

/** Where a page belongs: its tab, and how deep it is in it. */
const TAB = { exercise: 'train', start: 'train', workout: '', done: '' };
const place = (r) => { const [page, a] = r.split('/'); return { tab: TAB[page] ?? page ?? '', deep: ['exercise', 'start', 'me'].includes(page) || (page === 'food' && ['meal', 'dish'].includes(a)) ? 1 : ['workout', 'done'].includes(page) ? 2 : 0 }; };
const move = (from, to) => { const a = place(from), b = place(to); return b.deep === 2 || a.deep === 2 ? (b.deep >= a.deep ? 'up' : 'down') : b.deep > a.deep ? 'in' : b.deep < a.deep ? 'out' : 'tab'; };

function App({ who, isNew }) {
  const [state, setState] = useState(null), [error, setError] = useState(null);
  const [{ route, y }, setRoute] = useState({ route: path(), y: 0 });
  useLayoutEffect(() => { scrollTo(0, y); }, [route, y]);
  useEffect(() => db.onChange(setState, setError), []);
  useEffect(() => {
    db.getState().then(async (s) => {
      if (!isNew) return setState(s);
      if (!validProfile(s.profile) && !s.logs.length && !s.foods.length) s = await db.newcomer(db.today());      // someone new sets up their own plan first
      setState(s);
    }).catch((e) => setError(e.message));
    let at = path(), slide = null;
    const go = () => { here = visit(); const to = path(), from = at; at = to; const show = () => { setRoute({ route: to, y: seen[here] || 0 }); setError(null); }, quiet = swiped || calm() || document.hidden || !document.startViewTransition || from === to; swiped = false; if (quiet) return show(); document.documentElement.dataset.move = move(from, to); slide = document.startViewTransition(() => flushSync(show)); slide.ready.catch(() => {}); };
    const hurry = () => slide?.skipTransition();      // touching the screen ends the slide, so a quick second tap is never lost
    addEventListener('hashchange', go); addEventListener('pointerdown', hurry, true); return () => { removeEventListener('hashchange', go); removeEventListener('pointerdown', hurry, true); };
  }, []);
  const [, wake] = useState(''); useEffect(() => { const f = () => { if (!document.hidden) wake(db.today()); }; document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); }, []);      // left open overnight: show the new day
  useEffect(() => { if (error && state) { const t = setTimeout(() => setError(null), 6000); return () => clearTimeout(t); } }, [error]);
  if (error && !state) return <main className="fail"><h1>Ascend can't load</h1><p>{error}</p><button className="go" onClick={() => location.reload()}>Try again</button></main>;
  if (!state) return <main className="boot" role="status"><Mark /><span className="sr">Loading Ascend</span></main>;
  const toast = error && <div className="toast" role="alert"><span>{error}</span><button onClick={() => setError(null)}>OK</button></div>;
  if (state.own?.setup) return <Ctx.Provider value={{ state, setState, setError, who }}><Safe><div className="alone"><Start /></div></Safe>{toast}</Ctx.Provider>;
  const [page, id, ...more] = route.split('/');
  const screens = { train: () => <Train tab={id} />, exercise: () => <Exercise key={id} id={id} />, workout: () => <Workout key={id || 'now'} kind={id} />, done: () => <Done />, food: () => <Food tab={id} rest={more} />, ...(AI ? { coach: () => <Coach /> } : {}), body: () => <Body tab={id} />, ...(PROFILES ? { start: () => <Start />, me: () => <Me /> } : {}) };
  const screen = (screens[page] || (() => <Today />))(), { tab, deep } = place(route), at = TABS.findIndex(([k]) => k === tab), busy = page === 'workout';
  return (
    <Ctx.Provider value={{ state, setState, setError, who }}>
      {!busy && <><i className="shade" />{live(state.active) && <Mini w={state.active} />}
        <nav className="nav glass" aria-label="Main" data-none={at < 0 || undefined} style={{ '--n': TABS.length, '--i': Math.max(0, at) }}>
          <a className="brand" href="#/" aria-label="Ascend, today"><Mark /><span>Ascend</span></a><i className="blob" />
          {TABS.map(([k, name, icon]) => <a key={k} href={`#/${k}`} aria-current={tab === k ? 'page' : undefined} onClick={() => { if (route === k) scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' }); }}><Icon n={icon} size={25} fill={tab === k} />{name}</a>)}
        </nav></>}
      <Safe key={route}>{screen}</Safe>
      {toast}
    </Ctx.Provider>
  );
}
/** The public link on an iPhone, opened in Safari. */
const Install = () => <main className="account install"><Hero /><h1>Put it on your home screen</h1><ol className="cues"><li><span>Tap <b>Share</b> <Icon n="share" size={21} /> at the bottom. Not there? Tap the button beside the address first.</span></li><li><span>Tap <b>Add to Home Screen</b>, then <b>Add</b>. It may be under <b>View More</b>.</span></li><li><span>Open <b>Ascend</b> from your home screen.</span></li></ol><p className="note">Everything you log stays on your phone.</p></main>;
/** Create a profile or log in first. The Mac version has one user and skips this. */
function Gate() {
  const [here, setHere] = useState(null), [who, setWho] = useState(null), [broken, setBroken] = useState(false);
  useEffect(() => { whoIsHere().then((h) => { setHere(h); setWho(h.me); }, () => setBroken(true)); }, []);
  if (broken) return <main className="fail"><h1>Ascend can't load</h1><p>Your phone did not open the saved data. Private browsing can cause this.</p><button className="go" onClick={() => location.reload()}>Try again</button></main>;
  if (!here) return <main className="boot" role="status"><Mark /><span className="sr">Loading Ascend</span></main>;
  return who ? <App who={who.name} isNew={who.isNew} /> : <Account names={here.names} onIn={setWho} />;
}
createRoot(document.getElementById('root')).render(needsInstall() ? <Install /> : PROFILES ? <Gate /> : <App />);
