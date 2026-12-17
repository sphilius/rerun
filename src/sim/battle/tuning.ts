/**
 * Every battle number in one place. All placeholders, tuned by the bot playtests
 * (npm run bots). Integers only: the simulation never uses floating point.
 * Changing any value that alters an existing replay means bumping BATTLE_VERSION.
 */
export const BATTLE_VERSION = 10;

export const TUNING = {
  heroHp: 30,
  meterMax: 100,
  meterStart: 40,
  meterPerRound: 10,
  morphCost: 40,
  /** Inclusive damage ranges of a strike. */
  strikeUnmorphed: [2, 4] as const,
  strikeMorphed: [7, 10] as const,
  playMeterUnmorphed: 20,
  playMeterMorphed: 8,
  heal: 10,
  /** A morphed hero knocked to 0 loses the suit and is left with this much HP. */
  suitBreakHp: 5,
} as const;

/**
 * Ratings: style and risk pay, a safe efficient win earns little. The fight's
 * score is its ratings, and only a win scores.
 */
export const RATINGS = {
  strike: 1,
  morph: 3,
  /** Play to the cameras while unmorphed. */
  play: 4,
  /** Play to the cameras while morphed: a pose. */
  pose: 8,
  distract: 2,
  heal: 1,
  mix: 10,
  /** Extra for a mix's first use in a fight. */
  newMix: 6,
  finale: 25,
  /** Paid when the final blow is a mix, or the finale. A strike or burn pays none. */
  flairMix: 20,
  flairFinale: 50,
  /** An action by a hero at or below this share of their HP (in quarters) earns half again. */
  riskQuarters: 1,
  /** Winning after the team fell below this percentage of its total HP. */
  comebackBelowPct: 40,
  comeback: 30,
  win: 5,
} as const;

/** Solvent's gimmick: a round worth fewer than this many ratings per hero present makes the audience laugh, and it heals. */
export const LAUGH = {
  ratingsPerHero: 3,
  healPct: 5,
} as const;

/** The ten colour mixes and the white finisher. Effects are placeholders. */
export const MIX = {
  violetHit: [18, 24] as const,
  sunburstHit: [10, 13] as const,
  sunburstBurn: 4,
  sunburstRounds: 3,
  amberHit: [9, 12] as const,
  rubyBase: 8,
  /** Ruby Rush grows by this much for each different mix used this fight, itself included. */
  rubyPerMix: 4,
  seafoamHits: 2,
  tealHeal: 10,
  limeMeter: 40,
  coralRatings: 12,
  coralHeal: 5,
  /** The finale is a finisher: it opens only when this much damage will end the fight. */
  finaleHit: 60,
  finaleCost: 50,
} as const;

/**
 * The ratings-feed dial (R4.4): the audience level of a fight, 0 to 3, set
 * from last week's ratings. Each level adds this % to the monster's HP and
 * this much to each of its hits when the episode is built, and this much to the flair bonus (a final blow with a
 * mix, the finale or the foam sword): a bigger audience is a harder fight that
 * pays more for a showy finish. Level 0 changes nothing.
 */
export const AUDIENCE_HP_PCT = 5;
export const AUDIENCE_HIT = 1;
export const AUDIENCE_FLAIR_BONUS = 10;
export const AUDIENCE_MAX = 3;

/** Gargolem (episode 2): every `every` rounds, at the end of the round, the suits come off (handing back `meterPerSuit` each); each different mix used since the last recap pays `perMix`, and each pose `perPose`: the recap shows the best bits. */
export const RECAP = {
  every: 4,
  perMix: 8,
  perPose: 4,
  /** A recap with fewer best bits than this (mixes plus poses) is dull, and viewers change the channel: `dullCost` ratings are lost. */
  dullBelow: 3,
  dullCost: 20,
  /** Meter handed back for each suit the recap takes off, so the team can suit up again. */
  meterPerSuit: 20,
} as const;

/** Inklash (episode 3): every `every` rounds, at the end of the round, each hero present gets a new suit colour, no two alike. */
export const STATIC = {
  every: 3,
} as const;

/**
 * Lord Achrom (the finale's last fight, R8.11). His cracked porcelain mask
 * takes the blow from the front: a strike or a mix that hits him face on does
 * half. Every third round he drains the colour from the suited hero nearest
 * him, and the suit comes off, unless that hero braced (Guard). A hit from
 * behind, on the crack, pays extra ratings.
 */
