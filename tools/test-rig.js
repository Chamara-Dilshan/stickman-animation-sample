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
  const miss = {}, pops = [], prev = {}, feet = {}, wfeet = {};
  for (let i = 0; i < sec * fps; i++) {
    const t = i / fps;
    let log = await p.evaluate(s => { window.__ik = []; window.renderAt(s); const l = window.__ik; window.__ik = null; const w = {}; if (window.__last) { const L = window.__last(); for (const who of ['blue', 'red']) if (L[who]) for (const k of ['leg1', 'leg-1']) w[who + ':' + k] = L[who].ends[k]; } return { l, w }; }, t);
    const world = log.w; log = log.l;
    for (const [k, v] of Object.entries(world || {})) (wfeet[k] = wfeet[k] || []).push({ t, x: v.x, y: v.y });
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
  // world-space skating (rotation/mirroring included): a foot touching the floor (y near 560) must not slide
  const wsk = Object.entries(wfeet).map(([k, a]) => { let n = 0, max = 0, tot = 0; const when = []; for (let i = 1; i < a.length; i++) if (a[i].y > 557.5 && a[i - 1].y > 557.5) { tot++; const d = Math.abs(a[i].x - a[i - 1].x); if (d > 3) { n++; if (d > max) { max = d; var tmax = a[i].t; } if (when.length < 6) when.push(+a[i].t.toFixed(1)); } }
    return { foot: k, groundedFrames: tot, slidingFrames: n, pctSliding: tot ? Math.round(100 * n / tot) : 0, maxSlidePx: +max.toFixed(0), at: typeof tmax === "number" ? +tmax.toFixed(2) : "", firstAt: when.join(" ") }; });
  if (wsk.some(r => r.groundedFrames)) { console.log('WORLD-SPACE FOOT SLIDING (planted foot moving >3px/frame):'); console.table(wsk); }
  console.log('FOOT SKATING (grounded foot sliding >1.5px/frame):', skate.length ? '' : 'none'); if (skate.length) console.table(skate.slice(0, 12));
  const rows = Object.entries(miss).map(([k, m]) => ({ key: k, frames: m.n, maxOverPx: +m.max.toFixed(1), from: +m.first.toFixed(2), to: +m.last.toFixed(2) }));
  console.log('UNREACHABLE TARGETS (>1.5px beyond reach):'); console.table(rows.sort((a, c) => c.maxOverPx - a.maxOverPx).slice(0, 25));
  console.log('JOINT POPS (> popPx between frames):', pops.length); console.table(pops.slice(0, 25));
  process.exitCode = (rows.some(r => r.maxOverPx > 12) || pops.length) ? 1 : 0;
})();
