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
// easing codes: 's' smooth (default), 'o' fast-then-settle (strikes), 'i' accelerate in (anticipation -> release), 'l' linear,
//               'h' hold the old pose and snap at the very end.
const POSE_DEFAULT = { hx: 0, h: 1, air: 0, lean: 0, bend: 0, hdx: 0, hdy: 0, R: [78, -30], L: [52, -40], FF: [.2, 0], FB: [-.14, 0], fw: 1, am: 1, walk: 0, fd: 1, rot: 0, bob: 0, f: 'neutral' };
const EASE = { s: u => u * u * (3 - 2 * u), o: u => 1 - Math.pow(1 - u, 3), i: u => u * u * u, l: u => u, h: u => (u < .88 ? 0 : (u - .88) / .12) };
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
// pose -> options for stick(); st = per-fighter style {s, lw, bf}, dir = the side the fighter starts on (+1 faces right)
function poseOpts(P, t, o) {
  const s = o.s, legL = 160 * s * .9, stand = legL * .995, bob = P.bob * Math.sin(t * (o.bf || 8) + (o.ph || 0));
  const hh = Math.max(.12, P.h + bob), hang = { m: 'hang' }, rel = a => ({ m: 'rel', x: a[0], y: a[1] });
  const crouch = stand * (1 - Math.min(hh, 1)), jump = P.air + stand * Math.max(0, hh - 1), hipUp = (stand - crouch + jump) / legL;   // hip height above ground in leg lengths
  return { id: o.id, x: P.hx, gx: P.hx, gy: o.gy, s, color: o.color, flip: 1, sx: P.fd, walk: P.walk, lean: P.lean, bend: P.bend, hdx: P.hdx, hdy: P.hdy, rot: P.rot,
    crouch, jump, face: P.f, fight: true, lw: o.lw, hs: o.hs, ...o.costume,
    R: P.am >= .999 ? rel(P.R) : { m: 'mix', a: hang, b: rel(P.R), k: P.am }, L: P.am >= .999 ? rel(P.L) : { m: 'mix', a: hang, b: rel(P.L), k: P.am },
    F: { 1: { x: P.FF[0], y: hipUp - P.FF[1] - P.air / legL, w: P.fw }, '-1': { x: P.FB[0], y: hipUp - P.FB[1] - P.air / legL, w: P.fw } } };   // while airborne the feet travel with the body
}
