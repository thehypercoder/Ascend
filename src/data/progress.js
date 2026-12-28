// Double progression: reach the top of the rep range on every set, then add weight.

/** Most recent logged sets of an exercise, or null. */
export function lastSets(logs, id) {
  for (let i = logs.length - 1; i >= 0; i--) { const s = logs[i].sets[id]?.filter((x) => x.done); if (s?.length) return { sets: s, date: logs[i].date }; }
  return null;
}
/** What to aim for today: {kg, reps, why}. */
export function target(logs, item, ex) {
  const last = lastSets(logs, item.id), [lo, hi] = item.reps, sec = ex.unit === 's', u = sec ? 'seconds' : 'reps';
  if (!last) {
    if (ex.fixed || ex.bodyweight) return { kg: ex.fixed || null, reps: lo, why: sec ? `First time. Hold ${lo} seconds, squeezing as hard as you can.` : `First time. Do as many clean reps as you can, and stop with one or two left.` };
    return { kg: null, reps: lo, why: `First time. Pick a weight you could lift about ${lo + 2} times, and stop at ${lo}.` };
  }
  const kg = Math.max(...last.sets.map((s) => s.kg || 0));
  const top = last.sets.filter((s) => (s.kg || 0) === kg);
  if (last.sets.length >= item.sets && last.sets.every((s) => (s.kg || 0) === kg && s.reps >= hi)) {
    const step = ex.jump ? (kg < ex.jump ? ex.jump - kg : 0) : ex.step;
    if (!step) return { kg, reps: hi, why: `You hit ${hi} ${u} on every set last time. Make it harder: ${ex.harder || 'lower each rep for 4 seconds'}.` };
    return { kg: kg + step, reps: lo, why: `You hit ${hi} reps on every set last time. Add ${step} kg.` };
  }
  const reps = Math.min(hi, Math.min(...top.map((s) => s.reps)) + (sec ? 5 : 1));
  return { kg, reps: Math.max(lo, reps), why: `Last time: ${last.sets.map((s) => `${s.kg ? `${s.kg} kg × ` : ''}${s.reps}${sec ? ' s' : ''}`).join(', ')}. Try to beat it by ${sec ? '5 seconds' : 'one rep'}.` };
}
/** Estimated one-rep max (Epley), best set of a session. */
export const e1rm = (sets) => Math.max(0, ...sets.filter((s) => s.done).map((s) => (s.kg || 0) * (1 + s.reps / 30)));
export function history(logs, id) { return logs.filter((l) => l.sets[id]?.some((s) => s.done)).map((l) => ({ date: l.date, v: e1rm(l.sets[id]), sets: l.sets[id].filter((s) => s.done) })); }
