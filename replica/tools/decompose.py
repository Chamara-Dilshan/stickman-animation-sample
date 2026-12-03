# Decompose what the rig does not draw into compact coded primitives (circles, capsules, lines, dots, coarse polygons).
#   python3 replica/tools/decompose.py <frames dir> <fit.json> <out.json>
import cv2, numpy as np, json, sys, os
sys.path.insert(0, 'replica/tools')
from rig2d import render
S, FIT, OUT = sys.argv[1:4]; fit = {int(k): v for k, v in json.load(open(FIT)).items()}; G = {int(k): v for k, v in json.load(open('replica/data/ground.json')).items()}
RIG_LOC = float(os.environ.get('RIG_LOC', .65))
def polys(mask, eps=1.6, minarea=4):
    cs, _ = cv2.findContours(mask.astype(np.uint8), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE); out = []
    for c in cs:
        if cv2.contourArea(c) < minarea: continue
        a = cv2.approxPolyDP(c, eps, True).reshape(-1, 2)
        if len(a) >= 3: out.append([[int(x), int(y)] for x, y in a])
    return out
res = {}; stat = {'rig': 0, 'prim': 0, 'trace': 0}
for i in range(143):
    im = cv2.imread('%s/f%04d.png' % (S, i + 1)).astype(int); mx = im.max(2); black = (mx < 110).astype(np.uint8); black[318:, :130] = 0
    g = G.get(i)
    if g:   # remove the ground line itself (pure thin line pixels only)
        y0, th = g[0], g[1]; up = np.roll(black, 2, 0); dn = np.roll(black, -2, 0)
        for y in range(y0, y0 + th): black[y, :] = np.where((black[y - 2, :] == 0) & (black[min(359, y + th + 1), :] == 0), 0, black[y, :])
    R = np.zeros_like(black); q = fit.get(i); rig = {}
    if q:
        for t, p in q['fighters'].items(): R |= render(np.array(p), black.shape)
        reg = cv2.dilate(R, np.ones((31, 31), np.uint8)) > 0
        loc = float(np.logical_and(R > 0, black > 0)[reg].sum() / max(1, np.logical_or(R > 0, black > 0)[reg].sum()))
        if loc >= RIG_LOC: rig = q['fighters']
        else: R[:] = 0
    resid = black & (1 - cv2.erode(R, np.ones((3, 3), np.uint8))); resid = cv2.morphologyEx(resid, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
    n, lab, st, cen = cv2.connectedComponentsWithStats(resid, connectivity=8)
    circles, caps, lines, dots, trace = [], [], [], [], []
    dist = cv2.distanceTransform(resid, cv2.DIST_L2, 3)
    for k in range(1, n):
        x, y, w, h, a = [int(v) for v in st[k]]
        if a < 14: continue
        m = (lab == k).astype(np.uint8); ys, xs = np.where(m > 0)
        pts = np.column_stack([xs, ys]).astype(np.float32); (cx, cy), (rw, rh), ang = cv2.minAreaRect(pts); short, long_ = min(rw, rh), max(rw, rh)
        circ = a / (np.pi * (max(w, h) / 2) ** 2)
        if 16 <= w <= 34 and 16 <= h <= 34 and abs(w - h) <= 5 and circ > .8: circles.append([round(x + w / 2, 1), round(y + h / 2, 1), round(max(w, h) / 2, 1)])
        elif a < 260 and long_ < 22: dots.append([round(x + w / 2, 1), round(y + h / 2, 1), round(max(1.2, w / 2), 1), round(max(1.2, h / 2), 1)])
        elif short <= 5.5 and long_ >= 28 and a / (short * long_ + 1e-6) > .6:
            vx, vy, x0, y0 = cv2.fitLine(pts, cv2.DIST_L2, 0, .01, .01).ravel(); t = (xs - x0) * vx + (ys - y0) * vy
            lines.append([round(float(x0 + vx * t.min()), 1), round(float(y0 + vy * t.min()), 1), round(float(x0 + vx * t.max()), 1), round(float(y0 + vy * t.max()), 1), round(float(max(1.6, a / (t.max() - t.min() + 1))), 1)])
        elif h <= 34 and w >= 45 and short <= 20:   # body lying on the floor
            vx, vy, x0, y0 = cv2.fitLine(pts, cv2.DIST_L2, 0, .01, .01).ravel(); t = (xs - x0) * vx + (ys - y0) * vy; wd = a / (t.max() - t.min() + 1)
            r = wd / 2; caps.append([round(float(x0 + vx * (t.min() + r)), 1), round(float(y0 + vy * (t.min() + r)), 1), round(float(x0 + vx * (t.max() - r)), 1), round(float(y0 + vy * (t.max() - r)), 1), round(float(wd), 1)])
        else: trace += polys(m)
    # draw the primitives to measure coverage
    P = np.zeros_like(black)
    for cx, cy, r in circles: cv2.circle(P, (int(cx), int(cy)), int(r), 1, -1)
    for x1, y1, x2, y2, wd in caps + lines: cv2.line(P, (int(x1), int(y1)), (int(x2), int(y2)), 1, max(1, int(round(wd)))); 
    for cx, cy, rx, ry in dots: cv2.ellipse(P, (int(cx), int(cy)), (int(rx), int(ry)), 0, 0, 360, 1, -1)
    ncov = int(((black > 0) & ((R > 0) | (P > 0))).sum()); stat['rig'] += int(((black > 0) & (R > 0)).sum()); stat['prim'] += int(((black > 0) & (P > 0) & (R == 0)).sum()); stat['trace'] += int((black > 0).sum()) - ncov
    # grey slash arcs: coarse polygons
    grey = ((abs(im[..., 2] - im[..., 1]) < 14) & (abs(im[..., 1] - im[..., 0]) < 14) & (mx >= 110) & (mx < 238)).astype(np.uint8)
    grey = cv2.morphologyEx(grey, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8)); grey &= (1 - cv2.dilate(black, np.ones((3, 3), np.uint8))); grey[312:, :130] = 0
    gcol = [int(v) for v in im[grey > 0].mean(0)[::-1]] if grey.sum() else [180, 180, 180]
    res[i] = dict(rig=rig, circles=circles, caps=caps, lines=lines, dots=dots, trace=trace, grey=polys(grey, eps=1.4, minarea=12), gc=gcol)
json.dump(res, open(OUT, 'w'), separators=(',', ':'))
tot = sum(stat.values()); print({k: f'{100 * v / tot:.1f}%' for k, v in stat.items()}, 'of black pixels (excluding ground) explained by rig / primitives / traced')
