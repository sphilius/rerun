import { nextInt } from '../rng';
import { addRatings } from './ratings';
import { ACHROM, RECAP, RERUN, RUSTQUILL, SPOOL, STATIC, TUNING } from './tuning';
import { distance } from './grid';
import { COLOURS, type BattleState, type FightDef, type MixId } from './types';

/**
 * The monsters' gimmicks that act between rounds, after the monster's turn
 * (R4.2, R4.3). Solvent's lives in ratings.ts, as in R1.
 */
export function roundEndGimmick(fight: FightDef, s: BattleState): void {
  if (fight.monster.gimmick === 'recap' && s.round % RECAP.every === 0) recap(s);
  if (fight.monster.gimmick === 'static' && s.round % STATIC.every === 0) retune(s);
  if (fight.monster.gimmick === 'rerun' && s.round % RERUN.every === 0) airClip(s);
  if (fight.monster.gimmick === 'achrom' && s.round % ACHROM.every === 0) drain(s);
  if (fight.monster.gimmick === 'quills' && s.round % RUSTQUILL.every === 0) quills(s);
  if (fight.monster.gimmick === 'rewind' && s.round % SPOOL.every === 0) rewind(fight, s);
}

/** Rustquill bristles: every standing hero on a tile next to it takes a quill hit, halved for one who braced. */
function quills(s: BattleState): void {
  if (s.monster.tile === undefined) return;
  const hit: number[] = [];
  for (const h of s.heroes) {
    if (h.down || h.tile === undefined || distance(h.tile, s.monster.tile) !== 1) continue;
    const [v, rng] = nextInt(s.rng, RUSTQUILL.hit[1] - RUSTQUILL.hit[0] + 1);
    s.rng = rng;
    const raw = RUSTQUILL.hit[0] + v;
    hit.push(COLOURS.indexOf(h.colour));
    hurtHero(s, h, h.guard === true ? Math.max(1, raw >> 1) : raw);
  }
  s.events.push({ e: 'quills', heroes: hit });
}

/** Spoolwick rewinds the tape: it wins back what it lost since its last rewind, up to the cap, never past its full HP. */
function rewind(fight: FightDef, s: BattleState): void {
  const mark = s.spoolMark ?? fight.monster.hp;
  const back = Math.max(0, Math.min(SPOOL.cap, mark - s.monster.hp, fight.monster.hp - s.monster.hp));
  if (s.monster.hp > 0) s.monster.hp += back;
  s.spoolMark = s.monster.hp;
  s.events.push({ e: 'rewind', hp: back });
}

/** Lord Achrom drains the colour of the suited hero nearest him (ties to the earlier colour); one who braced keeps the suit. */
function drain(s: BattleState): void {
  const near = (h: BattleState['heroes'][number]): number => (s.monster.tile !== undefined && h.tile !== undefined ? distance(h.tile, s.monster.tile) : 0);
  let target: BattleState['heroes'][number] | undefined;
  for (const h of s.heroes) {
    if (h.down || !h.morphed) continue;
    if (!target || near(h) < near(target)) target = h;
  }
  if (!target) return;
  const held = target.guard === true;
  if (!held) target.morphed = false;
  s.events.push({ e: 'drain', hero: COLOURS.indexOf(target.colour), held });
}

/** Whether Loopwyrm has this mix on its reel: the audience has seen it (R6). */
export const onReel = (s: BattleState, id: MixId): boolean => s.reel?.includes(id) ?? false;

/**
 * Loopwyrm airs the next clip on its reel: your own combo, played back at the
 * team, a hit on every standing hero. A fresh mix shown since its last clip
 * upstages it: the clip is booed off, the crowd pays, and the reel learns the
 * fresh mixes. With nothing on its reel it has nothing to air yet.
 */
function airClip(s: BattleState): void {
  const reel = s.reel ?? [];
  const fresh = s.freshMixes ?? [];
  s.freshMixes = [];
  if (reel.length === 0 && fresh.length === 0) return;
  const clips = s.clips ?? 0;
  s.clips = clips + 1;
  const mix = reel.length > 0 ? reel[clips % reel.length]! : fresh[0]!;
  if (fresh.length > 0) {
    s.reel = [...reel, ...fresh];
    s.events.push({ e: 'clip', mix, booed: true, learned: [...fresh] });
    addRatings(s, RERUN.booRatings, 'booed');
    return;
  }
  s.events.push({ e: 'clip', mix, booed: false, learned: [] });
  for (const h of s.heroes) {
    if (h.down) continue;
    const [v, rng] = nextInt(s.rng, RERUN.hit[1] - RERUN.hit[0] + 1);
    s.rng = rng;
    const raw = RERUN.hit[0] + v;
    hurtHero(s, h, h.morphed ? Math.max(1, raw >> 1) : raw);
  }
}

