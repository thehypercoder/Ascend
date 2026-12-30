import React, { useEffect, useState } from 'react';
import { useApp } from '../context.js';
import { BackButton, Icon, Sec, back } from './ui.jsx';
import { GOALS, ownPlan } from '../data/own.js';
import { PHASES, targets, latestWeight } from '../data/food.js';
import { CREDITS } from '../data/credits.js';
import { backup, readBackup, restore, hasKey, forgetKey, logOut } from '../web.js';

const Row = ({ icon, title, text, ...x }) => { const T = x.href ? 'a' : 'button'; return <li><T {...x}><Icon n={icon} size={22} /><span><b>{title}</b>{text && <small>{text}</small>}</span><Icon n="right" size={15} /></T></li>; };
/** Your profile: plan, target, backup, and who made what is in here. */
export function Me() {
  const { who, state } = useApp(), own = ownPlan(state), t = targets(state.profile, latestWeight(state.weights)), [sure, setSure] = useState(false), [credits, setCredits] = useState(false), n = own?.week.filter(Boolean).length;
  if (credits) return <Credits close={() => { setCredits(false); scrollTo(0, 0); }} />;
  return (
    <main className="page mine">
      <header className="head bare"><BackButton to="#/" /></header>
      <div className="face"><i>{[...(who || 'A')][0]}</i><h1>{who}</h1><p className="sub">{state.logs.length} {state.logs.length === 1 ? 'workout' : 'workouts'} logged</p></div>
      <ul className="menu card"><Row icon="target" title={own ? 'My goal and plan' : 'Make my own plan'} text={own ? `${GOALS[own.goal].name}, ${n} ${n === 1 ? 'day' : 'days'} a week` : 'You follow the standard plan'} href="#/start" /><Row icon="flame" title="Food target" text={t ? `${t.kcal.toLocaleString('en-US')} kcal, ${PHASES[t.phase].name.toLowerCase()}` : 'Not set yet'} href="#/food" /></ul>
      <Backup />
      <ul className="menu card"><Row icon="info" title="Credits" text="3D body, photos and icons" onClick={() => { setCredits(true); scrollTo(0, 0); }} />{sure ? <li className="sure2"><p>You need your password to get back in.</p><div className="didit"><button className="go" onClick={logOut}>Log out</button><button className="go" data-tone="quiet" onClick={() => setSure(false)}>Stay</button></div></li> : <Row icon="out" title="Log out or switch" text="Each person has their own profile" onClick={() => setSure(true)} />}</ul>
    </main>
  );
}
/** The public version keeps everything in this app only, so it can be saved to a file and put back. */
export function Backup() {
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
    <section className="card backup"><Sec title="Backup" sub="Everything is only on this phone. Deleting Ascend from your home screen deletes it, so save a copy now and then." />
      {found ? <><p>This replaces everything in Ascend with the backup.</p><div className="didit"><button className="go" disabled={busy} onClick={run(async () => { await restore(found); location.hash = '#/'; location.reload(); })}>Replace</button><button className="go" data-tone="quiet" onClick={() => setFound(null)}>Cancel</button></div></>
        : <div className="didit">{file ? <button className="go" disabled={busy} onClick={save}>Save the file</button> : <button className="go" data-tone="light" disabled={busy} onClick={run(async () => setFile(await backup()))}><Icon n="download" size={20} />{busy ? 'Working…' : 'Back up'}</button>}<label className="go" data-tone="quiet"><input type="file" className="sr" accept=".json,application/json" onChange={pick} disabled={busy} />Restore</label></div>}
      {key && <button className="link" onClick={run(async () => { await forgetKey(); setKey(false); })}>Remove Claude key</button>}
    </section>
  );
}
function Credits({ close }) {
  const link = (t, u) => <a href={u} target="_blank" rel="noreferrer">{t}</a>;
  return (
    <main className="page credits"><header className="head bare"><button className="back glass" onClick={close} aria-label="Back"><Icon n="left" size={20} /></button></header><h1>Credits</h1>
      <section><h2>3D body</h2><p>Adapted from {link('Fitnit Anatomy by Caden Burleson', 'https://github.com/cadenburleson/fitnit-anatomy')}, {link('CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/')}. BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International.</p></section>
      <section><h2>Food pictures</h2><p>Most meals and ingredients are from {link('TheMealDB', 'https://www.themealdb.com')}. The others, some cropped or cut out:</p><ul>{CREDITS.map(([pic, title, by, licence, page]) => <li key={page + title}>{link(title || pic, page)}<small>{[by, licence].filter(Boolean).join(', ')}</small></li>)}</ul></section>
      <section><h2>Type and icons</h2><p>{link('Archivo', 'https://github.com/Omnibus-Type/Archivo')} by Omnibus-Type, SIL Open Font License. {link('Phosphor Icons', 'https://phosphoricons.com')}, MIT License.</p></section>
    </main>
  );
}
