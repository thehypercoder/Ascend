import React, { useEffect, useRef, useState } from 'react';
import { useApp } from '../context.js';
import { Icon } from './ui.jsx';
import * as db from '../api.js';

const ASK = [['dumbbell', 'What should I do today?'], ['flame', 'What should I eat now?'], ['target', 'How do I get abs fastest?'], ['chart', 'Is it working?']];
/** Paragraphs and "- " lists; everything else stays plain text. */
function Text({ t }) {
  const out = [];
  for (const line of t.replace(/\*\*/g, '').split('\n')) { const l = line.trim(); if (!l) continue; const li = l.match(/^[-•]\s+(.*)/); if (li) { if (!Array.isArray(out.at(-1))) out.push([]); out.at(-1).push(li[1]); } else out.push(l); }
  return out.map((x, i) => (Array.isArray(x) ? <ul className="plain" key={i}>{x.map((y, j) => <li key={j}>{y}</li>)}</ul> : <p key={i}>{x}</p>));
}

export function Coach() {
  const { state, setState, setError } = useApp();
  const [text, setText] = useState(''), [sent, setSent] = useState(null), [part, setPart] = useState(''), [working, setWorking] = useState(null), end = useRef(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [state.chat.length, sent, part]);
  const send = async (msg) => {
    const m = msg.trim(); if (!m || sent) return;
    setSent(m); setText(''); setPart('');
    try { setState(await db.coach(m, setPart)); } catch (e) { setError(e.message); setText(m); }
    setSent(null);
  };
  const press = async (id, i) => { setWorking(`${id}${i}`); try { setState(await db.applyAction(id, i)); } catch (e) { setError(e.message); } setWorking(null); };
  const empty = !state.chat.length && !sent;
  return (
    <main className="coach">
      <div className="talk" role="log" aria-label="Conversation with your coach">
        <header className="head"><h1>Coach</h1></header>
        {state.chat.map((c) => <div key={c.id} className="msg" data-role={c.role}><Text t={c.text} />{c.actions?.length > 0 && <div className="acts">{c.actions.map((a, i) => <button key={i} className="chip" disabled={a.applied || !!working} data-done={a.applied || undefined} onClick={() => press(c.id, i)}>{a.applied ? `Done: ${a.label}` : a.label}</button>)}</div>}</div>)}
        {sent && <><div className="msg" data-role="me"><p>{sent}</p></div><div className="msg" data-role="coach" role="status">{part ? <Text t={part} /> : <p className="think"><span className="sr">Thinking</span><i /><i /><i /></p>}</div></>}
        {empty && <ul className="asks">{ASK.map(([i, a]) => <li key={a}><button onClick={() => send(a)}><Icon n={i} size={30} />{a}</button></li>)}</ul>}
        <div ref={end} className="end" />
      </div>
      <form className="say" onSubmit={(e) => { e.preventDefault(); send(text); }}>
        <textarea rows="1" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(text); } }} placeholder="Ask your coach" aria-label="Message to your coach" />
        <button className="round" disabled={!text.trim() || !!sent} aria-label="Send"><svg viewBox="0 0 24 24"><path d="M12 4l7 8h-4.5v8h-5v-8H5z" /></svg></button>
      </form>
    </main>
  );
}
