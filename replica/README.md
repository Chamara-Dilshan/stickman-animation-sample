# Replica of the black stickman fight (`reference/flipaclip-stickman-fight.mp4`)

`stickman-fight-replica-flipaclip.mp4` — 1280x720, 13 fps, 143 frames, silent (the reference's audio track is silent).
Open `index.html` to play it live (`?rig` shows the rig-only version).

## How it was made (and what is exact)
1. Every reference frame is extracted and segmented: black shapes, grey slash arcs, red glows (4 soft levels).
2. A 2-D stickman rig (`tools/rig2d.py`, 16 params per fighter, ported to JS in `index.html`) is fitted to each frame
   with an evolution strategy (`tools/fit_all.py`). Poses are in `data/fit2.json`.
3. The fitted rig describes poses well while walking/standing, but only ~7 of 143 frames closely match the hand-drawn
   silhouette (limb thickness varies, weapon, scribbles, dismembered bodies). Everything the rig cannot explain is
   **vector-traced** (`tools/trace.py`, `data/trace.js`) and replayed as filled polygons — so the exact video is a
   rotoscoped vector reconstruction (0.96 black-pixel IoU against the reference; the rest is anti-aliasing fringe).
4. `stickman-fight-rig-only.mp4` shows the fitted skeleton alone: right in the stance/walk shots, rough in the clinches.

Tools: `tools/score.py` (pixel overlap), `tools/compare.js` (render frames), `tools/comps.py` (segmentation).

## Rebuild in progress (code-made version of this fight)
- `tools/rig2d.py` now uses the measured reference proportions (head r 14, torso 34, legs 2x25, round hands/feet).
- `data/fit3.json` = refit of frames 44-70 (mean silhouette IoU 0.77; single figure ~0.9, fighter entering/clash 0.45-0.8).
- `rig-vs-reference-frames44-70.mp4` = reference (left) vs rig only (right).
- The exact replica now uses pure vector trace (no rig frames) because the rig geometry changed; the old rig-only video was removed.

## Code-made version (`coded.html`, work in progress)
- `data/fit4.json` = rig poses for frames 44-142 (multi-start fit; 21 frames IoU>=0.8, 41 >=0.7; 0.80 on stance/clash frames 44-70, 0.59 for 91-110, weapon/dismember frames 111+ not rig-able).
- `coded.html` draws, by code only: white canvas, ground line, fitted rig poses, red impact glow (`?code` = code only).
- Not coded yet: ink-drop intro (0-43), dust puffs, grey slash arcs, weapon, "!" mark, detached heads / bodies on the floor.
- `coded-vs-reference-frames44-84.mp4` = reference (left) vs code-made (right).

## Code-made status (coded.html)
Coded layers: ground line, fitted rig, red glow, heads (circles), floor bodies (capsules), weapon (lines), grey slash keyshapes.
Still traced: the ink-drop intro (frames 0-43), dust puffs, merged-body frames 85-110, weapon/dismember frames 111-142.
Black-pixel IoU vs the reference: code + traced fallback 0.856, code only 0.712 (frames 92 and 96 have nothing coded yet).
