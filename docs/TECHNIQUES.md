# Stickman animation techniques (code-drawn video)

Everything here is plain HTML canvas + JavaScript, rendered to MP4 with Playwright + FFmpeg.
No AI video model is used. Reusable code: `lib/stickman-rig.js`. Full worked example: `ad/index.html`.

## 1. Pure-function animation: `renderAt(t)`
Every frame is a pure function of time `t` (seconds). No state is carried between frames, so you can
scrub, loop, and render any frame in any order. Expose `window.renderAt = s => frame(s)`.
All randomness uses a deterministic hash (`rnd(i)`) so confetti/crowds are identical every render.

## 2. Keyframes with smoothstep easing
```js
const smooth = x => x*x*(3-2*x);
function track(keys, t){ /* keys: [[time,value],...] -> eased value */ }
```
Animate any number (x position, lean, alpha, wave amount) with a list of `[time, value]` pairs.
Use `easeOutBack` for pop-ins (buttons, captions) and `easeOutBounce` for things that drop and land.

## 3. Two-bone IK for arms and legs (`ik()`)
Give the hand/foot a target point; IK finds the elbow/knee. Rig proportions (neutral model):
head r=60, trunk 130, arms 86+84, legs 80+80, stroke 18 (head outline 11). Scale the WHOLE actor
uniformly (`s`), never single bones.
Arm modes in `stick()`: `hang`, `up` (cheer V), `abs` (world target, e.g. press a button),
`rel` (relative to shoulder), `mix` (blend two modes by `k` = smooth transitions).

### Bugs we hit (learn from these)
| Symptom | Cause | Fix |
|---|---|---|
| Legs look twisted/crossed | IK `side` flag differed per leg, so one knee bent back, one forward | pass the same side for both legs (`-1` = knees forward) |
| Both arms swing the same way when walking | swing term had the same sign on both arms | arm x = `side*22*s + swing`, with opposite `swing` per arm |
| Feet float / slide while walking | stride target farther than the leg can reach (IK clamps) | stride <= ~0.30 x leg length and hip lowered ~5% while walking |
| Hand stops short of the button | target beyond reach | place the actor so `distance(shoulder, target) < arm length`, or move the prop |
| Cap line cuts through eyes | hat dome bottom edge drawn at eye level | draw the dome ABOVE the eye line (centre y -34s) |
| Crowd faces cut off | targets near screen edge | clamp crowd x to a safe area |
| Likes/hearts cover faces | particles drawn after characters | draw particles BEFORE characters, keep them to the sides |

## 4. Expressions and props as swappable "sprites"
`face(c, kind)` draws neutral / sad (brows + tear) / shock / grin / think. Switch by time:
`const kind = t<3.3 ? 'sad' : t<4.3 ? 'neutral' : 'shock'`. `hat()` adds cap / party / antenna.

## 5. Stroke reveal (the "being drawn" effect)
`revealed(points, progress)` returns the first `progress` fraction of a polyline by length.
Used for underlines, arrows, curves. Animate `progress` 0 -> 1 with a keyframe.

## 6. Squash-free polish that sells it
- Camera shake on impact: `amp * exp(-(t-t0)*7) * sin(t*60)`.
- Stage zoom-out for a final call-to-action: scale the world about a ground anchor.
- Sunburst background (rotating wedges), colour shift dull -> warm when the mood turns.
- Counter that rolls up with smoothstep; pulse the number on each change.
- Deterministic confetti (fall speed + sway) and radial confetti burst for milestones.

## 7. Captions that feel narrated
Word-by-word reveal over the first half of each caption's window, pop-in with `easeOutBack`,
highlight keywords in yellow, auto-shrink text to fit the width.

## 8. Sound by code (`tools/make_audio.py`, numpy)
Square/triangle/sine oscillators with envelopes, frequency sweeps (kick, thud, wah), filtered noise
(whoosh, confetti), a 120 bpm bass + drum + arpeggio bed that changes mood with the story.
Event times are hard-coded to match the animation, so keep them in one table when you edit.

## 9. Render pipeline (`tools/render-video.js`)
`node tools/render-video.js page.html out.mp4 20 30 audio.wav`
Grabs `canvas.toDataURL()` per frame (exact pixels, no layout scaling), then FFmpeg
(`libx264 yuv420p crf17 +faststart` + AAC). Use `yuv420p` or phones/Facebook may not play it.
Vertical/square: change the canvas size (or add a `?reel` query like `index.html` does) and re-render.

