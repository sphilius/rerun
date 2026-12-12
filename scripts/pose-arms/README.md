# pose-arms

Solves the arm rotations in `CLIP_HOLDS` (src/app/stage/models.ts): a palm is landed on a point of the suit's own
skinned surface while the forearm and hand are kept outside the body.

1. `node scripts/pose-arms/dumpclips.mjs public/assets/models/clips-stance.glb stance.json` (from the repo root) writes the stance clips as JSON.
2. `POSE_CLIPS=stance.json POSE_RIGS=<folder of hero-*-rigged.glb> python3 scripts/pose-arms/green.py 1.12 0.85 0.8 0.3 green.hold 0.3`
   (crossed arms) or `python3 scripts/pose-arms/blue.py --hy 0.6 --tilt 12 --turn -4 --wn 0.6 --ex -0.2 --ey 1.2 --ez 0.2`
   (palm over the visor, other hand under the elbow). Needs numpy, scipy and pygltflib.
3. Look at the result from every side before saving it: `?film=turn&model=hero-green&front=<deg>&hold=<the .hold file's text>`.
4. Paste the quaternions into `CLIP_HOLDS`.
