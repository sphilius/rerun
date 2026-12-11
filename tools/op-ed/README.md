# Episode intro (OP) and outro (ED) films

R61. Both films are cut from the film build's shots (`src/app/film.ts`, `?film=<shot>`) drawn in a toy look
(`&look=cel|paint|celpaint`, `src/app/view/filmLook.ts`). Nothing here ships in the game build.

- Intro: the theme song (music/theme-song.mp3, 60 s) whole, cut on its words (word times from the R37 trailer
  research). The first 20 s follow the trailer's R37 cut; the rest is new.
- Outro: anime-title-take2 (owner's pick for the end of an episode, 70 s), every shot played at half speed,
  one shot per four bars, with the show's credits.

```
npm run build && npx http-server dist -p 4190 -s -c-1 &
bash tools/op-ed/take.sh op /tmp/op-ed/op      # 30 fps takes (STEP=32)
bash tools/op-ed/take.sh ed /tmp/op-ed/ed      # 60 frames a second of film, played at 30 (STEP=16): half speed
python3 tools/op-ed/cut.py op /tmp/op-ed/op out-op.mp4 [height]
python3 tools/op-ed/cut.py ed /tmp/op-ed/ed out-ed.mp4 [height]
```
`LOOK=cel take.sh ...` films another look; `W=1920 H=1080` the size (default 1280x720).