## 9b. Automated rig test (`tools/test-rig.js`)  <- run this after every animation change
`node tools/test-rig.js ad/index.html` runs every frame headlessly (the rig logs each IK call when
`window.__ik` is an array) and reports:
- **Unreachable targets**: limb stretched straight, hand/foot misses its target (fail if > 12 px).
- **Joint pops**: an elbow/knee jumping > 70 px in one frame (instant pose switches).
- **Foot skating**: a grounded foot sliding sideways.
Exit code 1 on failure, so it can gate a render. Findings that came from this test (not visible by eye):
| Finding | Fix |
|---|---|
| Waving/cheering arms 6-9 px past reach (arms went dead straight) | clamp `up`/`rel` targets to 96% of reach; hang uses a pendulum arc |
| 40 elbow pops of 100-177 px when characters switched hang -> cheer | never switch modes; always `mix` with a 0.4 s smoothstep |
| Feet skated because gait ran on a clock | **distance-locked gait**: phase = distance travelled / (4A); stance foot moves back at constant speed |
| Pop when a walk starts/stops | fade `walk` weight in/out (0.2-0.45 s) instead of a 0/1 flag |
| Test itself over-reported skating for mirrored actors | measure foot position in world space (mirror about actor x) |
Remaining known: hand up to 3 px short of the button for ~8 frames; small stop-shuffles <= 7 px/frame.

## 9c. Fight scenes (`fight/index.html`, 1280x720, 20 s, 2 fighters)
Techniques used (all code, all tested):
- **Move envelope**: every attack = windup (-0.18) -> fast strike (cubic ease-out) -> hold -> recover, driven by `env(u, contactFraction)`.
  Hand/foot targets are IK goals: `rel(x,y)` from the shoulder for punches, `F{x,y,w}` from the hip for kicks.
- **Hit-stop**: at each contact the fighters' animation clock freezes for 0.04-0.28 s while camera shake keeps running
  (`animTime(t)` / `realTime(a)` convert between the two clocks; sound uses real time).
- **Reactions**: defender lean-back, head snap, flinch slide, "ouch" face, arms flail, all ramped over ~0.1 s (never one frame).
- **Launch / KO**: whole-body `rot` about the hip + `limp` (ragdoll blend) + `crouch` that follows the fall so the body lands on the floor instead of slamming.
- **Fake 3D spin**: `sx = cos(2*PI*u)` scales the figure horizontally so a spin kick reads as a turn.
- **Juice**: starburst + comic word (POW!/BAM!!/BOOM!!), speed lines behind strikes, shockwave ring, white flash, dust on landing,
  health bars with a yellow "damage trail", KO stars, confetti, announcer text on the empty floor area.
- **Sound** (`fight/make_audio.py`): reads `fight/events.json` exported by `tools/export-events.js`, so SFX are placed from the animation itself.
- **`tools/test-fight.js`**: renders each contact frame and measures attacker hand/foot -> defender torso distance.
  Every scripted hit must land (<= 70 px), every scripted miss must whiff (> 70 px). Fails the run otherwise.
  It caught an uppercut passing over the opponent's head and a "dodged" haymaker that actually hit.
- Positions are authored as base footwork keys (`BX`) plus temporary lunge/flinch offsets; gait weight comes from base velocity.
Rig additions in `lib/stickman-rig.js` (this file is now the master; `ad/index.html` keeps an older inline copy):
`fight` (elbows down), `F` (foot targets), `limp`, `rot`, `sx`, `gx`, `spread`, faces `ko` / `ouch`, and `stick()` returns world points.

## 10. Known weaknesses of the current ad (v4) / ideas for v4
- All stickmen share one body and gait; vary height, stroke width, walk speed, dance moves.
- No squash-and-stretch, no anticipation before jumps, no follow-through on arms.
- Crowd dancing is a simple jump + wave; add 3-4 distinct dance loops.
- Elbows/knees are not constrained to a joint range, so rare odd poses are possible.
- Placeholder page name ("Stick's Page"); needs real branding, logo and tagline.
- Sound is basic chiptune; a recorded voice-over would add most quality.
- Only 1:1 rendered so far; add 9:16 (Reels) and 16:9.
- Not every frame was reviewed by eye; watch the full video and note timestamps of any odd pose.

## Where things are
| Path | What |
|---|---|
| `lib/stickman-rig.js` | reusable rig, IK, faces, hats, icons, reveal |
| `examples/minimal.html` | smallest use of the library |
| `ad/index.html` | 20 s Facebook ad, full scene code |
| `fight/` | 20 s fight scene: `index.html`, `make_audio.py`, `events.json`, `stick-fight-16x9.mp4` |
| `ad/*.mp4` | rendered videos (v1-v4; v4 is the tested one) |
| `tools/render-video.js`, `tools/make_audio.py` | video + audio generation |
| `tools/test-rig.js` | automated per-frame rig test (reach, pops, skating) |
| `tools/test-fight.js`, `tools/export-events.js` | hit/miss landing test, sound-event export |
| `index.html`, `videos/` | first sample (16:9 and `?reel` vertical) |

