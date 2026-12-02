import numpy as np, wave
SR=44100; N=SR*20; out=np.zeros(N)
def add(t0, sig, g=1.0):
    i=int(t0*SR); j=min(N,i+len(sig))
    if i<N: out[i:j]+=sig[:j-i]*g
def tt(d): return np.arange(int(d*SR))/SR
def env(d,a=.005,r=None):
    t=tt(d); r=r or d*.8
    return np.minimum(t/a,1)*np.exp(-t/(r/4))
def sq(f,d,duty=.5): t=tt(d); return np.where((t*f)%1<duty,1,-1)*env(d)
def tri(f,d): t=tt(d); return (2*np.abs(2*((t*f)%1)-1)-1)*env(d)
def sine(f,d): t=tt(d); return np.sin(2*np.pi*f*t)*env(d)
def sweep(f0,f1,d,kind='sine'):
    t=tt(d); f=f0+(f1-f0)*(t/d); ph=2*np.pi*np.cumsum(f)/SR
    w=np.sin(ph) if kind=='sine' else np.sign(np.sin(ph))
    return w*np.minimum(t/.01,1)*np.exp(-t/(d*.5))
def noise(d,lp=.0): 
    n=np.random.RandomState(1).randn(int(d*SR)); return n*np.exp(-tt(d)/(d*.3))
def kick(): return sweep(150,40,.18)*1.2
def hat(): n=noise(.05); return np.diff(np.concatenate([[0],n]))*.5
def note(m): return 440*2**((m-69)/12)

# --- music bed (120 bpm) ---
beat=.5
# A/B/C sections (0-10.4): sparse minor bass + soft pluck melody
bass_minor=[45,45,50,48]            # A2 A2 D3 C3
for k in range(int(10.4/1.0)):
    add(k*1.0, tri(note(bass_minor[k%4]),.9), .22)
mel=[69,72,76,72,71,69,67,64]
for k,m in enumerate(mel*3):
    t0=3.3+k*.5
    if t0<10.4: add(t0, sine(note(m),.4), .12)
# D/E sections (10.4-20): major, drums + arps
prog=[48,43,45,41]   # C G A F bass roots (C3 G2 A2 F2)
roots=[60,55,57,53]
for k in range(int((20-10.4)/.5)):
    t0=10.4+k*.5; bar=int((t0-10.4)/2)%4
    add(t0, sq(note(prog[bar]),.45,.4), .12)
    add(t0, kick(), .55)
    add(t0+.25, hat(), .35)
    for q in range(2):
        arp=[0,4,7,12][(k*2+q)%4]
        add(t0+q*.25, sq(note(roots[bar]+12+arp),.2,.25), .07)
# --- sfx ---
for i in range(8): add(.2+i*.17, sweep(120,60,.08), .5) if i<8 else None  # footsteps while walking in
add(1.7, sweep(330,196,.9,'sq'), .25)        # sad wah
add(2.6, sweep(196,130,.9,'sq'), .22)
add(3.25, noise(.6)*np.linspace(1,0,int(.6*SR)), .25)      # whoosh
for te in [4.12,4.55,4.82]: add(te, sweep(160,50,.22), .9) if te==4.12 else add(te, sweep(160,50,.12), .35)  # thud + bounces
for k,m in enumerate([72,76,79]): add(4.45+k*.07, sq(note(m),.12), .2)  # shock sting
for te in [7.1,8.4,9.5]:
    add(te, sweep(400,120,.12), .5); add(te+.02, noise(.04), .25)  # click press
for te in [8.0,9.3,10.4]:
    add(te, sine(note(88),.35), .3); add(te+.08, sine(note(95),.4), .3)  # ding when follower arrives
for k,m in enumerate([60,64,67,72,76]): add(10.45+k*.09, sq(note(m),.3,.25), .16)   # fanfare
for i in range(60):   # counter ramp ticks
    t0=10.8+i*(4.4/60); add(t0, sine(500+i*14,.04), .12)
add(12.5, noise(.5)*np.linspace(1,0,int(.5*SR)), .3)   # confetti pop
add(12.5, sweep(300,900,.25), .25)
for k,m in enumerate([60,64,67,72,76,79]): add(15.5+k*.05, sq(note(m),.9,.3), .09)  # CTA chord sparkle
add(15.5, kick(), .9)
for k,m in enumerate([67,72,76,79,84]): add(13.96+k*.07, sq(note(m),.5,.25), .2)
add(13.96, noise(.6)*np.linspace(1,0,int(.6*SR)), .35)
add(13.96, kick(), .9)
out=out/np.max(np.abs(out))*.85
out[-int(.6*SR):]*=np.linspace(1,0,int(.6*SR))
with wave.open('ad.wav','w') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out*32767).astype(np.int16).tobytes())
print('ok')
