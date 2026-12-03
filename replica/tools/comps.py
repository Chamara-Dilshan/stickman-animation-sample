import cv2, numpy as np, glob, sys
fs = sorted(glob.glob(sys.argv[1] + '/f0*.png')) if len(sys.argv) > 1 and __name__ == '__main__' else []
def mask_of(f):
    im = cv2.imread(f)
    dark = (im.max(2) < 110).astype(np.uint8)
    # ground line: long thin horizontal runs
    rows = dark.sum(1)
    gl = [y for y in range(360) if rows[y] > 150]
    for y in gl: dark[max(0, y - 1):y + 2, :] = 0 if False else dark[max(0, y - 1):y + 2, :]
    return im, dark, gl
if __name__ == '__main__':
    for i, f in enumerate(fs):
        im, dark, gl = mask_of(f)
        d = dark.copy(); d[316:, :125] = 0
        for y in gl: d[y - 1:y + 2, :] = np.where(d[y - 2:y - 1, :] + d[y + 2:y + 3, :] > 0, d[y - 1:y + 2, :], 0)
        n, lab, st, cen = cv2.connectedComponentsWithStats(d, connectivity=8)
        big = [(int(s[0]), int(s[1]), int(s[2]), int(s[3]), int(s[4])) for s in st[1:] if s[4] > 25]
        print(i, 'gl', gl[:2], len(gl), 'comps', big)
