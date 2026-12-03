// Automated rig test: runs every frame of a renderAt(t) page and reports
//  - unreachable IK targets (limb stretched straight, hand/foot misses its target)
//  - joint pops (elbow/knee teleporting between consecutive frames)
//  - foot floating (foot end above its ground target)
// usage: node tools/test-rig.js ad/index.html [seconds=20] [fps=30]
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const [page, sec = 20, fps = 30, popPx = 70] = process.argv.slice(2);
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1100, height: 1200 } });
  await p.goto('file://' + path.resolve(page));
  const miss = {}, pops = [], prev = {}, feet = {};
  for (let i = 0; i < sec * fps; i++) {
    const t = i / fps;
    const log = await p.evaluate(s => { window.__ik = []; window.renderAt(s); const l = window.__ik; window.__ik = null; return l; }, t);
    for (const e of log) {
      if (e.over > 1.5) { const m = miss[e.key] || (miss[e.key] = { n: 0, max: 0, first: t, last: t }); m.n++; m.max = Math.max(m.max, e.over); m.last = t; }
      // joint position RELATIVE to its root, so a fighter dashing across the screen is not mistaken for an elbow/knee teleport
      const rj = { x: e.joint.x - e.root.x, y: e.joint.y - e.root.y }, q = prev[e.key], jmp = q ? Math.hypot(rj.x - q.x, rj.y - q.y) : 0;
      if (q && jmp > +popPx) pops.push({ key: e.key, t: +t.toFixed(2), jump: Math.round(jmp) });
      prev[e.key] = rj;
      if (e.key.includes(':leg')) (feet[e.key] = feet[e.key] || []).push({ t, x: e.meta && e.meta.flip === -1 ? 2 * e.meta.ax - e.end.x : e.end.x, ty: e.target.y });
    }
  }
  await b.close();
  // foot skating: when a foot is on the ground (target y at its max), it must not slide horizontally
  const skate = Object.entries(feet).map(([k, a]) => { const gy = Math.max(...a.map(f => f.ty)); let n = 0, sum = 0, max = 0, frames = 0; const when = [];
    for (let i = 1; i < a.length; i++) if (a[i].ty > gy - .3 && a[i - 1].ty > gy - .3) { const d = Math.abs(a[i].x - a[i - 1].x); if (d > 1.5) { n++; sum += d; max = Math.max(max, d); if (when.length < 6) when.push(+a[i].t.toFixed(2)); } frames++; }
    return { key: k, skatingFrames: n, maxSlidePx: +max.toFixed(1), firstAt: when.join(' ') }; }).filter(r => r.skatingFrames > 0).sort((a, c) => c.skatingFrames - a.skatingFrames);
  console.log('FOOT SKATING (grounded foot sliding >1.5px/frame):', skate.length ? '' : 'none'); if (skate.length) console.table(skate.slice(0, 12));
  const rows = Object.entries(miss).map(([k, m]) => ({ key: k, frames: m.n, maxOverPx: +m.max.toFixed(1), from: +m.first.toFixed(2), to: +m.last.toFixed(2) }));
  console.log('UNREACHABLE TARGETS (>1.5px beyond reach):'); console.table(rows.sort((a, c) => c.maxOverPx - a.maxOverPx).slice(0, 25));
  console.log('JOINT POPS (> popPx between frames):', pops.length); console.table(pops.slice(0, 25));
  process.exitCode = (rows.some(r => r.maxOverPx > 12) || pops.length) ? 1 : 0;
})();
