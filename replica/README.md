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
