# overlay.py <frames dir> <fit.json> <out.png> <frame...>  : black = matched, blue = reference only, red = rig only
import cv2, numpy as np, json, sys
sys.path.insert(0, 'replica/tools')
from rig2d import render
from fit1 import target_mask
S, FIT, OUT = sys.argv[1:4]; fr = [int(x) for x in sys.argv[4:]]; d = json.load(open(FIT)); tiles = []
for i in fr:
    T = target_mask('%s/f%04d.png' % (S, i + 1)); R = np.zeros_like(T)
    for t, p in d[str(i)]['fighters'].items(): R |= render(np.array(p), T.shape)
    out = np.full((360, 640, 3), 255, np.uint8); out[(T > 0) & (R > 0)] = (0, 0, 0); out[(T > 0) & (R == 0)] = (255, 0, 0); out[(R > 0) & (T == 0)] = (0, 0, 255)
    ys, xs = np.where((T > 0) | (R > 0)); x0, x1 = max(0, xs.min() - 5), min(640, xs.max() + 5); y0 = max(0, ys.min() - 5); y1 = min(360, ys.max() + 5)
    c = cv2.resize(out[y0:y1, x0:x1], None, fx=3, fy=3, interpolation=cv2.INTER_NEAREST); cv2.putText(c, 'f%d iou %.2f' % (i, d[str(i)]['iou']), (5, 18), cv2.FONT_HERSHEY_SIMPLEX, .6, (0, 128, 0), 2); tiles.append(c)
H = max(t.shape[0] for t in tiles); W = sum(t.shape[1] for t in tiles) + 6 * len(tiles)
cv2.imwrite(OUT, np.hstack([np.vstack([t, np.full((H - t.shape[0], t.shape[1], 3), 255, np.uint8)]) if t.shape[0] < H else t for t in tiles]))
