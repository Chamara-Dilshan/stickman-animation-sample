# build data/coded.js (pose fits + red glows + ground) and data/trace_hybrid.js (touch-up relative to the coded rig)
import json, subprocess, sys, os
FIT = sys.argv[1]; S = sys.argv[2]
fit = json.load(open(FIT)); red = json.load(open('replica/data/red_blobs.json')); ground = json.load(open('replica/data/ground.json'))
coded = {'fit': {k: {'fighters': v['fighters']} for k, v in fit.items()}, 'red': red, 'ground': ground}
open('replica/data/coded.js', 'w').write('window.CODED=' + json.dumps(coded, separators=(',', ':')) + ';')
env = dict(os.environ, RIG_MIN='0')
subprocess.run(['python3', 'replica/tools/trace.py', S, FIT, 'replica/data/trace_hybrid.json'], env=env, check=True, stdout=subprocess.DEVNULL)
d = json.load(open('replica/data/trace_hybrid.json'))
open('replica/data/trace_hybrid.js', 'w').write('window.HYBRID=' + json.dumps(d, separators=(',', ':')) + ';')
print('built coded.js + trace_hybrid.js')
