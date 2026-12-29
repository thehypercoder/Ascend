import { createContext, useContext, useRef, useState } from 'react';
export const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);
/** Runs a change, shows the new state, or the reason it failed. */
export const useAct = () => { const { setState, setError } = useApp(); return async (fn) => { try { setState(await fn()); return true; } catch (e) { setError(e.message); return false; } }; };
/** Runs one thing at a time: a second fast tap on the same button does nothing. */
export const useOnce = () => { const on = useRef(false); return async (fn) => { if (on.current) return; on.current = true; try { return await fn(); } finally { on.current = false; } }; };
// The day you picked stays picked while you move between pages. A new day starts on today again.
const picked = {}, now = () => new Date().toLocaleDateString('en-CA');
export function useDay(page, start) {
  const [, draw] = useState(0), p = picked[page], date = p?.on === now() ? p.date : start;
  return [date, (d) => { picked[page] = { date: d, on: now() }; draw((n) => n + 1); }];
}