export const ACHROM = {
  every: 3,
  frontShift: 1,
  /** A hit on the back of his head, where the mask cracked in 2006: the shot of the night. */
  crackRatings: 3,
} as const;

/**
 * Loopwyrm (episode 4, R6): its reel is the mixes you used most this season.
 * A mix on the reel pays half, earns no first-use bonus and no flair as the final
 * blow. Every `every` rounds, at the end of the round, it airs the next clip on
 * its reel back at the team: each standing hero takes a hit of `hit` (halved in
 * a suit). A fresh mix shown since the last clip boos the clip off for
 * `booRatings`, and the fresh mixes go on the reel. The reel holds at most
 * `reelMax` mixes when the episode is built.
 */
export const RERUN = {
  every: 3,
  hit: [4, 7] as const,
  booRatings: 10,
  reelMax: 5,
} as const;

/**
 * Rustquill (episode 4, R50): a porcupine in a rusted helm. Every `every`
 * rounds, at the end of the round, it bristles: each standing hero next to it
 * takes `hit` (halved for one who braced). Fight it from range, or brace.
 */
export const RUSTQUILL = {
  every: 2,
  hit: [3, 5] as const,
} as const;

/**
 * Spoolwick (episode 7, R50): a moth tailor with the 2006 master tape wound
 * on the spools at its belt. Every `every` rounds, at the end of the round, it
 * stitches itself back up: it wins back the damage taken since its last
 * stitch, up to `cap`. Hit it hard between rewinds and the
 * excess stays.
 */
export const SPOOL = {
  every: 3,
  cap: 12,
} as const;

/** R8, the grid battle: how far a hero walks and reaches. Placeholders until the bots tune them. */
export const GRID = {
  /**
   * R40.1: actions a hero has each round on the board. A walk takes one, and so
   * does every other action, so stepping out of a shown aim costs a blow. A mix
   * or the finale ends the turn.
   */
  actions: 2,
  moveMorphed: 3,
  moveUnmorphed: 2,
  /** Patch up reaches an ally this many steps away. */
  healReach: 2,
  /** R8.2: damage from the side and from behind, in quarters (5/4 and 6/4). */
  sideQuarters: 5,
  backQuarters: 6,
  /** R8.3: chances to hit, in percent. */
  strikeMorphed: 85,
  strikeUnmorphed: 70,
  mix: 90,
  sideChance: 15,
  backChance: 30,
  /** Per level the attacker stands above the target; a target above the attacker costs this once. */
  heightChance: 10,
  chanceMin: 5,
  chanceMax: 95,
  /** R8.3: steps the monster walks toward the nearest hero after it attacks. */
  monsterMove: 2,
  /** R8.4: a mix aimed at the monster needs both heroes this close to it; any other mix needs the pair this close to each other. */
  mixReach: { violet: 2, sunburst: 2, amber: 1, ruby: 1, lilac: 2 } as Partial<Record<string, number>>,
  pairReach: 2,
  /** The finale needs all five within this many steps of the lead hero. */
  finaleReach: 2,
  /** R8.4: when a strike lands, each ally next to the striker joins in this often (percent), for half its damage. */
  teamChance: 30,
} as const;

/** R50: Achrom's ash soldiers: at most `max` in a fight, each with `hp`. */
export const ASH = {
  max: 6,
  hp: 10,
  /** The first ash soldier's body id: past the 213 of the 2006 audience. */
  firstId: 213,
} as const;

/** R8.5: Greyling squads. Placeholders until the bots tune them. */
export const SQUAD = {
  bodyHp: 6,
  /** Each standing body's blow when the squad attacks a hero next to it. R49.3: one body a unit now, so a harder blow. */
  hit: [2, 3] as const,
  move: 2,
} as const;

/** R8: ratings for playing the board well. */
export const GRID_RATINGS = {
  /** R18.3: a trapped person brought out. */
  rescue: 8,
  side: 0,
  back: 2,
  /** A hit from higher ground. */
  height: 1,
  /** Each ally who joins a strike (R8.5). */
  team: 1,
  /** Stepping out of a shown target (R8.3). Tuned to nothing in R8.7: it is its own reward, and safe play did it as often as stylish play. */
  dodge: 0,
  /** Bracing (R8.3): safe, so it pays nothing. */
  guard: 0,
  /** Downing a Greyling (R8.5), beyond the strike's own rating. */
  down: 0,
  /** Finishing a downed Greyling for the cameras: it never comes home (R8.5). */
  finish: 4,
} as const;

