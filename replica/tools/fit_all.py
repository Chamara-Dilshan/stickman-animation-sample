# Fit the 2-D rig to every reference frame:  python3 replica/tools/fit_all.py <frames dir> <out.json> [first last]
import cv2, numpy as np, sys, json, time
sys.path.insert(0, 'replica/tools')
from rig2d import render, joints
from fit1 import target_mask, loss_fn, es
S, OUT = sys.argv[1], sys.argv[2]; F0 = int(sys.argv[3]) if len(sys.argv) > 3 else 44; F1 = int(sys.argv[4]) if len(sys.argv) > 4 else 143
P_STAND = np.array([0, 262, 0, 0, .15, .1, -.15, .1, .2, 0, -.2, 0, 1.0, 1, 1, 1])
SIG = np.array([8, 5, .2, .2] + [.35] * 8 + [.06, .08, .08, .08])
NP = 16
def iou(a, b): u = np.logical_or(a, b).sum(); return float(np.logical_and(a, b).sum() / max(1, u))
def comps_of(T):
    n, lab, st, cen = cv2.connectedComponentsWithStats(T, connectivity=8)
    c = [(int(st[k][0]), int(st[k][1]), int(st[k][2]), int(st[k][3]), int(st[k][4]), lab == k) for k in range(1, n) if st[k][4] > 500 and st[k][3] >= 55]   # standing figures only; floor bodies / heads are traced
    return sorted(c, key=lambda q: -q[4])[:2]
tracks = {}          # id -> last params
out = {}
import os
if os.environ.get('RESUME'):
    out = {int(k): v for k, v in json.load(open(OUT)).items() if int(k) < F0}
    last = out[max(out)]['fighters']
    for kk, v in list(last.items())[:2]: tracks[int(kk)] = np.array(v)
for i in range(F0, F1 + 1):
    T = target_mask('%s/f%04d.png' % (S, i + 1)); dT = np.minimum(cv2.distanceTransform(1 - T, cv2.DIST_L2, 3), 14)
    cs = comps_of(T); fighters = []; t0 = time.time()
    # decide how many fighters per component
    jobs = []
    for (x, y, w, h, a, mask) in cs:
        k = 2 if a > 3300 else 1
        jobs.append((x, y, w, h, a, mask, k))
    used = set()
    for (x, y, w, h, a, mask, k) in jobs:
        ids = sorted(tracks.keys(), key=lambda t: abs(tracks[t][0] - (x + w / 2)))
        pick = [t for t in ids if t not in used][:k]
        while len(pick) < k:
            nid = max(list(tracks.keys()) + [-1]) + 1 if not [t for t in tracks if t not in used and t not in pick] else None
            if nid is None: break
            tracks[nid] = P_STAND.copy(); tracks[nid][0] = x + w / 2; pick.append(nid)
        for t in pick: used.add(t)
        roi = (max(0, x - 20), max(0, y - 20), min(640, x + w + 20), min(360, y + h + 20))
        Tm = (mask).astype(np.uint8)
        dTm = np.minimum(cv2.distanceTransform(1 - T, cv2.DIST_L2, 3), 14)
        if k == 1:
            t = pick[0]; cands = []
            base = tracks[t].copy(); b2 = base.copy(); b2[0] = x + w / 2; b2[1] = min(b2[1], y + h - 52 if h < 125 else y + 60)
            def swp(q, arms, legs):
                q = q.copy()
                if arms: q[4:6], q[6:8] = q[6:8].copy(), q[4:6].copy()
                if legs: q[8:10], q[10:12] = q[10:12].copy(), q[8:10].copy()
                return q
            cands = [base, b2, swp(base, 1, 0), swp(base, 0, 1), swp(base, 1, 1)]
            def f_one(p, t=t): return None
            best = None
            for c0 in cands:
                fl = loss_fn(Tm, dTm, roi); b, p = es(fl, c0, SIG, iters=60)
                b, p = es(fl, p, SIG * .35, iters=60)
                if best is None or b < best[0]: best = (b, p)
            if iou(render(best[1], T.shape) > 0, Tm > 0) < .84:      # warm start failed (fighter entering / odd pose): random multi-start
                rng2 = np.random.default_rng(i); fl = loss_fn(Tm, dTm, roi); pool = []
                for _ in range(450):
                    q = P_STAND.copy(); q[0] = x + w * rng2.uniform(.25, .75); q[1] = y + h * rng2.uniform(.3, .75); q[2] = rng2.uniform(-1.5, 1.5); q[3] = rng2.uniform(-.5, .5)
                    q[4:12] = rng2.uniform(-2.4, 2.4, 8); q[12] = 1.0; pool.append((fl(q), q))
                pool.sort(key=lambda z: z[0])
                for _, q in pool[:5]:
                    b, p2 = es(fl, q, SIG, iters=60); b, p2 = es(fl, p2, SIG * .35, iters=50)
                    if b < best[0]: best = (b, p2)
            tracks[t] = best[1]; fighters.append((t, best[1]))
        else:
            ta, tb = pick[0], pick[1]
            def pair_loss(vec):
                pa, pb = vec[:NP], vec[NP:]
                R = render(pa, T.shape) | render(pb, T.shape)
                x0, y0, x1, y1 = roi; Rr = R[y0:y1, x0:x1]; Tr = Tm[y0:y1, x0:x1]
                dR = cv2.distanceTransform(1 - Rr, cv2.DIST_L2, 3)
                return float((Rr * dTm[y0:y1, x0:x1]).sum() + (Tr * dR).sum() + 2.0 * np.logical_xor(Rr, Tr).sum())
            def swp2(q, arms, legs):
                q = q.copy()
                if arms: q[4:6], q[6:8] = q[6:8].copy(), q[4:6].copy()
                if legs: q[8:10], q[10:12] = q[10:12].copy(), q[8:10].copy()
                return q
            sig2 = np.concatenate([SIG, SIG]); best = None
            for (aa, al, ba, bl) in [(0, 0, 0, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 1, 0), (0, 0, 0, 1), (1, 1, 1, 1)]:
                v0 = np.concatenate([swp2(tracks[ta], aa, al), swp2(tracks[tb], ba, bl)])
                b, v = es(pair_loss, v0, sig2, iters=55, lam=72)
                if best is None or b < best[0]: best = (b, v)
            b, v = es(pair_loss, best[1], sig2 * .35, iters=70, lam=72)
            tracks[ta], tracks[tb] = v[:NP], v[NP:]; fighters += [(ta, v[:NP]), (tb, v[NP:])]
    # quality
    R = np.zeros_like(T)
    for t, p in fighters: R |= render(p, T.shape)
    q = {'iou': iou(R > 0, T > 0), 'fighters': {int(t): [round(float(v), 3) for v in p] for t, p in fighters}, 'comps': [(c[0], c[1], c[2], c[3], c[4]) for c in cs]}
    out[i] = q; print(i, 'iou %.2f' % q['iou'], 'n', len(fighters), 'ncomp', len(cs), '%.1fs' % (time.time() - t0), flush=True)
    json.dump(out, open(OUT, 'w'))
