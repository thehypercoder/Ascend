// Local storage and photo analysis, as a Vite plugin. Everything lives in ./data on this Mac.
// Data leaves the machine only when you use an AI feature (Analyse, food estimates, the coach): see ai.js.
import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { randomUUID } from 'node:crypto';
import { ACTIONS, VIEWS, empty, bad, isDate, localDay, workable, photosToAnalyse } from '../src/data/actions.js';
import { SCHEMA, physiquePrompt, lastScores, checkFood, checkCoach, checkAnalysis } from '../src/data/prompts.js';
import { ask, estimateFood, askCoach } from './ai.js';
export { SCHEMA };

const run = promisify(execFile);
/** Requests that only change the state: method and path -> action. */
const ROUTES = { 'PUT /active': 'active', 'POST /finish': 'finish', 'PUT /profile': 'profile', 'PUT /meals': 'meals', 'PUT /avoid': 'avoid', 'PUT /bought': 'bought', 'DELETE /bought': 'clearBought', 'POST /adjust': 'adjust', 'PUT /weight': 'weight', 'POST /food': 'food', 'POST /coach/apply': 'applyAction', 'DELETE /tweaks': 'resetPlan', 'POST /quick': 'quick', 'POST /undo': 'undoQuick', 'PUT /mark': 'mark', 'POST /uneat': 'uneat', 'PUT /usual': 'usual', 'POST /plan': 'plan' };

