// readability check: lists times where the fighters' heads are closer than <min> px (default 100), real time / animation time.  node tools/gap.js page.html [min]
const { chromium } = require('playwright'); const path = require('path');
(async () => { const b = await chromium.launch(), p = await b.newPage(); await p.goto('file://' + path.resolve(process.argv[2]));
 const mg = +(process.argv[3] || 100);
 const r = await p.evaluate(mg => { const o = []; for (let t = 2; t < 26; t += .125) { const a = animTime(t), B = sample('blue', a).hc, R = sample('red', a).hc; if (!B || !R || Math.abs(B.x) > 1500 || Math.abs(R.x) > 1500) continue; const d = Math.hypot(B.x - R.x, B.y - R.y); if (d < mg) o.push(`${t.toFixed(2)}s real / ${a.toFixed(2)} anim  head gap ${Math.round(d)}`); } return o; }, mg);
 console.log(r.join('\n') || 'no overlaps'); await b.close(); })();
