# Trace everything the rig does not explain into vector polygons, per frame:
#   python3 replica/tools/trace.py <frames dir> <fit.json> <out.json>
import cv2, numpy as np, sys, json, glob
sys.path.insert(0, 'replica/tools')
from rig2d import render
S, FIT, OUT = sys.argv[1:4]
import os; RIG_MIN = float(os.environ.get('RIG_MIN', .8))
fit = {int(k): v for k, v in json.load(open(FIT)).items()}
UP = 4
def polys(mask, eps=0.8, minarea=3):
    """binary mask (ref px) -> smooth polygon rings in ref px, even-odd"""
    if mask.sum() == 0: return []
    big = cv2.resize(mask.astype(np.float32), None, fx=UP, fy=UP, interpolation=cv2.INTER_CUBIC)
    big = cv2.GaussianBlur(big, (0, 0), 1.4); big = (big > .5).astype(np.uint8)
    cs, hier = cv2.findContours(big, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    out = []
    for c in cs:
        if abs(cv2.contourArea(c)) < minarea * UP * UP: continue
        a = cv2.approxPolyDP(c, eps * UP * .5, True).reshape(-1, 2) / UP
        if len(a) >= 3: out.append([[round(float(x), 2), round(float(y), 2)] for x, y in a])
    return out
res = {}
files = sorted(glob.glob(S + '/f0*.png'))
for i, f in enumerate(files):
    im = cv2.imread(f).astype(int); b, g, r = im[..., 0], im[..., 1], im[..., 2]; mx = im.max(2)
    black = (mx < 110).astype(np.uint8); black[318:, :130] = 0     # FlipaClip watermark corner (below the ground line)
    # rig coverage (what the poses already explain)
    R = np.zeros(black.shape, np.uint8)
    q = fit.get(i); use = False
    if q:
        for t, p in q['fighters'].items(): R |= render(np.array(p), black.shape)
        reg = cv2.dilate(R, np.ones((31, 31), np.uint8)) > 0   # judge the rig only where it draws (floor bodies etc. are traced anyway)
        loc = float(np.logical_and(R > 0, black > 0)[reg].sum() / max(1, np.logical_or(R > 0, black > 0)[reg].sum()))
        q['loc'] = loc; use = loc >= RIG_MIN
        if not use: R[:] = 0
    resid = black & (1 - cv2.erode(R, np.ones((3, 3), np.uint8)))
    erase = R & (1 - cv2.dilate(black, np.ones((3, 3), np.uint8)))   # rig pixels the reference does not have
    wm = np.zeros(black.shape, bool); wm[312:, :130] = True      # FlipaClip watermark, not part of the artwork
    grey = ((abs(r - g) < 14) & (abs(g - b) < 14) & (mx >= 110) & (mx < 238)).astype(np.uint8)
    # grey also appears as antialiasing around black edges: only keep blobs
    grey = cv2.morphologyEx(grey, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8)); grey &= (1 - cv2.dilate(black, np.ones((3, 3), np.uint8))); grey[wm] = 0
    # red: levels by redness
    redness = np.clip(((r - (g + b) / 2) / 255.0), 0, 1)
    levels = []
    thrs = [.12, .3, .5, .7, 9]
    for lv in range(4):
        m = (redness > thrs[lv]).astype(np.uint8); m &= (1 - black); m[wm] = 0
        band = m & (redness <= thrs[lv + 1]).astype(np.uint8)
        P = polys(m, minarea=2)
        if P:
            col = im[band > 0].mean(0)[::-1] if band.sum() else im[m > 0].mean(0)[::-1]
            levels.append({'c': [int(v) for v in col], 'p': P})
    # pixel colour of red core (mean) for the strongest level
    gcol = [int(v) for v in im[grey > 0].mean(0)[::-1]] if grey.sum() else [180, 180, 180]
    res[i] = {'gc': gcol, 'erase': polys(erase, minarea=1), 'resid': polys(resid, minarea=2), 'grey': polys(grey, minarea=6), 'red': levels,
              'rig': (q['fighters'] if use else {}), 'rigall': (q['fighters'] if q else {}), 'iou': (round(q['loc'], 3) if q else None)}
    if i % 20 == 0: print(i, len(res[i]['resid']), len(res[i]['grey']), len(res[i]['red']), flush=True)
json.dump(res, open(OUT, 'w'), separators=(',', ':'))
print('wrote', OUT)