/** A hit on a hero outside the monster's attack, with the same suit-break and down rules (rules.ts). */
function hurtHero(s: BattleState, hero: BattleState['heroes'][number], dmg: number): void {
  const c = COLOURS.indexOf(hero.colour);
  hero.hp -= dmg;
  s.events.push({ e: 'monster-hit', target: c, dmg });
  if (hero.hp > 0) return;
  if (hero.morphed) {
    hero.morphed = false;
    hero.hp = TUNING.suitBreakHp;
    s.events.push({ e: 'suit-break', hero: c });
  } else {
    hero.hp = 0;
    hero.down = true;
    s.events.push({ e: 'down', hero: c });
  }
}

/**
 * R8.12, Inklash on the board: a touch swap. It reaches for the standing hero
 * nearest it, and that hero's suit trades places with the suit of the standing
 * hero nearest them (ties to the earlier colour). Keep apart the two you do not
 * want swapped, or stand a pair together to swap on purpose.
 */
function touchSwap(s: BattleState): void {
  const standing = s.heroes.filter((h) => !h.down && h.tile !== undefined);
  const nearest = (to: number, among: typeof standing) =>
    among.reduce<(typeof standing)[number] | undefined>((best, h) => (!best || distance(h.tile!, to) < distance(best.tile!, to) ? h : best), undefined);
  const a = nearest(s.monster.tile!, standing);
  const b = a ? nearest(a.tile!, standing.filter((h) => h !== a)) : undefined;
  if (!a || !b) return;
  const sa = a.suit ?? COLOURS.indexOf(a.colour);
  const sb = b.suit ?? COLOURS.indexOf(b.colour);
  const wear = (h: typeof a, suit: number) => {
    if (suit === COLOURS.indexOf(h.colour)) delete h.suit;
    else h.suit = suit;
  };
  wear(a, sb);
  wear(b, sa);
  const pair = [a, b].sort((x, y) => COLOURS.indexOf(x.colour) - COLOURS.indexOf(y.colour));
  s.events.push({ e: 'retune', heroes: pair.map((h) => COLOURS.indexOf(h.colour)), suits: pair.map((h) => h.suit ?? COLOURS.indexOf(h.colour)) });
}

/** Rounds until the gimmick next fires (1 means at the end of this round), or null for a monster without one. */
export function roundsToGimmick(fight: FightDef, round: number): number | null {
  const g = fight.monster.gimmick;
  const every = g === 'recap' ? RECAP.every : g === 'static' ? STATIC.every : g === 'rerun' ? RERUN.every : g === 'achrom' ? ACHROM.every : g === 'quills' ? RUSTQUILL.every : g === 'rewind' ? SPOOL.every : 0;
  if (!every) return null;
  return every - ((round - 1) % every);
}

/** "Previously on Spectrum Five!": every suit comes off, and the recap pays for each different mix it shows from the last stretch. */
function recap(s: BattleState): void {
  const fresh = s.recapReel?.length ?? 0;
  const poses = s.recapPoses ?? 0;
  s.recapReel = [];
  s.recapPoses = 0;
  let unsuited = 0;
  for (const h of s.heroes) {
    if (h.morphed && !h.down) {
      h.morphed = false;
      unsuited += 1;
    }
  }
  s.meter = Math.min(TUNING.meterMax, s.meter + unsuited * RECAP.meterPerSuit);
  const dull = fresh + poses < RECAP.dullBelow;
  s.events.push({ e: 'recap', unsuited, mixes: fresh, poses, dull });
  addRatings(s, fresh * RECAP.perMix + poses * RECAP.perPose, 'recap');
  if (dull) {
    // A dull recap: viewers change the channel.
    const lost = Math.min(s.ratings, RECAP.dullCost);
    s.ratings -= lost;
    if (lost > 0) s.events.push({ e: 'ratings', points: -lost, why: 'recap' });
  }
}

/** Inklash retunes the suits: a shuffle of the five colours, one to each hero present, in colour order. */
function retune(s: BattleState): void {
  if (s.monster.tile !== undefined) return touchSwap(s);
  const pool = COLOURS.map((_, c) => c);
  for (let i = pool.length - 1; i > 0; i--) {
    const [j, rng] = nextInt(s.rng, i + 1);
    s.rng = rng;
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  const suits: number[] = [];
  s.heroes.forEach((h, i) => {
    const suit = pool[i]!;
    if (suit === COLOURS.indexOf(h.colour)) delete h.suit;
    else h.suit = suit;
    suits.push(suit);
  });
  s.events.push({ e: 'retune', heroes: s.heroes.map((h) => COLOURS.indexOf(h.colour)), suits });
}
