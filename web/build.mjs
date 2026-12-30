// Turns dist-web into the public site: home screen settings, offline copy, and a policy that lets the app talk to nobody else.
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto';
const out = path.resolve('dist-web'), read = (p) => fs.readFileSync(path.join(out, p));
const csp = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' blob: data:; manifest-src 'self'; base-uri 'none'; form-action 'none'";
const head = `<meta http-equiv="Content-Security-Policy" content="${csp}">
<style>html { background: #080707; }</style>
<meta name="robots" content="noindex">
<meta name="referrer" content="no-referrer">
<link rel="manifest" href="./manifest.webmanifest">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">`;
// What iOS shows while the app starts: the mark on black, one picture for each size of iPhone (web/launch, named width x height @ pixels per point).
fs.cpSync('web/launch', path.join(out, 'launch'), { recursive: true });
const launch = fs.readdirSync('web/launch').map((f) => f.match(/^(\d+)x(\d+)@(\d)\.png$/)).filter(Boolean).map(([f, w, h, r]) => `<link rel="apple-touch-startup-image" media="screen and (device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${r}) and (orientation: portrait)" href="./launch/${f}">`).join('\n');
const html = read('index.html').toString().replace(/<meta name="claude:search"[^>]*>\n/, '').replace('<meta charset="utf-8">', `<meta charset="utf-8">\n${head}\n${launch}`);
fs.writeFileSync(path.join(out, 'index.html'), html);
for (const f of ['manifest.webmanifest', 'README.md']) fs.copyFileSync(path.join('web', f), path.join(out, f));
fs.writeFileSync(path.join(out, '.nojekyll'), '');
const files = {};
for (const f of fs.readdirSync(out, { recursive: true }).sort()) if (fs.statSync(path.join(out, f)).isFile() && !/^\.|\.md$|^sw\.js$|^launch\//.test(f)) files[f] = createHash('sha256').update(read(f)).digest('hex').slice(0, 10);
fs.writeFileSync(path.join(out, 'sw.js'), fs.readFileSync('web/sw.js', 'utf8').replace('FILES = {}', `FILES = ${JSON.stringify(files)}`));
console.log(`${Object.keys(files).length} files`);
