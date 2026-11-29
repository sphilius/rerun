# RERUN: story spine and 20-day build plan

28 Nov 2026 · for Boss · draft for you to rewrite. Every name here is a placeholder and original.

## 1. Story spine

**Hook.** In 2006, *Prism Squad!* ran for one season and was cancelled mid-arc. Twenty years later, its monsters crawl out of the city's screens for real. The only people who know how to fight them are five washed-up actors in suits that no longer fit.

**Central conflict.** The cast against Halcyon, the streaming service that owns the show. Halcyon broadcasts every fight live and pays for the robot and the clean-up out of the ratings. Its logic is consistent: the monsters are coming anyway, so someone might as well pay for the defence. The catch the cast discovers in episode 3 is that **the monsters feed on being watched**. The bigger the audience, the stronger the next one.

**The transformation word:** "Refract!" Light splits into five colours, which is what the Colour Theory mechanic is.

**The giant robot:** the Prism Titan, once a foam prop, rebuilt for real one part at a time.

### The cast

| Colour | Name | Then | Now | Wants | Needs | Joins |
| --- | --- | --- | --- | --- | --- | --- |
| Red | Dex Marlow, 44 | The lead | Stunt double for younger actors; never landed another lead | To be the star again | To let the team lead | Ep 1, opening |
| Blue | Priya Halvorsen, 43 | The smart one | Insurance claims adjuster who prices risk for a living | Proof that this is worth the risk | To bet on people, not odds | Ep 1, midway (the first colour mix) |
| Yellow | Marisol "Sunny" Vega, 45 | Comic relief | Children's party entertainer, still playing Yellow every weekend; bad knee | To be remembered | To be seen as herself, not the character | Ep 2 |
| Green | Theo Park, 41 | Fan favourite | Quit after the cancellation; has been suing Halcyon over royalties for 15 years | What he is owed | To fight for something other than the cheque | Ep 3, refuses at first |
| Pink | Bea Lindqvist, 38 | The youngest | Programming executive **at Halcyon**; she greenlit the live broadcasts | To keep her career and protect her old castmates | To pick a side | Ep 4, after choosing the team over the network |

**Antagonists.**
- **Gordon Vance**, Halcyon's head of content and the show's original producer. He is not evil: he believes the broadcasts keep the city alive. He is wrong about the cost.
- **The monsters**, born from the show's unfilmed scripts, one per episode.

### The mini-season (4 episodes, 4 to 5 minutes each)

