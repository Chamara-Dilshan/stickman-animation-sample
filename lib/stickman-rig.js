/* stickman-rig.js - reusable canvas stickman toolkit (no dependencies)
 *
 * Expects a <canvas id="c"> in the page. Provides (as globals):
 *   math      : clamp, smooth, lerp, easeOutBack, easeOutBounce, rnd (deterministic random)
 *   ik(a,b,A,B,side)          two-bone analytic IK -> [root, elbow/knee, end]
 *   stick(opts, t)            full rig: legs + trunk + arms (IK) + head + face + hat
 *   face(), hat()             expression "sprites" (neutral/sad/shock/grin/think) and hats
 *   likeIcon(), heart()       vector icons;  rr() rounded rect;  limb() polyline stroke
 *   revealed(points, p)       draw-on / stroke-reveal of a polyline (progress 0..1)
 * Usage: see examples/minimal.html and ad/index.html.
 */
/* ===== helpers ===== */
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const lerp = (a, b, k) => a + (b - a) * k;
const easeOutBack = x => { x = clamp(x); const c = 1.70158; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const easeOutBounce = x => { x = clamp(x); const n = 7.5625, d = 2.75;
  if (x < 1 / d) return n * x * x; if (x < 2 / d) return n * (x -= 1.5 / d) * x + .75;
  if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + .9375; return n * (x -= 2.625 / d) * x + .984375; };
const rnd = i => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
function ik(a, b, A, B, side = 1, key, meta) {
  let dx = b.x - a.x, dy = b.y - a.y; const full = Math.hypot(dx, dy) || 1;
  const d = Math.min(Math.max(full, Math.abs(A - B) + .01), A + B - .01);
  const q = (A * A - B * B + d * d) / (2 * d), h = Math.sqrt(Math.max(0, A * A - q * q));
  const u = dx / full, v = dy / full;
  const out = [a, { x: a.x + q * u - h * v * side, y: a.y + q * v + h * u * side }, { x: a.x + u * d, y: a.y + v * d }];
  if (window.__ik && key) window.__ik.push({ key, over: full - (A + B), joint: out[1], end: out[2], target: b, root: a, meta });   // test hook
  return out;
}
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
const INK = '#1e1c1a', BLUE = '#1877f2', RED = '#ff4d3d', YEL = '#ffc83d', PALETTE = ['#e63946', '#1d7bf2', '#2a9d8f', '#9b5de5', '#f4a100', '#ef476f'];
const FONT = 'system-ui, "Segoe UI", Arial, sans-serif';
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function limb(pts) { ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); pts.slice(1).forEach(p => ctx.lineTo(p.x, p.y)); ctx.stroke(); }
function revealed(points, progress) {
  const lens = points.slice(1).map((p, i) => Math.hypot(p.x - points[i].x, p.y - points[i].y));
  let left = lens.reduce((a, b) => a + b, 0) * clamp(progress); const out = [points[0]];
  for (let i = 0; i < lens.length && left > 0; i++) { const f = Math.min(1, left / lens[i]);
    out.push({ x: points[i].x + (points[i + 1].x - points[i].x) * f, y: points[i].y + (points[i + 1].y - points[i].y) * f }); left -= lens[i]; }
  return out;
}

/* ===== icons ===== */
function likeIcon(x, y, r, fill = BLUE, thumb = '#fff') {
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
  ctx.fillStyle = thumb; rr(-.52 * r, -.02 * r, .24 * r, .52 * r, .05 * r); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-.2 * r, .5 * r); ctx.lineTo(-.2 * r, -.02 * r); ctx.lineTo(.08 * r, -.5 * r);
  ctx.quadraticCurveTo(.3 * r, -.55 * r, .26 * r, -.2 * r); ctx.lineTo(.2 * r, -.02 * r); ctx.lineTo(.52 * r, -.02 * r);
  ctx.quadraticCurveTo(.62 * r, .02 * r, .56 * r, .15 * r); ctx.lineTo(.46 * r, .4 * r); ctx.quadraticCurveTo(.4 * r, .5 * r, .3 * r, .5 * r); ctx.closePath(); ctx.fill(); ctx.restore();
}
function heart(x, y, r, col = RED) {
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, r * .9);
  ctx.bezierCurveTo(-r * 1.6, -r * .1, -r * .7, -r * 1.2, 0, -r * .4); ctx.bezierCurveTo(r * .7, -r * 1.2, r * 1.6, -r * .1, 0, r * .9); ctx.fill(); ctx.restore();
}