/**
 * R9.1, Spectrum Panels: a hero striking from a panel of their suit's colour
 * does a quarter more (and the cameras like it); from a grey tile, a quarter
 * less. In quarters.
 */
export const PANELS = {
  ownQuarters: 5,
  greyQuarters: 3,
  ownRatings: 1,
} as const;

/**
 * R9.2, violet shards: a shard drains its tile's colour from the whole floor
 * while it stands. A strike from next to it always lands. Breaking it repaints
 * the colour in a chain: each Greyling standing on that colour takes
 * `chainBody`, the monster `chainMonster` if it stands on it, and the cameras
 * pay `chainRatings`.
 */
export const SHARDS = {
  hp: 8,
  chainBody: 3,
  chainMonster: 6,
  chainRatings: 6,
} as const;

/**
 * R9.3, throwing: lift a unit next to you and throw it up to `reach` steps
 * from you, onto a free tile. A thrown ally keeps their turn and pays
 * `allyRatings`; a thrown squad's standing bodies take `squadDmg` each on
 * landing and it pays `squadRatings`. A throw never misses.
 */
export const THROW = {
  reach: 3,
  allyRatings: 2,
  squadDmg: 2,
  squadRatings: 3,
} as const;


/**
 * R40.2, the camera crew; R46.1, the crew are people: every camera on the
 * board is manned by an operator with `hp` (a civilian ranger has 30), shown
 * over their head. The monster aims at the nearest one (every round with two
 * or more attacks, every other round with one). An aim or a shot that lands on
 * a camera hits its operator for the monster's blow, the morph meter loses
 * `meter` and the show `ratings`, unless a hero who braced (Guard) stands next
 * to it and takes the blow instead. A Greyling squad next to an operator, with
 * no hero beside it, beats on them too. At 0 HP the operator is down, the
 * camera goes dark and the show loses `lostRatings` (Royce is on the intercom);
 * with every camera dark the network cuts the feed and the fight is lost. A
 * hero in heal reach can patch an operator up (not back from 0). A Greyling
 * squad standing in a shown aim is caught by it too: each standing body takes
 * the blow, a body at 0 is destroyed (it never comes home), and the show loses
 * `caughtRatings` for each.
 */
export const CAMERA = {
  hp: 16,
  meter: 10,
  ratings: 4,
  lostRatings: 20,
  caughtRatings: 3,
  /** R46.2: how many crews film a fight that does not say. */
  count: 2,
} as const;

/**
 * R40.3, push: a strike that lands from behind the monster or from higher
 * ground shoves it one step away from the striker, and its shown aims slide
 * with it. Shoved into a crate it cannot climb, a camera, a squad, a shard or a
 * hero, it stays and takes `slam`; a squad or a shard it is shoved into takes
 * `slam` too. A push pays `ratings`.
 */
export const PUSH = {
  slam: 4,
  ratings: 2,
} as const;

/**
 * R40.3: the heroes' blasters (owner, 8 Dec: long-range weapons). A bolt flies
 * along a row or a column and hits the first thing in its way, from 2 to `range`
 * tiles off (next to the monster, a hero strikes). It does less than a strike,
 * its chance falls `fallOff` a tile past the second, and a bolt that hits the
 * monster shoves it a tile along the bolt's line (Into the Breach).
 */
export const BLASTER = {
  range: 4,
  unmorphed: [1, 3] as const,
  morphed: [4, 6] as const,
  fallOff: 10,
  ratings: 2,
} as const;

