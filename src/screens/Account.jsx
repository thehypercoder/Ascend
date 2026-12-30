import React, { useState } from 'react';
import { createProfile, logIn } from '../web.js';
import { Flex, Icon, buzz } from './ui.jsx';
import { asset } from '../api.js';

/** The first thing anyone sees: the name, and the body it is about. */
export const Hero = () => <div className="hero" aria-hidden="true"><Flex className="word">Ascend</Flex><img src={asset('/figure/hero.webp')} alt="" width="900" height="1200" /></div>;
/** Username and password. Everything stays on this device, so there is nothing to confirm by email. */
export function Account({ names, onIn }) {
  const [make, setMake] = useState(!names.length), [name, setName] = useState(names.length === 1 ? names[0] : ''), [password, setPassword] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const go = async (e) => {
    e.preventDefault(); setBusy(true); setError('');
    try { onIn({ ...(await (make ? createProfile : logIn)(name, password)), isNew: make }); } catch (x) { setError(x.message || 'That did not work. Try again.'); setBusy(false); }
  };
  const turn = () => { setMake(!make); setError(''); setPassword(''); setName(make && names.length === 1 ? names[0] : ''); };
  return (
    <main className="account">
      <Hero />
      <h1>{make ? 'Create your profile' : 'Log in'}</h1>
      {!make && names.length > 1 && <ul className="names">{names.map((n) => <li key={n}><button className="chip" type="button" aria-pressed={n === name} onClick={() => setName(n)}>{n}</button></li>)}</ul>}
      <form onSubmit={go}>
        <label>Username<input name="username" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck="false" maxLength="24" required value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label>Password<input name="password" type="password" autoComplete={make ? 'new-password' : 'current-password'} required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        {error && <p className="avoid" role="alert"><Icon n="info" size={22} />{error}</p>}
        <button className="go wide" disabled={busy}>{busy ? 'One moment…' : make ? 'Create profile' : 'Log in'}</button>
      </form>
      {names.length > 0 && <button className="link" onClick={turn}>{make ? 'I already have a profile' : 'Create a new profile'}</button>}
      <p className="note">{make ? 'Your profile and everything you log stay on this phone. A forgotten password cannot be reset, so keep it somewhere safe.' : 'Forgot it? It cannot be reset. Create a new profile and restore your backup.'}</p>
    </main>
  );
}
