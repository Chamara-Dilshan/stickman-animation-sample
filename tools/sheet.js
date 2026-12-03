// node sheet.js <t0> <t1> <fps> <out.png> [cols]  (animation-time sheet, real-time frames via realTime)
const { chromium } = require('playwright'); const fs = require('fs'); const { execSync } = require('child_process');
(async () => { const [t0, t1, fps, out, cols = 4] = process.argv.slice(2); const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1300, height: 800 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file:///home/user/stickman-animation-sample/fight2/index.html'); const dir = '/tmp/sheet_' + process.pid; fs.mkdirSync(dir, { recursive: true }); let n = 0;
  for (let a = +t0; a <= +t1 + 1e-6; a += 1 / +fps) { const d = await p.evaluate(a => { window.renderAt(window.realTime(a) + 0.001); return document.getElementById('c').toDataURL('image/jpeg', .8); }, a); fs.writeFileSync(`${dir}/${String(n++).padStart(3, '0')}.jpg`, Buffer.from(d.split(',')[1], 'base64')); }
  execSync(`ffmpeg -loglevel error -y -framerate 1 -i ${dir}/%03d.jpg -vf "scale=480:-1,tile=${cols}x${Math.ceil(n / cols)}" -frames:v 1 ${out}`); console.log('frames', n, 'errors', errs); await b.close(); })();
