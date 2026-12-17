import { tileAt } from './grid';
import type { FightDef, MonsterDef } from './types';

/** The R1 placeholder monster, the Pilot's: it heals when a dull round makes the audience laugh. */
export const laughTrack = (hp: number, attacks = 1): MonsterDef => ({
  id: 'laugh-track',
  name: 'Solvent',
  hp,
  hit: [6, 11],
  attacks,
  pattern: 'cross',
});

/** Beat 3's foot soldiers: the faceless crowd from scripts never filmed. One group, one HP bar, no gimmick; they hit softly. */
export const extras = (hp: number): MonsterDef => ({
  id: 'extras',
  name: 'The Greylings',
  hp,
  hit: [2, 4],
  attacks: 1,
});

/** Episode 2's monster: born from a clip show that was never aired. Every third round, "Previously on..." and the suits come off. */
export const theRecap = (hp: number, attacks = 1): MonsterDef => ({
  id: 'recap',
  name: 'Gargolem',
  hp,
  hit: [4, 7],
  attacks,
  gimmick: 'recap',
  pattern: 'cone',
});

/** Episode 3's monster: the noise between channels, grown loud on thirty million viewers. Every third round it retunes the suits. */
export const staticMonster = (hp: number, attacks = 2): MonsterDef => ({
  id: 'static',
  name: 'Inklash',
  hp,
  hit: [3, 5],
  attacks,
  gimmick: 'static',
  pattern: 'pair',
  // R40.5: an ink jet down a row or a column.
  shots: 1,
});

/** Episode 4's monster (R6): born from every episode ever aired, it knows the moves you made this season and plays them back at you. */
export const theRerun = (hp: number, attacks = 3): MonsterDef => ({
  id: 'rerun',
  name: 'Loopwyrm',
  hp,
  hit: [3, 6],
  attacks,
  gimmick: 'rerun',
  pattern: 'line',
  // R40.5: a looping tail-bolt down a row or a column.
  shots: 1,
});

/** The finale's last fight (R8.11): the villain himself, masked in porcelain, on the stage where it all went wrong in 2006. */
export const lordAchrom = (hp: number, attacks = 2): MonsterDef => ({
  id: 'achrom',
  name: 'Lord Achrom',
  hp,
  hit: [4, 7],
  attacks,
  gimmick: 'achrom',
  pattern: 'cone',
  // R40.5: a staff beam down a row or a column.
  shots: 1,
});

/** R50, episode 4: Rustquill, a porcupine brute in a rusted helm. Its quills punish anyone who stands next to it. */
export const rustquill = (hp: number, attacks = 2): MonsterDef => ({
  id: 'rustquill',
  name: 'Rustquill',
  hp,
  hit: [4, 7],
  attacks,
  gimmick: 'quills',
  pattern: 'cross',
  shots: 1,
});

/** R50, episode 7: Spoolwick, a moth tailor guarding the 2006 master tape. It stitches back the damage you did unless you hit it hard between stitches. */
export const spoolwick = (hp: number, attacks = 3): MonsterDef => ({
  id: 'spoolwick',
  name: 'Spoolwick',
  hp,
  hit: [4, 6],
  attacks,
  gimmick: 'rewind',
  pattern: 'line',
  shots: 1,
});

const fight = (
  id: string,
  heroes: FightDef['heroes'],
  monster: MonsterDef,
  maxRounds: number,
  arrivals?: FightDef['arrivals'],
  board?: { set: string; squads?: readonly number[]; shards?: readonly number[]; cameras?: number },
): FightDef => ({
  id,
  heroes,
  ...(arrivals ? { arrivals } : {}),
  monster,
  maxRounds,
  audience: 0,
  parts: [],
  ...(board ? { set: board.set } : {}),
  ...(board?.squads?.length ? { squads: board.squads } : {}),
  ...(board?.shards?.length ? { shards: board.shards } : {}),
  ...(board?.cameras ? { cameras: board.cameras } : {}),
});

/** R49.3: `n` Greylings from roster id `from` on, each its own unit. */
export const greylings = (from: number, n: number): number[] => Array.from({ length: n }, (_, k) => from + k);

/** Every fight's round cap for now (owner's answer, a placeholder): after round 10 the feed is cut. */
export const MAX_ROUNDS = 10;