| Ep | Title | Monster and gimmick | Who fights | Story beat | Ends on |
| --- | --- | --- | --- | --- | --- |
| 1 | "Pilot" | **Laugh Track**: heals whenever the audience laughs, so stalling or playing it safe feeds it | Red, then Blue joins | Dex fights alone and badly; Priya runs in mid-fight; the first purple mix | Halcyon's offer to broadcast every fight live |
| 2 | "Previously On" | **Static**: scrambles which hero holds which colour every few turns | + Yellow | Sunny turns up in her party costume; ratings buy the Titan's first real part | The city's trust in the broadcasts |
| 3 | "Cliffhanger" | **Cliffhanger**: every 3 turns it cuts to an "ad break" and undoes your morphs | + Green (4 heroes) | Theo joins only for a cut of the revenue. Bea is caught on camera at Halcyon. The cast learn that ratings feed the monsters | Bea in Vance's office: "I need you on my side tonight." |
| 4 | "Series Finale" | **The Rerun**: replays your own best combos from episodes 1 to 3 back at you | All five, first time | Bea chooses the team and goes off-script live. Theo gives up his cut. The five finally morph together | A choice: end the broadcast (lower score, the true ending) or go for record ratings (higher score, the monsters' sequel tease) |

### Three trailer shots

1. Dex, 44, in a faded red suit, shouting "Refract!" into a live camera.
2. Red and Blue morph in order and the screen floods purple as the ratings meter spikes.
3. The mismatched Prism Titan punches a giant monster through a city block that collapses brick by brick.

## 2. Each mechanic and the beat it serves

| Mechanic | Story beat it serves |
| --- | --- |
| Morph meter (shared; morph order sets the available colours) | They are old: transforming costs them, and they cannot all do it at once |
| Colour mixing (10 pairs, white finisher) | A new mix arrives with each returning cast member, so the team grows inside the battle system |
| Ratings (style and risk score; buys parts) | Halcyon's pressure, which pays for the robot |
| Ratings feed the next monster (a light dial, shown from episode 3) | The reveal that the audience is the danger. It also gives the score a cost, so high ratings mean a harder next fight |
| Robot Garage (3 slots, about 8 parts) | Rebuilding the prop for real, from what each cast member brings |
| Streaming UI ("Skip intro", autoplay, "Are you still watching?") | The show is back on the service that cancelled it |
| Director's Room (share code and QR, replay, top ratings) | The fans get the show back, and episode 4's monster uses your own replays |
| Finale choice | The cast either serves the audience or ends the show |

## 3. The 20-day build plan

**How it runs beside Hardlight.** RERUN builds in the **cloud** in its own repository, so it never takes the PC's build hours from Hardlight. It is turn-based, so it needs no heavy physics until the giant phase. Hardlight keeps its own calendar (Batch 5, 5b, the Jamference build on 3 Dec, Batches 6 and 8, freeze on 16 Dec). The Hardlight plan had held a second game until 4 Dec. This plan starts the design and the battle core now, because they need none of your playtest time. Your RERUN playtests start on 4 Dec, after the Jamference build.

The project rules apply: every batch ends with `npm run verify` green, one commit per item, `docs/STATE.md` updated, and no merge or push without your go-ahead.

| Batch | Dates | Contents | Done when |
| --- | --- | --- | --- |
| R0 Setup | 28 to 29 Nov | Repo, Three.js and Vite build, verify script, a deterministic simulation core (seed plus input list), save format | `verify` green; the same inputs always give the same score |
| R1 Battle | 29 Nov to 2 Dec | Turn system, morph meter, colour mixing, ratings scoring, one placeholder monster, bot playtests | A 3-minute fight that a bot can win |
| R2 Pilot | 2 to 4 Dec | Episode 1 complete: cold open, fight, monster grows giant, a basic robot fight, "next time on" | Episode 1 playable from start to end |
| R3 Streaming UI | 4 to 6 Dec | Home screen, episode tiles, "Skip intro", autoplay countdown, pause gag, settings | **First playtest by you**; first private OpenGame upload |
| R4 Episodes 2 and 3 | 6 to 9 Dec | Static and Cliffhanger, Yellow and Green, the ratings-feed dial | 3 episodes complete. **This is cut line A: a complete season.** |
| R5 Garage | 9 to 11 Dec | Prism Titan parts and slots, buying parts with ratings, a giant fight that uses Hardlight's brick collapse | Part choices change the giant fight |
| R6 Finale and Director's Room 1 | 11 to 13 Dec | Episode 4, the Rerun monster built from your replays, finale choice, share code, QR, the replay page | Full season; codes replay correctly |
| R7 Assets and voice | 8 to 14 Dec, alongside | Meshy monsters and robot parts, ElevenLabs theme song, cast voices and announcer, fal title cards | Sponsor models listed under "models used" |
| R8 Director's Room 2 and polish | 14 to 16 Dec | Global top-ratings board with server-side replay check (cut first if late), performance, five window sizes | Board live, or cut cleanly |
| Freeze | 17 Dec | Store page, gameplay video, final upload | Submitted before 11:59 pm PT on 18 Dec |

**Cut order if it slips:** global board (R8), then episode 4 (ship 3 episodes), then the ratings-feed dial, then a preset robot instead of the Garage.

## 4. What I need from you

1. **Create an empty GitHub repo** named `rerun` (this session can't create one). R0 starts as soon as it exists.
2. **Rewrite or approve the names**: the show, "Refract!", the cast, Halcyon, Vance.
3. **Art direction in one line.** For example: early-2000s TV gloss with chunky suits, or a cleaner modern streaming look.
4. **Sponsor accounts**: ElevenLabs and Meshy on your own account emails, since that is what opens each sponsor track.
