# RERUN: state

_Updated with every item._

## Batch R0: setup (branch `r0-setup`, started 2026-11-28)

| Item | What | Status |
| --- | --- | --- |
| R0.1 | Vite + Three.js + TypeScript scaffold, placeholder title card, verify (typecheck, tests, build, size budget) | Done |
| R0.2 | Deterministic simulation core: seeded RNG (sfc32), pure `Rules` contract, replay runner that rejects tampered or padded replays, state hash, a guard test banning clocks in src/sim, stub ruleset until R1 | Done |
| R0.3 | Versioned local save (guarded storage, best run per episode) and share codes: a replay packed into Crockford base32 with a CRC-16 typo check, grouped in fours, about 1.6 characters per turn. Foundation for the Director's Room | Done |
| R0.4 | Asset manifest (assets/manifest.json), `check:assets` in verify (every shipped file logged, made after kickoff, sponsor assets on the owner's own account), `npm run models-used` prints the submission's "models used" list | Done |

**R0 result (2026-11-29):** verify green, 28 tests. The built page draws its first frame in about 1.2 s in headless Chromium at 1024x640 and makes no network requests. Build is 0.44 MB. Not pushed.

## Batch R1: battle (branch `r1-battle`, cut from `main` at 52bba74, started 2026-11-29)

Plan: `second-game/r1-plan.md` in the project files. Every number is a placeholder in `src/sim/battle/tuning.ts` until the bots tune it.

| Item | What | Status |
| --- | --- | --- |
| R1.1 | Battle core (`src/sim/battle`): fight definitions with a per-fight roster, colour-order turns, the shared morph meter, strike, morph, play to the cameras, distract and heal, the monster's attack, suit break, win, wipe and feed-cut losses, `legalInputs` shared by bots, screen and replays | Done |
| R1.2 | Ratings and score (`ratings.ts`): every action rated, poses over strikes, half again for acting at a quarter HP, a comeback bonus, a win bonus; only a win scores. The Laugh Track heals 10 % when a round earns under 4 ratings per hero | Done |
| R1.3 | Colour mixing (`mixes.ts`): any two morphed heroes who have not acted spend both turns on their pair's mix; ten mixes (Violet Lance, Sunburst, Amber Quake, Ruby Rush, Seafoam Shield, Teal Tide, Lilac Lock, Lime Spark, Coral Confetti, Mint Encore). Mixes pay 10, +6 the first time, half for a straight rerun, +20 flair as the final blow. The Prism Finale opens with all five morphed, nobody acted, 50 meter and the monster at 40 % or less: 60 damage, the whole round, +50 flair | Done |
| R1.4 | Battle input codec (`src/save/battleCodec.ts`): one byte per input, action in the high bits and a colour in the low three; the 15 valid bytes round-trip and every other byte is refused. Tests that real fights round-trip through a share code and replay to the same hash and score, that a full fight to the round cap fits a QR code, and that swapped-in illegal inputs are refused | Done |
| R1.5 | Bots (`src/bots`): random legal, greedy (safe and efficient: heals at 10 HP, morphs first, most damage per turn) and style (new mixes, poses, no reruns, heals only at 6 HP, saves a mix for the final blow, weighs damage more as the cap nears). `npm run bots [-- --seeds N --fight id]` prints win rate, rounds, estimated minutes (4 s per input plus 4 s per monster turn) and score spread. Building them changed the battle: the monster attacks a set number of times per round (duo 1, trio 1, full 2); a rerun is the same mix this round or the last, paying half; starting meter 40 so the first hero can morph at once; pose 8; Laugh Track hits 6 to 11 and heals 5 % when a round earns under 3 ratings per hero; fights at 150, 200 and 280 HP with caps of 20, 16 and 14 rounds | Done |
| R1.6 | Bot budgets in verify (`tests/balance.test.ts`, 300 seeds per bot per fight): style wins at least 85 %, greedy at least 80 %, random at most 10 %; style's median score at least 1.5 times greedy's; a style win takes 2 to 4 estimated minutes, and the Pilot pair fight 2.5 to 3.5; style scores spread; a won bot fight round-trips a share code. Held on three other seed windows | Done |
| R1.7 | Debug battle screen (`src/app/debugBattle.ts`) behind `?debug=battle` (`&fight=duo\|trio\|full&seed=N`, or `&code=...`): plain buttons for every legal input, keys 1 to 9, undo, bot moves, the share code at the end and a box to load one, a readable log. Loaded as its own chunk only behind the switch; the title card still draws in about 0.5 s with no network. Trying it changed two things: the Prism Finale now opens only when its 60 damage ends the fight (it could be spammed), and the full fight is 240 HP | Done |
| R1.8 | Retire the R0 stub and port its tests (owner sign-off) | Waiting for sign-off |
| R1.9 | Mid-fight arrival: a fight can bring a hero in at the start of a set round (`arrivals`), in colour order, at full HP and unmorphed. New `pilot` fight: Red alone, Blue runs in at round 4, Laugh Track at 130 HP. The Laugh Track's dull-round line now counts the heroes present | Done |
| R1.10 | Player-picked turn order (owner's answer to question 1): every input names the hero who acts; any standing hero who has not acted may go next; the round ends when all have acted. `legalInputs` lists every ready hero's actions, `actionsFor` one hero's; a mix may be called by either of the pair; the finale by the lead hero. Codec: byte = hero x 16 + action, 75 valid bytes. Bots now pick hero and action by value. Debug screen: click a card or press R, B, Y, G, P to pick who acts. Full fight retuned to 220 HP and three attacks a round, so style scores still spread | Done |
| R1.11 | Round cap 10 in every fight and minutes at 4 s per input (owner's answers 5 and 8), retune | Next |

**Bot numbers at R1.9** (seeds 1 to 300; minutes are estimates of the bot's wins, 4 s per input plus 4 s per monster turn):

| Fight | random wins | greedy wins, minutes, median score | style wins, minutes, median score |
| --- | --- | --- | --- |
| pilot (Red, Blue from round 4; 130 HP) | 1 % | 100 %, 2.2, 111 | 99 %, 2.8, 235 |
| duo (Red, Blue; 150 HP) | 0 % | 100 %, 2.4, 138 | 95 %, 3.1, 274 |
| trio (+ Yellow; 200 HP) | 0 % | 100 %, 3.2, 132 | 100 %, 2.5, 232 |
| full (all five; 240 HP) | 0 % | 99 %, 3.5, 195 | 100 %, 3.5, 406 |

## Open with the owner
- Names (show, transformation word, cast, Halcyon, Vance): placeholders until approved.
- Art direction in one line.
- X account for the Meshy post.
