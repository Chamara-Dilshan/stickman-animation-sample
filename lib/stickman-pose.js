// Pose-to-pose animation for the stickman rig (needs lib/stickman-rig.js loaded first).
// A fighter is a list of sparse KEYS: { t, ...channels, e: easing used to ARRIVE at this key }.
// A channel that a key does not mention keeps the previous key's value (so keys only say what changes).
// Channels (all in the fighter's own frame, forward = +x):
//   hx   world x of the hip            h    hip height as a fraction of standing (1 = stand, .4 = kneeling)
//   air  extra px above the ground     lean torso lean (rad, + = forward)      bend spine curve (px, + = hunch forward)
//   hdx/hdy head offset (px)           R/L  hand target relative to the shoulder [x,y] in rig units (arm reach = 170)
//   FF/FB front / back foot [x, up]: x forward of the hip and up = lift above the ground, in LEG LENGTHS (up 0 = planted; while `air` > 0 it is lift relative to the hanging legs)
//   fw   weight of the foot targets (0 = walking gait)   am weight of the hand targets (0 = arms hang)
//   walk gait weight           fd   facing direction in the world (-1 left, 1 right); turning squashes through 0
//   rot  whole-body rotation about the hip (rad)   bob idle bounce amplitude (fraction of standing height)   f  face name
//   sl  1 = this is an intentional slide (feet may skate)   shx  shoulder pushed forward (px) for punches
// easing codes: 'b' fast arrival with a small overshoot (strikes), 's' smooth (default), 'o' fast-then-settle (strikes), 'i' accelerate in (anticipation -> release), 'l' linear,
//               'h' hold the old pose and snap at the very end.
const POSE_DEFAULT = { hx: 0, h: 1, air: 0, lean: 0, bend: 0, hdx: 0, hdy: 0, R: [78, -30], L: [52, -40], FF: [.2, 0], FB: [-.14, 0], fw: 1, am: 1, walk: 0, fd: 1, rot: 0, bob: 0, sl: 0, shx: 0, f: 'neutral' };
const EASE = { b: u => { const c = 1.9; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); }, s: u => u * u * (3 - 2 * u), o: u => 1 - Math.pow(1 - u, 3), i: u => u * u * u, l: u => u, h: u => (u < .88 ? 0 : (u - .88) / .12) };
function compileKeys(keys) {   // fill every key with the values carried over from the previous key
  let cur = { ...POSE_DEFAULT }; return keys.map(k => { cur = { ...cur, ...k }; return { ...cur, e: k.e || 's', t: k.t }; });
}
function poseAt(ck, t) {
  if (t <= ck[0].t) return ck[0]; const last = ck[ck.length - 1]; if (t >= last.t) return last;
  let i = 1; while (ck[i].t < t) i++; const a = ck[i - 1], b = ck[i], u = EASE[b.e]((t - a.t) / (b.t - a.t)), o = { ...b };
  for (const k in POSE_DEFAULT) { const x = a[k], y = b[k];
    if (k === 'R' || k === 'L') { // hands swing around the shoulder (polar interpolation, shortest arc): the elbow never flips when a hand crosses the body
      const a0 = Math.atan2(x[1], x[0]), a1 = Math.atan2(y[1], y[0]); let da = a1 - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
      const r0 = Math.hypot(x[0], x[1]), r1 = Math.hypot(y[0], y[1]), an = a0 + da * u, rr = r0 + (r1 - r0) * u; o[k] = [Math.cos(an) * rr, Math.sin(an) * rr]; continue; }
    if (typeof x === 'number') o[k] = x + (y - x) * u; else if (Array.isArray(x)) o[k] = x.map((v, j) => v + (y[j] - v) * u); else o[k] = u < 1 ? a[k] : b[k]; }
  o.f = a.f === b.f ? b.f : (u > .5 ? b.f : a.f); return o;
}
// ---- foot planting: feet that touch the floor stay where they landed (world space) and STEP when the body moves away ----
function bodyGeom(P, o) {
  const s = o.s, legL = 160 * s * .9, stand = legL * .995, bob = P.bob * Math.sin(P.__t * (o.bf || 8) + (o.ph || 0)), hh = Math.max(.12, P.h + bob);
  const crouch = stand * (1 - Math.min(hh, 1)), jump = P.air + stand * Math.max(0, hh - 1); return { legL, stand, crouch, jump, hipPx: stand - crouch + jump };
}
function buildFootTable(ck, o, dur, hz = 120) {
  const n = Math.ceil(dur * hz) + 1, tab = { hz, n, FF: new Array(n), FB: new Array(n) }, st = { FF: { pl: false, ax: 0, sw: null }, FB: { pl: false, ax: 0, sw: null } };
  for (let i = 0; i < n; i++) {
    const t = i / hz, P = { ...poseAt(ck, t), __t: t }, g = bodyGeom(P, o), dir = P.fd < 0 ? -1 : 1, legL = g.legL, rn = ((P.rot + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
    const free = P.walk > .3 || Math.abs(rn) > .35 || P.sl > .5 || P.fw < .5;
    for (const k of ['FF', 'FB']) {
      const want = P[k], dx = P.hx + dir * want[0] * legL, lift = (want[1] + P.air / legL) * legL, S = st[k]; let out;
      if (free || lift > .05 * legL) { S.pl = false; S.sw = null; out = { x: dx, lift, pl: false }; }
      else {
        if (!S.pl && !S.sw) { S.pl = true; S.ax = dx; }
        const maxdx = Math.sqrt(Math.max(0, Math.pow(.985 * legL, 2) - g.hipPx * g.hipPx));
        if (S.pl && (Math.abs(S.ax - P.hx) > maxdx * .9 || Math.abs(dx - S.ax) > .4 * legL)) { S.pl = false; S.sw = { t0: t, from: S.ax }; }
        if (S.sw) { const u = Math.min(1, (t - S.sw.t0) / .15), to = P.hx + Math.max(-maxdx * .85, Math.min(maxdx * .85, dx - P.hx)); out = { x: S.sw.from + (to - S.sw.from) * EASE.s(u), lift: Math.sin(Math.PI * u) * .2 * legL, pl: false }; if (u >= 1) { S.sw = null; S.pl = true; S.ax = to; } }
        else out = { x: S.ax, lift: 0, pl: true };
      }
      tab[k][i] = out;
    }
  }
  return tab;
}
function footAt(tab, k, t) { const f = Math.max(0, Math.min(tab.n - 1.001, t * tab.hz)), i = Math.floor(f), u = f - i, a = tab[k][i], b = tab[k][i + 1]; return { x: a.x + (b.x - a.x) * u, lift: a.lift + (b.lift - a.lift) * u, pl: a.pl && b.pl }; }
// pose -> options for stick(); st = per-fighter style {s, lw, bf}; x.tab = foot table, x.prev/x.dt = previous pose for follow-through
function poseOpts(P, t, o, x) {
  x = x || {}; const s = o.s; P = { ...P, __t: t }; const g = bodyGeom(P, o), legL = g.legL, hipUp = g.hipPx / legL, dir = P.fd < 0 ? -1 : 1;
  const hang = { m: 'hang' }, rel = a => ({ m: 'rel', x: a[0], y: a[1] });
  let lean = P.lean, R = P.R, L = P.L, hdx = P.hdx, hdy = P.hdy;
  if (x.prev) {   // overlapping action: the body leans into its own acceleration, the arms trail behind the torso, the head lags
    const v = (P.hx - x.prev.hx) / x.dt * dir, vl = (P.lean - x.prev.lean) / x.dt, k = Math.max(-1, Math.min(1, v / 1500));
    lean += k * .22 * (P.walk > .3 ? 0 : 1); R = [R[0] - k * 26, R[1] + Math.abs(k) * 10]; L = [L[0] - k * 20, L[1] + Math.abs(k) * 8]; hdx -= Math.max(-14, Math.min(14, vl * 5)); }
  let FF = { x: P.FF[0], y: hipUp - P.FF[1] - P.air / legL, w: P.fw }, FB = { x: P.FB[0], y: hipUp - P.FB[1] - P.air / legL, w: P.fw };
  if (x.tab) for (const [k, F] of [['FF', FF], ['FB', FB]]) { const f = footAt(x.tab, k, x.at); F.x = dir * (f.x - P.hx) / legL; F.y = hipUp - f.lift / legL; }
  return { id: o.id, x: P.hx, gx: P.hx, gy: o.gy, s, color: o.color, flip: dir, sx: Math.abs(P.fd), walk: P.walk,   // flip = facing (the gait phase runs with the facing direction), sx squashes through 0 while turning
    lean, bend: P.bend, hdx, hdy, rot: P.rot, shx: P.shx,
    crouch: g.crouch, jump: g.jump, face: P.f, fight: true, lw: o.lw, hs: o.hs, ...o.costume,
    R: P.am >= .999 ? rel(R) : { m: 'mix', a: hang, b: rel(R), k: P.am }, L: P.am >= .999 ? rel(L) : { m: 'mix', a: hang, b: rel(L), k: P.am }, F: { 1: FF, '-1': FB } };
}
