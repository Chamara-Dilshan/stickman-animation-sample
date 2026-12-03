"""2-D black stickman rig used to fit the reference (screen-space, numpy/cv2). Joint angles are measured from straight down, + = toward +x (image right)."""
import numpy as np, cv2
L = dict(torso=34., head=14., ua=22., fa=22., th=25., sh=25., armw=6.5, legw=8.5, torw=12.5, hand=5.6, foot=5.2)
# param layout (13): px py t hd | aR1 aR2 aL1 aL2 | lR1 lR2 lL1 lL2 | s
NAMES = ['px', 'py', 't', 'hd', 'aR1', 'aR2', 'aL1', 'aL2', 'lR1', 'lR2', 'lL1', 'lL2', 's', 'ka', 'kl', 'kt']
def d(a): return np.array([np.sin(a), np.cos(a)])
def joints(p):
    px, py, t, hd, aR1, aR2, aL1, aL2, lR1, lR2, lL1, lL2, s, ka, kl, kt = p
    H = np.array([px, py]); up = np.array([np.sin(t), -np.cos(t)])
    N = H + up * L['torso'] * kt * s; S = N - up * 5 * s
    C = N + np.array([np.sin(t + hd), -np.cos(t + hd)]) * (L['head'] + 0.5) * s * (1 + .3 * (kt - 1))
    def chain(o, a1, a2, l1, l2):
        m = o + d(a1) * l1 * s; e = m + d(a1 + a2) * l2 * s; return [o, m, e]
    return dict(H=H, N=N, S=S, C=C, armR=chain(S, aR1, aR2, L['ua'] * ka, L['fa'] * ka), armL=chain(S, aL1, aL2, L['ua'] * ka, L['fa'] * ka),
                legR=chain(H, lR1, lR2, L['th'] * kl, L['sh'] * kl), legL=chain(H, lL1, lL2, L['th'] * kl, L['sh'] * kl))
def render(p, shape=(360, 640), img=None, ss=1):
    j = joints(p); s = p[12]
    m = np.zeros(shape, np.uint8) if img is None else img
    def poly(pts, w):
        q = [tuple(int(round(v * ss)) for v in pt) for pt in pts]
        for a, b in zip(q[:-1], q[1:]): cv2.line(m, a, b, 1, max(1, int(round(w * s * ss))), cv2.LINE_8)
        for a in q: cv2.circle(m, a, max(1, int(round(w * s * ss / 2))), 1, -1)
    poly(j['legR'], L['legw']); poly(j['legL'], L['legw']); poly([j['H'], j['N']], L['torw']); poly(j['armR'], L['armw']); poly(j['armL'], L['armw'])
    for e in (j['armR'][2], j['armL'][2]): cv2.circle(m, tuple(int(round(v * ss)) for v in e), int(round(L['hand'] * s * ss)), 1, -1)
    for e in (j['legR'][2], j['legL'][2]): cv2.circle(m, tuple(int(round(v * ss)) for v in e), int(round(L['foot'] * s * ss)), 1, -1)
    cv2.circle(m, tuple(int(round(v * ss)) for v in j['C']), int(round(L['head'] * s * ss)), 1, -1)
    return m