## 11. Fight scene v2: fixes for the four known weaknesses
1. **Stiff footwork** → `stick()` got `spread` as `{front, rear}` (asymmetric stance), `bounce`/`bph` (feet lift alternately while idle), `sway` (hip weight shift; feet stay planted) and `plant` (rear foot lags on a lunge).
2. **Simple sound** → `fight/make_audio.py` is now stereo: events carry a `p` pan and `who`; layered hits (thump + skin crack + slap), formant-filtered "voice" grunts (saw through vowel band-passes), inharmonic bell, crowd bed with swells, pad/arp/hats music with a second section, FFT-convolution reverb, soft compression. Still numpy-only (no scipy).
3. **Plain fighters / big heads** → `hs` head scale (0.8), costume options `gloves, shoes, headband (with trailing tails), hair, belt`; arena dressing (torii gates, lanterns, crowd, petals) and a wider camera.
4. **Awkward knocked-down limbs** → a `lie` weight drives a real lying pose (arms along body / flung overhead, one knee raised) and fades the `limp` ragdoll out. A found bug: blending guard→sprawl arm targets passed through the shoulder and flipped the elbow (196–215 px pops) → sprawl targets are now chosen so blends never cross it, and `mix` keeps a minimum shoulder distance.
Verified: `test-rig` 0 joint pops, `test-fight` 12/12 as expected (haymaker miss moved from 65 px to 91 px by retiming Blue's flip position).

## 12. Fight scene v3: ideas taken from the two reference videos (reference/)
- **Different body language** (StickNodes "Strength vs Speed"): per-fighter style `st` = scale, limb thickness `lw`, crouch depth, bounce amplitude/rate, hunch, stance width. Blue is light and quick, Red is wide, low and heavy.
- **Speed streaks**: long horizontal lines in the mover's colour, length/alpha from measured horizontal speed (position now vs 0.05 s earlier).
- **Impact flash** (FlipaClip): red radial glow, radiating lines, and a red screen tint on heavy hits.
- **Weapon**: a bo staff drawn at 9.6 s and held along the forearm direction (shoulder→hand); draw spark + whoosh/clack sound events.
- **Story intro**: both fighters start tiny and far apart, camera zooms in as they walk in; title "SPEED vs STRENGTH".
Tests: 0 joint pops, 12/12 contacts as expected (haymaker miss retimed to 91 px).

## 13. Fight scene v4 (`fight2/`): pose-to-pose choreography after the full reference analysis
See `docs/ANALYSIS-reference-videos.md`. What changed compared with v3:
- **`lib/stickman-pose.js`**: sparse key poses per fighter (`hx, h, air, lean, bend, R, L, FF, FB, fd, rot, bob, face`), eased with smooth / snap / accelerate / hold. Hands interpolate **polar around the shoulder** (shortest arc), which removed almost all elbow flips when a hand crosses the body. Feet are given as `[x, lift]` and travel with the body while airborne.
- **`bend`** in the rig: curved spine (hunch, bow, clinch) and a `lw` limb-thickness option.
- Choreography of ~22 beats: dash + flying knee into a block, shoulder charge, hop-over, ground sweep, bear-hug and throw, kip-up, haymaker ducked, off-screen sprint with speed band, "!" mark, 3-hit combo, head-lock + 2 knees + throw, staff pick-up, parry, staff sweep, coil, dash thrust, **1 s hit-stop finale** with red burst, ring wipe, zoom; held victory beat.
- Effects: tracked motion arcs behind fast limbs, after-images, full-width speed bands, dust puffs, impact glow (positions come from the rig itself).
- Tests: `tools/test-fight.js` now supports `tgt:'legs'` (sweeps) and passes 11/11 contacts + the haymaker miss; `tools/test-rig.js` now measures joints relative to their root (a fighter crossing the screen is not a "pop"). Remaining flagged swings (4) are genuine fast haymaker/sprint arm motions up to ~165 px/frame. `tools/sheet.js` renders an animation-time contact sheet for reviewing poses.

## 14. Fight v5: making the motion feel real (found by measuring, not guessing)
Measured with the new world-space foot test in `tools/test-rig.js`: in v4 **13-38 % of the frames in which a foot touched the floor, that foot was sliding** (up to 218 px in one frame). That "ice-skating" is what makes rig animation look fake next to hand/mocap-style references.
- **Foot planting** (`buildFootTable` in `lib/stickman-pose.js`): a foot that is on the floor keeps its world position; when the body moves away (reach limit or the pose asks for a different stance) it STEPS with a short lift arc. Airborne, rotated (lying), gait and intentional slides (`sl:1`) are exempt. Result: sliding frames dropped to 5-11 % (the rest are the blend from walk to stance, intentional slides and the off-screen sprint).
- **Facing bug fixed**: the gait phase ran backwards for a fighter walking toward the left; `flip` now carries the facing direction and `sx` only squashes during a turn (turns are ~0.06 s).
- **Overlapping action**: the torso leans into its own acceleration, the arms trail behind it, the head lags the lean (`poseOpts` with `prev`).
- **Shoulder protraction** `shx` on punches, **overshoot easing** `'b'` on strikes, wind-up keys before jab / cross / kick.
- **Camera**: handheld sway and a small zoom punch on every hit.
- **Motion blur**: `renderBlur` averages sub-frames; render with `BLUR=3 SHUTTER=.7 node tools/render-video.js ... 60` for 60 fps blurred video.
