import cv2, numpy as np, sys, glob
ref, rep = sys.argv[1], sys.argv[2]
rows = []
for i in range(1, 144):
    a = cv2.imread('%s/f%04d.png' % (ref, i)); b = cv2.imread('%s/r%04d.png' % (rep, i))
    a2 = cv2.resize(a, (1280, 720), interpolation=cv2.INTER_CUBIC).astype(int); b = b.astype(int)
    a2[632:, :250] = 255; b[632:, :250] = 255      # watermark corner
    ga = a2.mean(2) < 128; gb = b.mean(2) < 128
    inter = (ga & gb).sum(); uni = (ga | gb).sum()
    rows.append((i - 1, inter / max(1, uni), np.abs(a2 - b).mean()))
iou = np.array([r[1] for r in rows]); print('mean black-IoU %.3f  worst:' % iou.mean(), sorted([(round(r[1], 2), r[0]) for r in rows])[:12])
print('mean abs colour error %.2f' % np.mean([r[2] for r in rows]))
