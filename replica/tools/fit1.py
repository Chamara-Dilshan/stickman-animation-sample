import cv2, numpy as np, sys, json
sys.path.insert(0, 'replica/tools')
from rig2d import render, NAMES, joints
from comps import mask_of
def target_mask(f):
    im, dark, gl = mask_of(f)
    d = dark.copy(); d[316:, :125] = 0
    for y in gl: d[max(0, y - 1):y + 2, :] = 0
    return d
def loss_fn(T, dT, roi):
    x0, y0, x1, y1 = roi; Tr = T[y0:y1, x0:x1]; dTr = dT[y0:y1, x0:x1]
    def f(p):
        R = render(p, T.shape)[y0:y1, x0:x1]
        dR = cv2.distanceTransform(1 - R, cv2.DIST_L2, 3)
        return float((R * dTr).sum() + (Tr * dR).sum() + 2.0 * np.logical_xor(R, Tr).sum())
    return f
def es(f, p0, sig, iters=80, lam=48, rng=np.random.default_rng(1)):
    mu = lam // 4; m = p0.copy(); sg = sig.copy(); best = (f(m), m.copy())
    for it in range(iters):
        pop = m + rng.standard_normal((lam, len(m))) * sg
        pop[0] = m
        fs = np.array([f(q) for q in pop]); idx = np.argsort(fs)[:mu]
        if fs[idx[0]] < best[0]: best = (fs[idx[0]], pop[idx[0]].copy())
        m = pop[idx].mean(0); sg *= 0.955
    return best
if __name__ == '__main__':
    S = sys.argv[1]; i = int(sys.argv[2])
    T = target_mask('%s/f%04d.png' % (S, i + 1)); dT = cv2.distanceTransform(1 - T, cv2.DIST_L2, 3)
    ys, xs = np.where(T[:312] > 0)
    print('bbox', xs.min(), xs.max(), ys.min(), ys.max())
    roi = (max(0, xs.min() - 25), max(0, ys.min() - 25), min(640, xs.max() + 25), min(360, ys.max() + 25))
    p0 = np.array([ (xs.min()+xs.max())/2, 262, 0, 0, .1, .2, -.1, .2, .1, .0, -.1, .0, 1.0 ])
    sig = np.array([6, 4, .15, .15] + [.3] * 8 + [.05])
    f = loss_fn(T, dT, roi); import time; t0 = time.time(); b, p = es(f, p0, sig, iters=120); print('loss', b, 'time', time.time() - t0)
    print(dict(zip(NAMES, np.round(p, 2))))
    R = render(p, T.shape); out = np.full((360, 640, 3), 255, np.uint8); out[T > 0] = (0, 0, 0); out[(R > 0) & (T == 0)] = (0, 0, 255); out[(R == 0) & (T > 0)] = (255, 0, 0)
    x0, y0, x1, y1 = roi; c = cv2.resize(out[y0:y1, x0:x1], None, fx=4, fy=4, interpolation=cv2.INTER_NEAREST); cv2.imwrite(sys.argv[3], c)