/** The Pilot's wave: enough HP that Marco morphs, then needs two or so suited strikes. */
/** A wave's round cap: the Greylings are a short scene, so posing through it cannot farm ratings. */
export const WAVE_ROUNDS = 6;

export const EXTRAS_HP = 12;

/** The R1 test fights: the Pilot (Red alone, Blue runs in), the pair, the pair plus Yellow, and the whole team. */
export const FIGHTS: Record<string, FightDef> = {
  /** Episode 1 (R50): Marco and Keisha start; Ingrid, Dolly and Leon wake on rounds 2, 3 and 4, each on a step between. */
  pilot: { ...fight('pilot', ['red', 'blue', 'yellow', 'green', 'pink'], laughTrack(50, 1), MAX_ROUNDS, { blue: 2, yellow: 3, green: 4 }, { set: 'backlot', squads: greylings(3, 3), cameras: 2 }), cameraHp: 12 },
  duo: fight('duo', ['red', 'blue'], laughTrack(75, 1), MAX_ROUNDS, undefined, { set: 'stage4' }),
  trio: { ...fight('trio', ['red', 'blue', 'yellow'], laughTrack(116, 2), MAX_ROUNDS, undefined, { set: 'stage4' }), cameraHp: 22 },
  /** Episode 2 (R50): Marco and Keisha alone. */
  recap: { ...fight('recap', ['red', 'pink'], theRecap(64, 1), MAX_ROUNDS, undefined, { set: 'garden', squads: greylings(10, 4), cameras: 2 }), cameraHp: 13 },
  /** Episode 3 (R50): Marco and Keisha; Dolly steps in at round 2. R64: Inklash 128 to 120 HP, so safe play still wins half with the Superfans after the cameras. */
  static: { ...fight('static', ['red', 'yellow', 'pink'], staticMonster(120, 2), MAX_ROUNDS, { yellow: 2 }, { set: 'lobby', squads: greylings(21, 5), shards: [tileAt(1, 3)], cameras: 3 }), cameraHp: 12 },
  full: { ...fight('full', ['red', 'blue', 'yellow', 'green', 'pink'], laughTrack(200, 3), MAX_ROUNDS, undefined, { set: 'stage4' }), cameraHp: 22 },
  /** Episode 4 (R50): Marco, Dolly and Keisha; Ingrid and Leon join on rounds 3 and 4, on their own terms. R64: 100 to 105 HP, so a style win still lasts 6 rounds beside the masks. */
  rustquill: { ...fight('rustquill', ['red', 'blue', 'yellow', 'green', 'pink'], rustquill(105, 2), MAX_ROUNDS, { blue: 3, green: 4 }, { set: 'lobby', squads: greylings(120, 4), cameras: 3 }), cameraHp: 12 },
  /** Episode 6 (R50): Inklash again, all five; its swap shows Keisha's violet core. */
  'static-2': { ...fight('static-2', ['red', 'blue', 'yellow', 'green', 'pink'], staticMonster(250, 3), MAX_ROUNDS, undefined, { set: 'lobby', squads: greylings(130, 4), shards: [tileAt(1, 3)], cameras: 3 }), cameraHp: 12 },
  /** Episode 7 (R50): four in Evermore's vault; Keisha steps in at round 3. R64: the vault crews are 14 HP (were 12) against its Superfan, and Spoolwick 180 HP (was 192) to keep Master Tape under 8 minutes. */
  spoolwick: { ...fight('spoolwick', ['red', 'blue', 'yellow', 'green', 'pink'], spoolwick(180, 3), MAX_ROUNDS, { pink: 3 }, { set: 'stage4', squads: greylings(140, 4), shards: [tileAt(4, 2)], cameras: 3 }), cameraHp: 14 },
  /** Episode 5 (R6, R50): all five. The reel is the 2006 show's best-known mixes until the episode is built from your replays. R64: 196 to 230 HP, as Loopwyrm's flanking and the masks let safe play win 81 %. */
  rerun: {
    ...fight('rerun', ['red', 'blue', 'yellow', 'green', 'pink'], theRerun(230, 3), MAX_ROUNDS, undefined, { set: 'stage4', squads: greylings(26, 6), shards: [tileAt(4, 3)], cameras: 3 }),
    cameraHp: 12,
    reel: ['violet', 'sunburst', 'seafoam'],
  },
};

