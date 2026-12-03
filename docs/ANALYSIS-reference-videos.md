# Full analysis of the two reference videos (`reference/`)

Method: every frame extracted (StickNodes 494 frames @24 fps, FlipaClip 143 frames @13 fps), contact sheets at 6.5-8 fps reviewed by eye,
plus colour tracking of the blue/red figures (position, area, frame-to-frame change) to get timing numbers.

## A. StickNodes "Strength vs Speed" (20.6 s, 640x360, white, blue vs red)
**Structure (seconds)**
| t | what happens |
|---|---|
| 0-1 | empty stage, floor line only |
| 1-4 | Red walks in (left), Blue (right) is sitting/stretching, then stands; slow, readable character set-up (Red heavy/hunched, Blue light) |
| 4.0-5.3 | Red breaks into a run; Blue waits (anticipation) |
| 5.3-6.0 | Red slide/dive tackle into Blue (low, extended pose, held 2-3 frames before contact) |
| 6.0-7.3 | **Clinch/grapple**: Red bent over, Blue pinned low; bodies overlap, limbs interlock, weight shifts |
| 7.3-8.5 | Blue is **thrown**: flips head-over-heels high above the screen centre (y moves ~150 px), Red watches (looks up, hands loose) |
| 8.5-11 | Blue lands in a kneel/crouch and recovers; Red resets. Exchange of kicks: high kick, crouch, sweeping arcs |
| 11-15 | Fast exchange (3-4 pose changes per second): shoulder-charge, knee, kick, Blue falls flat, Red stands over, Blue kip-ups, Blue ducks under swing, clinch again |
| 15-17 | **Blue's speed phase**: Blue vanishes off-screen as a full-width blue streak band; Red alone, turning, searching; Blue reappears as a horizontal slide/dash |
| 17.0-17.7 | Blue stretched out in a flying/dash pose (held ~0.6 s) just before contact |
| 17.4-18.5 | **Finale impact**: red radial burst + glow, bodies overlap and are frozen (hit-stop ~1 s); then a giant blue blade/ring wipe and fading after-image rings |
| 18.5-20.5 | Blue gone; Red stands alone, idle, held still |

**Animation principles seen**
1. Almost no neutral stance. Every beat is a *different* full-body pose; the fight is a chain of grapples, throws, sweeps, kicks and dives, not two people trading punches at distance.
2. Big spine deformation: torsos bend, hunch, lean 45-90 degrees, characters get as low as the floor. Legs are wide and bent.
3. Strength vs speed is shown in the *shape language*: Red is upright-heavy with slow big arcs; Blue is low, light, with fast darting poses.
4. Contact is close: limbs overlap, clinches hold for many frames, then break with an explosive pose change.
5. Anticipation and holds: a pose is held 3-8 frames before the fast move (dash pose, wind-up) so the fast frames read.
6. Motion arcs: curved crescent smears follow swinging limbs (blue and red tinted), faint after-images behind fast limbs.
7. Speed lines are **long horizontal bands across the whole screen** at the mover's height; the mover can leave the frame.
8. Impact: red radial burst + spokes only at the biggest hit; small hits get no effect, so the big one lands.
9. Static camera, constant floor, no HUD; the reading comes from posing and timing.
10. Quiet ending: held beat, one figure left standing.

## B. FlipaClip "Stickman fight" (11 s, 640x360, black on white)
| t | what happens |
|---|---|
| 0-2.3 | A tiny, far-away figure grows (scale-in) as it walks to centre: slow intro, story set-up |
| 2.3-4.4 | Second fighter enters from the right, hunched run; both settle into stances |
| 4.4-6.5 | Martial-arts exchange: punch with red glow, high kick, spinning kick; fighter leaps, ground slide |
| 6.5-7.2 | Ground-hugging slide with long thin motion curve + dust puff, "!" alert mark above the surprised fighter |
| 7.2-8.5 | New weapon fight: whip (animated squiggle lines), spear, long blade; sweeping grey arcs |
| 8.5-11 | Weapon strikes with red glow, defeated bodies stay on the ground (non-graphic version: knocked out), winner stands/slides, dust puffs on landing |

**Principles seen**
- Escalation: bare hands -> kick -> weapons. Each beat introduces something new.
- Low frame rate (13 fps) on purpose: crisp key poses, strong holds, wobbly squiggle shadow lines.
- Small cartoon props: dust puffs at feet, "!" mark, red glow at hits, hand-drawn thin smear curves.
- Leftover bodies on the ground tell the story (continuity).

## C. Where my fight v3 fell short (honest list)
1. Spaced-out boxing: fighters stand in guard and trade single punches. The references are continuous grapple/throw/slide choreography.
2. Rig only leans a straight torso; references bend the spine, crouch to the floor, lunge wide, flip, slide, kneel, crawl.
3. Only one "throw" (the uppercut launch); no tackles, clinches, sweeps, kip-ups, dive, slide.
4. No curved limb smears / after-images; only straight speed lines near the fist.
5. No long hit-stop finale, no ring wipe; dust/alert props missing.
6. Pace: long stretches of idle bounce. References change pose every 4-8 frames.

## D. Plan for v4 (`fight2/`)
- Pose-to-pose engine (`lib/stickman-pose.js`): each key = full body (hip x/height, lean, **spine bend**, head, both hands, both feet, rotation), eased between keys with snap / smooth / hold.
- Rig gets `bend` (curved spine) so hunches, bows and clinches read.
- ~14 beats following the reference structure: walk-in, dash + flying knee, shoulder charge, sidestep flip, sweep, grab + throw, kip-up, speed dash off-screen, clinch + knees, slide, finale freeze with red burst, quiet ending.
- Effects: crescent arc smears from tracked limb paths, after-images, full-width speed bands, dust puffs, "!" mark, finale rings.
- Verification: pose test (joint pops, reach), contact test (every hit lands), and contact-sheet review at 8 fps like this analysis.

## v5 self-analysis vs references (motion-energy, 10 Hz frame differencing)

| clip | fps | mean | still frames (<0.3) | burst max |
|---|---|---|---|---|
| flipaclip ref | 13 | 3.8 | 32% | 12.7 |
| sticknodes ref | 24 | 5.1 | 24% | 26.1 |
| our v5 | 60 (blurred) | 6.7 | 0% | 47.7 |

Finding: references alternate **holds (24-32% near-still) with sharp bursts**; v5 never stops moving
(constant idle sway, continuous blends), so it reads as smooth but "floaty". Fix list for v6:
add 0.15-0.3 s anticipation holds before each strike, freeze/hold on impact (longer hit-stop),
remove idle sway between beats, make bursts faster (fewer in-between frames), and let key
poses read clearly (the references are strong silhouettes, not smooth interpolation).
