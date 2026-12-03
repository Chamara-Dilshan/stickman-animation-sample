// Render a page that exposes window.renderAt(seconds) into an MP4 (needs playwright + ffmpeg).
// usage: node tools/render-video.js <page.html> <out.mp4> [seconds=20] [fps=30] [audio.wav] [query]
// env BLUR=n renders n sub-frames per frame (motion blur) when the page exposes window.renderBlur(t, n, shutter, fps); SHUTTER=0.6 by default
const { chromium } = require('playwright'); const fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync } = require('child_process');
(async () => {
  const [page, out, sec = 20, fps = 30, audio, query = ''] = process.argv.slice(2);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'frames-'));
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 1400 } });
  await p.goto('file://' + path.resolve(page) + query);
  const n = Math.round(sec * fps);
  for (let i = 0; i < n; i++) {                      // exact canvas pixels, not a screenshot
    const d = await p.evaluate(([s, n, sh, f]) => { if (n > 1 && window.renderBlur) window.renderBlur(s, n, sh, f); else window.renderAt(s); return document.getElementById('c').toDataURL('image/png'); }, [i / fps, +(process.env.BLUR || 1), +(process.env.SHUTTER || .6), +fps]);
    fs.writeFileSync(path.join(dir, `f${String(i).padStart(5, '0')}.png`), Buffer.from(d.split(',')[1], 'base64'));
  }
  await b.close();
  const args = ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', path.join(dir, 'f%05d.png')];
  if (audio) args.push('-i', audio);
  args.push('-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '17', '-preset', 'slow');
  if (audio) args.push('-c:a', 'aac', '-b:a', '192k', '-shortest');
  args.push('-movflags', '+faststart', out);
  execFileSync('ffmpeg', args, { stdio: 'inherit' }); fs.rmSync(dir, { recursive: true, force: true }); console.log('wrote', out);
})();