/**
 * Warm-up waves (beat 3), kept apart from FIGHTS because they answer to their
 * own budget: a short lesson the bots win in 2 to 3 rounds (owner, 29 Nov).
 */
export const WAVES: Record<string, FightDef> = {
  'pilot-wave': fight('pilot-wave', ['red'], extras(EXTRAS_HP), WAVE_ROUNDS, undefined, { set: 'backlot', squads: greylings(0, 3), cameras: 1 }),
  /** Episode 2 (R50): Marco and Keisha in St. Lumen's, where the downed wake badly. */
  'ward-wave': fight('ward-wave', ['red', 'pink'], extras(EXTRAS_HP), WAVE_ROUNDS + 2, undefined, { set: 'lobby', squads: greylings(111, 4), cameras: 1 }),
  /** Episode 3 (R50): Dolly alone at her birthday party when the Greylings crash it. */
  'party-wave': { ...fight('party-wave', ['yellow'], extras(EXTRAS_HP), WAVE_ROUNDS + 2, undefined, { set: 'garden', squads: greylings(6, 4), cameras: 2 }), cameraHp: 20 },
  /** Episode 4 (R50): Leon and Ingrid at the courthouse on filing day, on their own. */
  'court-wave': fight('court-wave', ['blue', 'green'], extras(EXTRAS_HP), WAVE_ROUNDS + 1, undefined, { set: 'backlot', squads: greylings(115, 5), cameras: 1 }),
  /** Episode 6 (R50): all five, the Greylings Royce sends to make the night look normal. */
  'notes-wave': fight('notes-wave', ['red', 'blue', 'yellow', 'green', 'pink'], extras(18), WAVE_ROUNDS + 2, undefined, { set: 'garden', squads: greylings(124, 6), cameras: 2 }),
  /** Episode 7 (R50): four at the vault door, without Keisha. */
  'vault-wave': fight('vault-wave', ['red', 'blue', 'yellow', 'green'], extras(18), WAVE_ROUNDS + 2, undefined, { set: 'backlot', squads: greylings(134, 6), cameras: 2 }),
  /** Episode 3 (old R4 wave): the three in Evermore's lobby, a bigger crowd of Greylings. Kept for sightings and tests. */
  'lobby-wave': fight('lobby-wave', ['red', 'blue', 'yellow'], extras(18), WAVE_ROUNDS + 1, undefined, { set: 'lobby', squads: greylings(14, 7), cameras: 2 }),
  /** Episode 5 (R12): all five on Stage 4, the Greylings between the crew and Lord Achrom. Five heroes take a round more, as in a sighting. */
  'mast-wave': fight('mast-wave', ['red', 'blue', 'yellow', 'green', 'pink'], extras(20), WAVE_ROUNDS + 2, undefined, { set: 'stage4', squads: greylings(32, 10), cameras: 4 }),
};

/**
 * R8.11: the finale's last fight, Lord Achrom himself, after the Colossus
 * brings Loopwyrm down and before the choice. A short duel with its own
 * budget: all five, a six-round cap, nobody else on the stage.
 */
export const BOSS_ROUNDS = 7;
export const BOSSES: Record<string, FightDef> = {
  // R40.2: a short duel, so his cameras take two hits each, not three.
  // R49: a short duel, so his crews are the tougher Stage 4 crew, 18 HP (16 elsewhere).
  achrom: { ...fight('achrom', ['red', 'blue', 'yellow', 'green', 'pink'], lordAchrom(70, 3), BOSS_ROUNDS, undefined, { set: 'stage4', shards: [tileAt(1, 3), tileAt(4, 2)], squads: greylings(42, 3), cameras: 4 }), cameraHp: 18 },
};

/** A fight as it played before the board (R1 to R7): no set, no squads. The off-board rules stay for tests of the battle's own maths. */
export function offBoard(f: FightDef): FightDef {
  const { set: _set, squads: _squads, shards: _shards, cameras: _cameras, ...rest } = f;
  return rest;
}

/** Every fight off the board, for the tests that check the R1 to R7 battle maths. */
export const OFF_BOARD: Record<string, FightDef> = Object.fromEntries(Object.entries(FIGHTS).map(([k, f]) => [k, offBoard(f)]));