/* ===== stickman rig (keyframe + two-bone IK, same method as the sample) ===== */
const D = { head: 60, arm: [86, 84], leg: [80, 80], trunk: 130 };
function armTarget(a, side, sh, s, swing, t) {
  if (a.m === 'mix') { const A = armTarget(a.a, side, sh, s, swing, t), B = armTarget(a.b, side, sh, s, swing, t); let x = lerp(A.x, B.x, a.k) - sh.x, y = lerp(A.y, B.y, a.k) - sh.y, d = Math.hypot(x, y), m = 40 * s;   // a blend may cross the shoulder -> elbow side is undefined: keep a minimum distance
    if (d < m) { if (d < 1e-3) { x = B.x - sh.x; y = B.y - sh.y; d = Math.hypot(x, y) || 1; } x *= m / d; y *= m / d; }
    return { x: sh.x + x, y: sh.y + y }; }
  if (a.m === 'abs') return { x: a.x, y: a.y };
  if (a.m === 'rel') { let dx = a.x * s, dy = a.y * s; const R = (D.arm[0] + D.arm[1]) * s * .96, d = Math.hypot(dx, dy); if (d > R) { dx *= R / d; dy *= R / d; }
    return { x: sh.x + dx, y: sh.y + dy }; }
  if (a.m === 'up') { let dx = side * 108 * s, dy = -118 * s + Math.sin(t * 13 + (a.w || 0)) * 22 * s;
    const reach = (D.arm[0] + D.arm[1]) * s * .96, d = Math.hypot(dx, dy); if (d > reach) { dx *= reach / d; dy *= reach / d; }   // never beyond reach
    return { x: sh.x + dx, y: sh.y + dy }; }
  { const R = (D.arm[0] + D.arm[1]) * s * .985, dx = side * 22 * s + (swing || 0);   // hang: pendulum arc, always within reach
    return { x: sh.x + dx, y: sh.y + Math.sqrt(Math.max(0, R * R - dx * dx)) }; }
}
function face(c, kind, s, tt) {
  const e = 7 * s; ctx.fillStyle = INK; ctx.strokeStyle = INK; ctx.lineWidth = 6 * s; ctx.lineCap = 'round';
  const dot = (x, y, r = e) => { ctx.beginPath(); ctx.arc(c.x + x * s, c.y + y * s, r, 0, 7); ctx.fill(); };
  const ln = (a, b, c2, d) => { ctx.beginPath(); ctx.moveTo(c.x + a * s, c.y + b * s); ctx.lineTo(c.x + c2 * s, c.y + d * s); ctx.stroke(); };
  if (kind === 'sad') { dot(-22, -4); dot(22, -4); ln(-36, -12, -12, -24); ln(36, -12, 12, -24);
    ctx.beginPath(); ctx.arc(c.x, c.y + 44 * s, 20 * s, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    const k = ((tt * .9) % 1); ctx.fillStyle = '#4aa8ff'; ctx.beginPath(); ctx.ellipse(c.x - 24 * s, c.y + (6 + k * 40) * s, 5 * s, 8 * s, 0, 0, 7); ctx.fill(); }
  else if (kind === 'shock') { ctx.lineWidth = 4 * s; ctx.fillStyle = '#fff';
    [-22, 22].forEach(x => { ctx.beginPath(); ctx.arc(c.x + x * s, c.y - 8 * s, 14 * s, 0, 7); ctx.fill(); ctx.stroke(); });
    ctx.fillStyle = INK; dot(-22, -8, 4.5 * s); dot(22, -8, 4.5 * s); ctx.beginPath(); ctx.ellipse(c.x, c.y + 32 * s, 10 * s, 15 * s, 0, 0, 7); ctx.fill(); }
  else if (kind === 'grin') { dot(-22, -10); dot(22, -10); ctx.beginPath(); ctx.arc(c.x, c.y + 10 * s, 30 * s, 0, Math.PI); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ff6b6b'; ctx.beginPath(); ctx.ellipse(c.x, c.y + 32 * s, 13 * s, 8 * s, 0, 0, Math.PI); ctx.fill(); }
  else if (kind === 'ko') { ctx.lineWidth = 5 * s; [-22, 22].forEach(x => { ln(x - 9, -17, x + 9, 1); ln(x + 9, -17, x - 9, 1); });
    ctx.beginPath(); ctx.moveTo(c.x - 18 * s, c.y + 30 * s); ctx.quadraticCurveTo(c.x - 6 * s, c.y + 20 * s, c.x, c.y + 30 * s); ctx.quadraticCurveTo(c.x + 8 * s, c.y + 40 * s, c.x + 18 * s, c.y + 30 * s); ctx.stroke(); }
  else if (kind === 'ouch') { ctx.lineWidth = 5 * s; ln(-34, -18, -12, -8); ln(-34, 2, -12, -8); ln(34, -18, 12, -8); ln(34, 2, 12, -8);
    ctx.beginPath(); ctx.ellipse(c.x, c.y + 32 * s, 14 * s, 11 * s, 0, 0, 7); ctx.fill(); }
  else if (kind === 'think') { dot(-22, -8); dot(22, -8); ln(-16, 30, 14, 24); ln(10, -26, 34, -32); }
  else { dot(-22, -8); dot(22, -8); ln(-16, 28, 16, 28); }
}
function hat(kind, c, s, col) {
  ctx.save(); ctx.fillStyle = col; ctx.strokeStyle = INK; ctx.lineWidth = 5 * s; ctx.lineJoin = 'round';
  if (kind === 'cap') { ctx.beginPath(); ctx.arc(c.x, c.y - 34 * s, 56 * s, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(c.x + 10 * s, c.y - 34 * s); ctx.lineTo(c.x + 84 * s, c.y - 30 * s); ctx.stroke(); }
  if (kind === 'party') { ctx.beginPath(); ctx.moveTo(c.x - 34 * s, c.y - 48 * s); ctx.lineTo(c.x, c.y - 140 * s); ctx.lineTo(c.x + 34 * s, c.y - 48 * s); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = YEL; ctx.beginPath(); ctx.arc(c.x, c.y - 142 * s, 9 * s, 0, 7); ctx.fill(); }
  if (kind === 'antenna') { ctx.lineWidth = 6 * s; ctx.beginPath(); ctx.moveTo(c.x, c.y - 60 * s); ctx.lineTo(c.x + 10 * s, c.y - 100 * s); ctx.stroke(); ctx.beginPath(); ctx.arc(c.x + 10 * s, c.y - 106 * s, 12 * s, 0, 7); ctx.fill(); ctx.stroke(); }
  ctx.restore();
}
function stick(o, t) {
  // fighting options: fight (elbows down), F {1|-1:{x,y,w}} foot override rel. hip in leg-lengths, limp 0..1 (ragdoll-ish),
  //   rot (whole-body rotation about hip, rad), sx (horizontal scale, fakes a spin), gx (x used for gait phase),
  //   spread (stance width: number or {1:front,-1:rear}), bounce+bph (fighting bounce px / phase), sway (weight shift px),
  //   plant (px the rear foot stays behind on a lunge), hs (head scale), bend (px, curved spine), shx (px, shoulder pushed forward), lw (limb thickness multiplier: heavy vs light fighter)
  // costume: gloves, shoes, headband, hair ('#color'), belt (colours)
  const s = (o.s || 1) * .9, flip = o.flip || 1, col = o.color || INK, x = o.x, gy = o.gy, sx = o.sx === undefined ? 1 : o.sx, hs = o.hs || 1;
  const legL = (D.leg[0] + D.leg[1]) * s, walk = o.walk || 0, ph = o.ph || 0, jump = o.jump || 0, crouch = o.crouch || 0, limp = o.limp || 0;
  // distance-locked gait: the walk cycle advances with ground covered, so a planted foot does not skate
  const A = .30 * legL, phase = walk > 0 ? flip * (o.gx === undefined ? x : o.gx) * 2 * Math.PI / (4 * A) : ph;
  const hip = { x: x + (o.sway || 0), y: gy - legL * (.995 - .055 * walk) - Math.abs(Math.sin(phase)) * 2 * s * walk + crouch - jump };
  const lean = o.lean || 0, cs = Math.cos(lean), sn = Math.sin(lean), HR = D.head * s * hs;
  const rot = (px, py) => ({ x: hip.x + cs * px - sn * py, y: hip.y + sn * px + cs * py });
  // spine: o.bend (px, forward) curves the torso (hunch / bow); neck stays at trunk length from the hip
  const T = D.trunk * s, bnx = Math.max(-T * .95, Math.min(T * .95, (o.bend || 0) * s * .8));
  const neck = rot(bnx, -Math.sqrt(T * T - bnx * bnx)), mid = rot(bnx * .5 + (o.bend || 0) * s * .12, -Math.sqrt(T * T - bnx * bnx) * .5);
  const su = Math.hypot(neck.x - mid.x, neck.y - mid.y) || 1, ux = (neck.x - mid.x) / su, uy = (neck.y - mid.y) / su, shk = (15 * s) / (T * .5);
  const sh = { x: neck.x + (mid.x - neck.x) * shk + cs * (o.shx || 0) * s, y: neck.y + (mid.y - neck.y) * shk + sn * (o.shx || 0) * s };   // shx: shoulder protraction (punches)
  const hc = { x: neck.x + ux * (D.head * hs + 5) * s + cs * (o.hdx || 0) * s - sn * (o.hdy || 0) * s, y: neck.y + uy * (D.head * hs + 5) * s + sn * (o.hdx || 0) * s + cs * (o.hdy || 0) * s };
  ctx.save(); ctx.translate(x, 0); ctx.scale(flip * sx, 1); ctx.translate(-x, 0);
  ctx.fillStyle = 'rgba(0,0,0,.14)'; ctx.beginPath(); ctx.ellipse(x, gy + 4, 62 * s - Math.min(jump, 200) * .25, 10 * s, 0, 0, 7); ctx.fill();
  if (o.rot) { ctx.translate(hip.x, hip.y); ctx.rotate(o.rot); ctx.translate(-hip.x, -hip.y); }
  const LW = 18 * s * (o.lw || 1); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = col; ctx.lineWidth = LW;
  const ends = {}, prev = {};
  const spreadOf = sd => (typeof o.spread === 'object' ? o.spread[sd] : (o.spread === undefined ? 13 : o.spread)) * sd;
  [-1, 1].forEach(sd => {
    let f = (phase / (2 * Math.PI) + (sd > 0 ? 0 : .5)) % 1; if (f < 0) f += 1;            // 0..1 gait cycle of this leg
    const g = f < .5 ? { x: A * (1 - 4 * f), lift: 0 }                                       // stance: foot moves back at constant speed
      : (u => ({ x: -A + 2 * A * smooth(u), lift: Math.sin(Math.PI * u) * .17 * legL }))((f - .5) * 2);   // swing: foot arcs forward
    const tuck = Math.min(jump * .9, 36 * s) * (sd > 0 ? 1 : .55);
    const hop = (o.bounce || 0) * (1 - walk) * Math.max(0, Math.sin((o.bph || 0) + (sd > 0 ? 0 : Math.PI)));   // fighting bounce: feet lift in turn
    let foot = { x: x + lerp(spreadOf(sd) * s - (sd < 0 ? (o.plant || 0) * .6 : 0), g.x, walk), y: gy - g.lift * walk - jump - tuck - hop };
    const F = o.F && o.F[sd]; if (F && F.w > 0) foot = { x: lerp(foot.x, hip.x + F.x * legL, F.w), y: lerp(foot.y, hip.y + F.y * legL, F.w) };
    if (limp > 0) foot = { x: lerp(foot.x, hip.x + sd * 4 * s, limp), y: lerp(foot.y, hip.y + legL * .97, limp) };
    const pts = ik({ x: hip.x + sd * 6 * s, y: hip.y }, foot, D.leg[0] * s, D.leg[1] * s, -1, `${o.id}:leg${sd}`, { ax: x, flip: flip * (sx < 0 ? -1 : 1) });   // -1 => knee always forward
    ends['leg' + sd] = limbEnd(pts); prev['leg' + sd] = pts[1];
  });
  limb([hip, mid, neck]);
  if (o.belt) { const a = rot(-10 * s, -20 * s), b = rot(10 * s, -20 * s); ctx.strokeStyle = o.belt; ctx.lineWidth = 9 * s; limb([a, b]); ctx.strokeStyle = col; ctx.lineWidth = LW; }
  const swing = Math.cos(phase) * 45 * s * walk, es = o.fight ? 1 : -1, sprawl = side => side > 0 ? { m: 'rel', x: 50, y: 85 } : { m: 'rel', x: -30, y: -95 };   // one arm dangles, one is flung overhead (chosen so blends from the guard never cross the shoulder)
  const aR = o.R || { m: 'hang' }, aL = o.L || { m: 'hang' };
  ends.armR = limbEnd(ik(sh, armTarget(limp > 0 ? { m: 'mix', a: aR, b: sprawl(1), k: limp } : aR, 1, sh, s, -swing, t), D.arm[0] * s, D.arm[1] * s, 1, `${o.id}:armR`));
  ends.armL = limbEnd(ik(sh, armTarget(limp > 0 ? { m: 'mix', a: aL, b: sprawl(-1), k: limp } : aL, -1, sh, s, swing, t), D.arm[0] * s, D.arm[1] * s, es, `${o.id}:armL`));
  if (o.shoes) [-1, 1].forEach(sd => { const e = ends['leg' + sd]; ctx.fillStyle = o.shoes; ctx.strokeStyle = col; ctx.lineWidth = 4 * s; ctx.beginPath(); ctx.ellipse(e.x + 8 * s, e.y + 1 * s, 19 * s, 9 * s, 0, 0, 7); ctx.fill(); ctx.stroke(); });
  if (o.gloves) ['armR', 'armL'].forEach(k => { const e = ends[k]; ctx.fillStyle = o.gloves; ctx.strokeStyle = col; ctx.lineWidth = 4 * s; ctx.beginPath(); ctx.arc(e.x, e.y, 14 * s, 0, 7); ctx.fill(); ctx.stroke(); });
  ctx.strokeStyle = col; ctx.lineWidth = 11 * s; ctx.fillStyle = '#fffaf0'; ctx.beginPath(); ctx.arc(hc.x, hc.y, HR, 0, 7); ctx.fill(); ctx.stroke();
  if (o.hair) { ctx.fillStyle = o.hair; ctx.strokeStyle = col; ctx.lineWidth = 4 * s; for (let i = -2; i <= 2; i++) { const a0 = -Math.PI / 2 + i * .34, w = .16;
    ctx.beginPath(); ctx.moveTo(hc.x + Math.cos(a0 - w) * HR, hc.y + Math.sin(a0 - w) * HR); ctx.lineTo(hc.x + Math.cos(a0) * (HR + (30 - Math.abs(i) * 6) * s), hc.y + Math.sin(a0) * (HR + (30 - Math.abs(i) * 6) * s));
    ctx.lineTo(hc.x + Math.cos(a0 + w) * HR, hc.y + Math.sin(a0 + w) * HR); ctx.closePath(); ctx.fill(); ctx.stroke(); } }
  if (o.headband) { const yb = hc.y - HR * .38, hw = Math.sqrt(Math.max(0, HR * HR - (HR * .38) ** 2)); ctx.strokeStyle = o.headband; ctx.lineWidth = 9 * s; limb([{ x: hc.x - hw, y: yb }, { x: hc.x + hw, y: yb }]);
    for (let i = 0; i < 2; i++) { const pts = [{ x: hc.x - hw, y: yb }]; for (let k = 1; k <= 4; k++) pts.push({ x: hc.x - hw - k * 20 * s, y: yb + i * 9 * s + k * 5 * s + Math.sin((t || 0) * 9 + k * .9 + i * 1.7) * 7 * s * (k / 4) }); ctx.lineWidth = 6 * s; limb(pts); } }
  if (o.hat) hat(o.hat, hc, s * hs, col);
  face(hc, o.face || 'neutral', s * hs, t);
  ctx.restore();
  // world-space points for effects/tests (rotation and mirroring applied)
  const RT = p => { if (!o.rot) return p; const c = Math.cos(o.rot), n = Math.sin(o.rot), dx = p.x - hip.x, dy = p.y - hip.y; return { x: hip.x + c * dx - n * dy, y: hip.y + n * dx + c * dy }; };
  const W = p => { const q = RT(p); return { x: flip * sx < 0 ? 2 * x - q.x : q.x, y: q.y }; };   // includes whole-body rotation
  return { hc: W(hc), hip: W(hip), sh: W(sh), ends: Object.fromEntries(Object.entries(ends).map(([k, v]) => [k, W(v)])) };
}
function limbEnd(pts) { limb(pts); return pts[2]; }

