// Fight-choreography test: every scripted hit must really land on the other fighter's body, every scripted miss must really miss.
// usage: node tools/test-fight.js fight/index.html
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1300, height: 800 } });
  await p.goto('file://' + path.resolve(process.argv[2] || 'fight/index.html'));
  const dist = (q, a, c) => { const vx = c.x - a.x, vy = c.y - a.y, L = vx * vx + vy * vy || 1, u = Math.max(0, Math.min(1, ((q.x - a.x) * vx + (q.y - a.y) * vy) / L)); return Math.hypot(q.x - (a.x + u * vx), q.y - (a.y + u * vy)); };
  const measure = list => p.evaluate(list => list.map(c => { window.renderAt(c.rc); const l = window.__last(), A = l[c.att], D = l[c.def], e = A.ends[c.limb];
    return { t: +c.rc.toFixed(2), att: c.att, move: c.k, res: c.res || 'miss', end: e, torso: c.tgt === 'legs' ? [D.hip, { x: D.hip.x, y: 560 }, { x: D.hip.x, y: 560 }] : [D.hip, D.sh, D.hc] }; }), list);
  const rows = []; let bad = 0;
  for (const r of await measure(await p.evaluate(() => window.CONTACTS))) { const d = Math.min(dist(r.end, r.torso[0], r.torso[1]), dist(r.end, r.torso[1], r.torso[2]));
    const ok = d <= 70; if (!ok) bad++; rows.push({ t: r.t, move: r.att + ' ' + r.move, expect: r.res, distPx: Math.round(d), verdict: ok ? 'LANDS' : 'MISSES (should land)' }); }
  for (const r of await measure(await p.evaluate(() => window.MISSES))) { const d = Math.min(dist(r.end, r.torso[0], r.torso[1]), dist(r.end, r.torso[1], r.torso[2]));
    const ok = d > 70; if (!ok) bad++; rows.push({ t: r.t, move: r.att + ' ' + r.move, expect: 'miss', distPx: Math.round(d), verdict: ok ? 'WHIFFS' : 'HITS (should miss)' }); }
  console.table(rows.sort((a, c) => a.t - c.t)); await b.close(); process.exitCode = bad ? 1 : 0;
})();
