// render replica frames and write PNGs:  node replica/tools/compare.js <outdir> [pure] [frames...]
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs');
(async () => { const [out, pure, ...fr] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1300, height: 900 } }); await p.goto('file://' + path.resolve(process.env.PAGE || 'replica/index.html'));
  const frames = fr.length ? fr.map(Number) : [...Array(143).keys()];
  for (const f of frames) { const d = await p.evaluate(([f, pu]) => { window.renderFrameIndex(f, pu === 'pure'); return document.getElementById('c').toDataURL('image/png'); }, [f, pure]);
    fs.writeFileSync(path.join(out, `r${String(f + 1).padStart(4, '0')}.png`), Buffer.from(d.split(',')[1], 'base64')); }
  await b.close(); })();