/**
 * R62: each ranger's own weapon (owner, 16 Dec: "each ranger should have their
 * own custom weapon/blaster"). Every weapon keeps the blaster's roll, chance
 * and jobs; it changes the shot's shape (Into the Breach).
 * - torch (Red, Kiln Torch): burns through to the next foe behind what it
 *   hits, for half; `low` more at half HP or less; shoves.
 * - reel (Blue, Undertow Reel): pulls the monster a tile toward her, never shoves.
 * - sparkler (Yellow, Encore Sparkler): arcs `arc` to everything next to what it
 *   hits, heroes and camera crews included; no shove; `arcRatings` a foe arced.
 * - mortar (Green, Seedcase Mortar): lobs over heroes (crates and cameras still
 *   block it) to the first foe; no shove on the monster it hits; shoves the
 *   monster away when it lands beside it.
 * - lens (Pink, Afterglow Lens): passes through heroes and braces each one it
 *   passes (`glowRatings` each, the show loves a save); stops at the first foe.
 * `dmg` is added to the blaster's roll (never below 1). Tuning (bots, 16 Dec):
 * a 3-tile torch or a point off the others' roll dropped the safe bot from 56 %
 * to 3 % against Spoolwick, so every weapon keeps the blaster's reach and roll;
 * a mortar that also cleared crates and cameras cut the style bot's edge in The
 * Notes below the 2x budget, so cover still stops it; glow pays 1, since safe
 * play braces allies by chance.
 * `pastAlly`: a shot that passes allies (lens, mortar) loses that much hit
 * chance per ally, aiming around a teammate; without it safe play beat Lord
 * Achrom 83 % of the time against the 70 % cap. Arcs pay 1: at 2 the style bot
 * chased them and stalled the Yellow-only party wave.
 * `friendly` (owner, 16 Dec): with friendly fire on (the default difficulty),
 * each ally a shot passes or lobs over takes this, and the torch's burn and the
 * sparkler's arcs reach allies and camera crews. Bots, 200 seeds, on / off:
 * safe bot vs Achrom 62.5 % / 69.5 %, Spoolwick 58 % / 60 %; style 94.5-98.5 %
 * both ways. `pastAlly` stays 50 so the off setting keeps the 70 % cap (at 20,
 * safe play beat Achrom 78 % with it off).
 */
export type WeaponId = 'torch' | 'reel' | 'sparkler' | 'mortar' | 'lens';
export const WEAPON_OF: readonly WeaponId[] = ['torch', 'reel', 'sparkler', 'mortar', 'lens'];
export const WEAPONS: Record<WeaponId, { name: string; range: number; dmg: number }> = {
  torch: { name: 'Kiln Torch', range: 4, dmg: 0 },
  reel: { name: 'Undertow Reel', range: 4, dmg: 0 },
  sparkler: { name: 'Encore Sparkler', range: 4, dmg: 0 },
  mortar: { name: 'Seedcase Mortar', range: 4, dmg: 0 },
  lens: { name: 'Afterglow Lens', range: 4, dmg: 0 },
};
export const WEAPON = { low: 1, arc: 2, arcRatings: 1, glowRatings: 1, pastAlly: 50, friendly: 3 } as const;

/**
 * R40.4: overwatch (XCOM). A hero who watches gives up the rest of the turn;
 * the first step the monster takes to a tile the hero could strike or shoot
 * draws a shot, at `penalty` less chance. No shove.
 */
export const OVERWATCH = { penalty: 15, ratings: 3 } as const;

/**
 * R40.2: cover (XCOM). A hero in an aim with a crate (a higher tile) or a
 * standing shard next to them on the monster's side takes half the blow. A
 * monster's shot stops at a crate outright.
 */
export const COVER = { ratings: 1 } as const;

/**
 * R49.2, covering a camera operator (owner, 9 Dec: guarding is its own action
 * and costs the ranger full damage or more): the hero takes each blow meant for
 * the operator whole, never halved by a suit or a brace, and the show pays
 * `ratings` for the sacrifice each time.
 */
export const COVER_CREW = { ratings: 3 } as const;

/** R40.5: Greyling squads throw debris at a hero in a clear row or column up to `range` tiles off: `perBody` a body standing. */
export const SQUAD_THROW = { range: 3, perBody: 2 } as const;

/** R64 (owner's picks, 17 Dec): the Greylings' masks on the board. The Critic's boos cost this many ratings a blow. */
export const MOODS = { boo: 2 } as const;

/**
 * R64: how each monster moves (rules.ts, monsterWay). Solvent backs off to this
 * far from the heroes when hit; Inklash keeps this far from the hero it wants;
 * Loopwyrm weighs a tile in a camera's row or column as this many steps further;
 * Gargolem walks this many tiles. Achrom walks only achromSteps a round while
 * achromGuard or more of his Greylings stand. Tuned on the bots (200 seeds,
 * 17 Dec): holding him still, or keeping him 2 to 3 tiles off, took the style
 * bot to 50 to 75 % wins against its 85 % budget; this keeps it at 88.5 %.
 */
export const MONSTER_WAYS = { backOff: 3, inkRange: 2, cameraShy: 3, achromGuard: 3, achromSteps: 1, golemSteps: 1 } as const;
