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
| R1.8 | Retired the R0 stand-in ruleset (`src/sim/rules/stub.ts`). Every replay check (repeatable, golden, seed divergence, padded replays, wrong rules or version, unknown input) and every share-code check now runs on the real battle and its codec, with a new golden from the duo fight. Signed off by the owner 29 Nov | Done |
| R1.9 | Mid-fight arrival: a fight can bring a hero in at the start of a set round (`arrivals`), in colour order, at full HP and unmorphed. New `pilot` fight: Red alone, Blue runs in at round 4, Laugh Track at 130 HP. The Laugh Track's dull-round line now counts the heroes present | Done |
| R1.10 | Player-picked turn order (owner's answer to question 1): every input names the hero who acts; any standing hero who has not acted may go next; the round ends when all have acted. `legalInputs` lists every ready hero's actions, `actionsFor` one hero's; a mix may be called by either of the pair; the finale by the lead hero. Codec: byte = hero x 16 + action, 75 valid bytes. Bots now pick hero and action by value. Debug screen: click a card or press R, B, Y, G, P to pick who acts. Full fight retuned to 220 HP and three attacks a round, so style scores still spread | Done |
| R1.11 | Round cap 10 in every fight (owner's answer 5) and fights retuned for it: pilot 60 HP, duo 75, trio 100 with two attacks a round, full 185 with three. Minutes are 4 s per input (answer 8) plus a proposed 4 s per monster turn, waiting on the owner. With 10 rounds the small fights run 1 to 2 minutes, so the per-fight 2-to-4-minute budget became "a style win lasts at least 6 rounds" and the 3-minute done-when moved from duo to the full fight (both signed off by the owner 29 Nov, then replaced in R1.12) | Done |
| R1.12 | The owner's length rule (29 Nov), an estimate until R3: a hero input takes 4 s to choose plus 3 s to play out, a monster attack 1.5 s plus 3 s; the Pilot's two heroes run about 2 minutes and each further hero adds 90 s. New budget: a style win's median lasts within 25 % of its fight's target; the done-when is the Pilot in about 2 minutes. The "at least 6 rounds" check stays. The full fight runs about 5.2 minutes against a 6.5 target: more HP would push the safe bot under its 80 % win budget at the 10-round cap | Done |

**Bot numbers at R1.12** (seeds 1 to 300; minutes are estimates of the bot's wins: 4 + 3 s per hero input, 1.5 + 3 s per monster attack):

| Fight (target) | random wins | greedy wins, minutes, median score | style wins, minutes, median score |
| --- | --- | --- | --- |
| pilot (Red, Blue from round 4; 60 HP; 2 min) | 2 % | 100 %, 1.5, 65 | 100 %, 2.0, 107 |
| duo (Red, Blue; 75 HP; 2 min) | 1 % | 100 %, 1.6, 77 | 99 %, 2.2, 135 |
| trio (+ Yellow; 100 HP, 2 attacks; 3.5 min) | 0 % | 98 %, 3.0, 85 | 93 %, 3.3, 172 |
| full (all five; 185 HP, 3 attacks; 6.5 min) | 0 % | 90 %, 6.5, 135 | 98 %, 5.2, 351 |

**R1 result (2026-11-29):** merged into `main` and pushed on the owner's go-ahead at dca5bed; verify green, 122 tests.

## Batch R2: the Pilot, start to end (branch `r2-pilot`, cut from `main` at dca5bed, started 2026-11-29)

Plan: `second-game/r2-plan.md` in the project files, approved by the owner as suggested on 29 Nov (wave tuned to 2 to 3 rounds). Built on the owner's ten classic episode beats.

| Item | What | Status |
| --- | --- | --- |
| R2.1 | Episode runner (`src/sim/episode`): an episode is its playable phases in order, each from its own seed drawn from the episode seed, so one seed and one input list replay the whole episode (rules id `ep-<id>`). Losing a phase offers only a retry of that phase with a fresh seed (the try-fail beat), two per phase for now, then the episode is lost and scores 0. Episode codec: battle bytes plus 240 for a retry, so one share code holds the whole episode | Done |
| R2.2 | Story as data (`src/story`): the cast, show names and every line of the Pilot in one file (`src/story/pilot.ts`), placed on the owner's ten beats, with a running order of scenes and playable phases, Priya's run-in lines and a retake line. Tests: every phase played once in order, every scene used once, beats in order, no empty lines, and no line names the show it riffs on or a real streaming service. All text is a placeholder draft | Done |
| R2.3 | Foot-soldier wave (beat 3): the Extras, one group with one HP bar (14 HP), hitting softly (2 to 4), no gimmick, Dex alone, a 4-round cap so posing through it cannot farm ratings. Kept in `WAVES` with its own budget: greedy and style bots win at least 95 % in a median of 2 to 3 rounds (both win in 3: morph, then two suited strikes; random wins 6 %). The Pilot episode is now the wave, then the Laugh Track fight; the episode golden was updated on purpose | Done |
| R2.4 | Giant fight (`src/sim/giant`, beats 5 to 8): the foam Prism Titan (40 HP, punch 8 to 11) against grown Laugh Track (40 HP, hits 7 to 11), one input a round, 6-round cap. The monster shows where it will strike (the Titan, or St. Lumen's Hospital half the time) before you choose: punch, guard (step in front, take half, shove back for half a punch), charge (next punch doubles) or the one-use foam-sword finisher (25 damage, opens at 40 % Titan HP). Ratings pay for saves, charged punches and a finisher final blow; the building falling on camera costs 15. Bots (`src/bots/giantBots.ts`) and budgets: style wins 94 % and keeps the hospital standing 100 %, greedy wins 100 % but loses the hospital 37 %, random wins 65 %; style scores 3 times greedy; a style win takes about 53 s. The Pilot episode is now wave, fight, giant; codec bytes 128 to 131 for the Titan | Done |
| R2.5 | Report card (owner's idea C, the cheap step toward hero rankings): the episode keeps mission numbers apart from ratings: ratings, rounds, inputs, retries, heroes downed, suit breaks, damage taken, colour mixes found, finales, city damage, buildings saved and lost, across every attempt. A rank can later weigh popularity against performance without changing the battle. Whole-episode bots (`src/bots/episodeBots.ts`) pair a battle bot with a giant bot and retry when they may. The episode golden was updated on purpose (the state gained the card) | Done |
| R2.6 | Safe play now scores half of stylish play in the Pilot (owner's answer 4: safe earns clearly less): a rerun as the final blow earns no flair (the audience has seen it), and the battle's win bonus is 5, not 10, so a plain win earns little on its own. The style bot waits a round for a fresh finishing mix when it has time. Pilot medians: style 82, greedy 40 (2.05 times; duo 2.1, trio 2.1, full 2.7). New budget: style at least 2 times greedy in the Pilot; the 1.5 times budget stays for every fight. BATTLE_VERSION 2. The R1 golden replay is unchanged; the episode golden was updated on purpose | Done |
| R2.7 | The battle screen (`src/app/phaseScreen.ts`, `src/app/stage/stage.ts`, `src/app/view/model.ts`): a Three.js stage in a placeholder look (capsule heroes in street clothes or suits, the Extras, Laugh Track, a box city, the foam Titan with seams, the hospital, an aim marker over the monster's target) with a HUD over it: show and episode, ratings, the monster's HP, round, the Laugh Track line (ratings this round against what keeps it from healing), the morph meter, hero cards, a move menu and a four-line log. Controls as the debug screen: R, B, Y, G, P or a click picks the hero, 1 to 6 a move; Patch up and Mix then ask for a hero, so a menu never passes six entries; F the finale; 1 to 4 in the giant fight; hold Space to speed up. Animations for every event, floating damage numbers, Priya's run-in lines. A won phase now waits for a "next" input (byte 241) so the screen can show how it ended. The view model is pure and tested. Try it at `?debug=screen` (`&from=2` jumps to the giant fight) | Done |
| R2.8 | Episode flow (`src/app/episodeFlow.ts`): the page now opens straight into the Pilot. The R0 title card is its opening (Enter or a click starts), then the script's running order: scenes as placeholder stills with lines one at a time (Enter moves on, Esc or Skip skips the scene), each phase with its intro lines, a retake line before a retry, a short beat after each phase, and the end card: score, the report card and the episode's share code (Copy), with the best run kept in the local save. When the retakes run out, the end card says the network cut the feed and Enter starts again. A headless Chromium run plays the whole Pilot start to end with no errors; the title card draws in about 0.3 s with no network. Checked at 1024x640 and 3440x1440 | Done |
| R2.9 | Whole-episode bot playtest: `npm run bots` now ends with the Pilot as one run (retakes included) and its minutes per beat, plus story reading time at a placeholder 4 s a line (31 lines, 2.1 min). Style: wins 100 %, score 193, wave 0.5 + fight 2.0 + giant 0.9 min of play, 5.5 min with the story; greedy: wins 100 %, score 87 (style is 2.2 times), 5.0 min; random: wins 0 %. Budgets: style wins at least 90 % of whole episodes, greedy 80 %, random at most 10 %, and style scores at least 2 times greedy over the episode | Done |
<!-- r2-rows -->

**R2 result (2026-11-29):** merged into `main` and pushed on the owner's go-ahead ("Merge and push once completed"); verify green, 171 tests. Playable build for the owner: a private artifact of the Pilot. Next: R3, the streaming home screen around the Pilot.

## Batch R3: the streaming home screen (branch `r3-home`, cut from `main` at 5b9cbc9, started 2026-11-29)

Plan: `second-game/r3-plan.md` in the project files; built on its suggested answers while the owner reads it. The service is Halcyon, the network in the story; the ten beats are the chapters; the ranking idea is a Halcyon time slot.

| Item | What | Status |
| --- | --- | --- |
| R3.1 | Season as data (`src/story/season.ts`): the four episodes with title, synopsis, monster, teaser and estimated phase seconds; an episode has aired when it has a script. Every playable step now names its beat, and `chapters()` turns a running order into chapter marks sized by estimated time. Tests | Done |
<!-- r3-rows -->

## Open with the owner
- Names (show, transformation word, cast, Halcyon, Vance): placeholders until approved.
- Art direction in one line.
- X account for the Meshy post.
