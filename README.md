# Stickman animation sample

Canvas stickman: keyframes with smoothstep easing, two-bone IK for arms and legs,
swappable face expressions, stroke-reveal arrow, captions timed to a script.

- `index.html` - live animation (open in a browser). Add `?reel` for the vertical 9:16 version.
- `videos/stickman-16x9.mp4` - 1920x1080, 10 s
- `videos/stickman-reel-9x16.mp4` - 1080x1920 (Reels / Shorts / TikTok), 10 s

## Facebook page ad (1:1, 20 s, with sound)

- `ad/stick-follow-ad-1x1.mp4` - 1080x1080 "Follow my page" ad
- `ad/index.html` - the live, scrubbable animation source
- `ad/make_audio.py` - generates the music bed + sound effects (numpy)

## Reusing the techniques
- `docs/TECHNIQUES.md` - how everything works, bugs we hit and fixes, ideas for the next version
- `lib/stickman-rig.js` - reusable rig/IK/faces/hats/icons (see `examples/minimal.html`)
- `tools/render-video.js` - render any `renderAt(t)` page to MP4; `tools/make_audio.py` - sound by code
- Latest ad: `ad/stick-follow-ad-1x1-v4.mp4`
- `tools/test-rig.js` - automated rig test; run it after any animation change
- Fight scene: `fight/stick-fight-16x9.mp4` (source `fight/index.html`); tests: `node tools/test-fight.js fight/index.html`