export function api(dir = path.resolve('data')) {
  const photos = path.join(dir, 'photos'), file = path.join(dir, 'state.json');
  const read = async () => { try { return { ...empty(), ...JSON.parse(await fs.readFile(file, 'utf8')) }; } catch (e) { if (e.code === 'ENOENT') return empty(); throw e; } };
  let queue = Promise.resolve();
  const update = (fn) => (queue = queue.catch(() => {}).then(async () => {       // one write at a time, never a half-written file
    await fs.mkdir(photos, { recursive: true });
    const s = await read(); const out = await fn(s);
    await fs.writeFile(`${file}.tmp`, JSON.stringify(s, null, 1)); await fs.rename(`${file}.tmp`, file);
    return out ?? s;
  }));
  const body = async (req, max = 30e6) => { const c = []; let n = 0; for await (const d of req) { n += d.length; if (n > max) throw Object.assign(new Error('That file is too large (30 MB at most).'), { status: 413 }); c.push(d); } return Buffer.concat(c); };
  const json = async (req) => { try { return JSON.parse(await body(req)); } catch (e) { if (e.status) throw e; throw bad('That could not be read.'); } };
  const busy = new Set();
  const once = async (name, fn) => { if (busy.has(name)) throw bad('Still working on the last one. Give it a moment.', 409); busy.add(name); try { return await fn(); } finally { busy.delete(name); } };
  /** Save picture bytes as a JPEG, converting formats like HEIC. */
  const jpeg = async (data, file) => {
    await fs.mkdir(path.dirname(file), { recursive: true });
    if (data[0] === 0xff && data[1] === 0xd8) return fs.writeFile(file, data);
    const raw = `${file}.raw`; await fs.writeFile(raw, data);
    try { await run('sips', ['-s', 'format', 'jpeg', '-Z', '1800', raw, '--out', file]); } catch { throw bad('That file could not be read as a photo.'); } finally { await fs.rm(raw, { force: true }); }
  };

  async function handle(req, url) {
    const p = url.pathname.slice(4), m = req.method;
    if (m === 'GET' && p === '/state') return read();
    if (m === 'GET' && p.startsWith('/photo/')) { const f = path.basename(p); if (!/^[\w-]+\.jpg$/.test(f)) return null; return { image: await fs.readFile(path.join(photos, f)).catch(() => null) }; }
    if (m !== 'GET' && req.headers['x-ascend'] !== '1') throw Object.assign(new Error('Not allowed'), { status: 403 });
    const action = ROUTES[`${m} ${p}`];
    if (action) { const v = m === 'DELETE' ? {} : await json(req); return update((s) => { ACTIONS[action](s, v); }); }
    if (m === 'POST' && p === '/photo') {
      const view = url.searchParams.get('view'), date = url.searchParams.get('date');
      if (!VIEWS.includes(view) || !isDate(date)) throw Object.assign(new Error('Missing view or date'), { status: 400 });
      const id = randomUUID(), name = `${id}.jpg`;
      await jpeg(await body(req), path.join(photos, name));
      return update((s) => ACTIONS.addPhoto(s, { id, file: name, view, date }));
    }
    if (m === 'DELETE' && p.startsWith('/photo/')) {
      const id = p.slice(7), trash = path.join(dir, 'removed');
      return update(async (s) => { const i = s.photos.findIndex((x) => x.id === id); if (i < 0) return; await fs.mkdir(trash, { recursive: true }); await fs.rename(path.join(photos, s.photos[i].file), path.join(trash, s.photos[i].file)); s.photos.splice(i, 1); });
    }
    if (m === 'POST' && p === '/analyse') return once('analyse', async () => {
      const s0 = await read(), { now, before, refs } = photosToAnalyse(s0);
      const result = checkAnalysis(await ask({ prompt: physiquePrompt(now, before, refs, lastScores(s0)), schema: SCHEMA, cwd: photos, read: true, minutes: 5 }));
      if (!result) throw bad('Claude did not give a usable answer. Try again.', 502);
      return update((s) => ACTIONS.analysis(s, { id: randomUUID(), date: new Date().toISOString(), photos: now.map((x) => x.id), refs: refs.map((x) => x.id), ...result }));
    });

    if (m === 'DELETE' && p.startsWith('/food/')) return update((s) => ACTIONS.removeFood(s, { id: p.slice(6) }));
    if (m === 'POST' && p === '/estimate') return once('estimate', async () => {
      const v = await json(req), text = String(v.text || '').trim().slice(0, 2000), tmp = path.join(dir, 'tmp');
      if (!text && !v.image) throw bad('Say what you ate, or add a photo.');
      await fs.mkdir(tmp, { recursive: true });
      const file = v.image ? `${randomUUID()}.jpg` : null;
      try {
        if (file) await jpeg(Buffer.from(v.image, 'base64'), path.join(tmp, file));
        return checkFood(await estimateFood({ text, file, cwd: tmp }));
      } finally { if (file) await fs.rm(path.join(tmp, file), { force: true }); }
    });
    if (m === 'POST' && p === '/coach') return once('coach', async () => {
      const text = String((await json(req)).text || '').trim().slice(0, 4000); if (!text) throw bad('Write something first.');
      await fs.mkdir(dir, { recursive: true });
      const s = await read(), go = async () => checkCoach(await askCoach(s, text, localDay(), dir));
      let r = await go(); if (!r.reply) r = await go(); if (!r.reply) throw bad('Claude did not give a usable answer. Try again.', 502);
      return update((st) => ACTIONS.chat(st, { text, reply: r.reply, actions: workable(st, r.actions), at: new Date().toISOString() }));
    });
    return null;
  }
  const mw = async (req, res, next) => {
    const url = new URL(req.url, 'http://localhost');
    if (!url.pathname.startsWith('/api/')) return next();
    const send = (code, v) => { res.statusCode = code; res.setHeader('content-type', 'application/json'); res.setHeader('cache-control', 'no-store'); res.end(JSON.stringify(v)); };
    try {
      const v = await handle(req, url);
      if (!v || v.image === null) return send(404, { error: 'Not found' });
      if (v.image) { res.setHeader('content-type', 'image/jpeg'); res.setHeader('cache-control', 'private, max-age=31536000, immutable'); return res.end(v.image); }
      send(200, v);
    } catch (e) { send(e.status || 500, { error: e.message }); }
  };
  return { name: 'ascend-api', configureServer: (s) => { s.middlewares.use(mw); }, configurePreviewServer: (s) => { s.middlewares.use(mw); }, mw };
}
