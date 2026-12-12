import { nextInt, seedRng, type RngState } from '../sim/rng';
import { chooseOnGrid, greedyTaste, styleTaste } from './gridBots';
import {
  COLOURS,
  MIX,
  RATINGS,
  TUNING,
  battleRules,
  colourIndex,
  isRerun,
  legalInputs,
  onGrid,
  mixFor,
  mixOf,
  onReel,
  RERUN,
  roundsToGimmick,
  suitOf,
  type BattleEvent,
  type BattleInput,
  type BattleState,
  type FightDef,
  type HeroState,
  type MixId,
} from '../sim/battle';

/**
 * Headless players for balance checks. A bot sees only what a player sees (the
 * state, never the rolls to come), picks both which hero acts and what they do,
 * and draws any randomness from its own seeded generator, so a run reproduces.
 */
export interface Bot {
  name: string;
  choose(state: BattleState, fight: FightDef, rng: RngState): [BattleInput, RngState];
}

const pick = <T>(items: readonly T[], rng: RngState): [T, RngState] => {
  const [k, next] = nextInt(rng, items.length);
  return [items[k]!, next];
};

const strikeAvg = (morphed: boolean) => {
  const [lo, hi] = morphed ? TUNING.strikeMorphed : TUNING.strikeUnmorphed;
  return (lo + hi) / 2;
};

const rubyNow = (state: BattleState) =>
  MIX.rubyBase + MIX.rubyPerMix * (state.mixesUsed.length + (state.mixesUsed.includes('ruby') ? 0 : 1));

/** Expected damage of a mix (burn counted in full), as a player would reckon it from the move list. */
function mixDamage(state: BattleState, id: MixId): number {
  const avg = (r: readonly [number, number]) => (r[0] + r[1]) / 2;
  const exposed = state.monster.exposed ? 2 : 1;
  switch (id) {
    case 'violet':
      return avg(MIX.violetHit) * exposed;
    case 'sunburst':
      return avg(MIX.sunburstHit) * exposed + MIX.sunburstBurn * MIX.sunburstRounds;
    case 'amber':
      return avg(MIX.amberHit) * exposed;
    case 'ruby':
      return rubyNow(state) * exposed;
    default:
      return 0;
  }
}

/** The least damage a mix can do now, for knowing when it surely finishes the monster. */
function mixMinDamage(state: BattleState, id: MixId): number {
  const exposed = state.monster.exposed ? 2 : 1;
  switch (id) {
    case 'violet':
      return MIX.violetHit[0] * exposed;
    case 'sunburst':
      return MIX.sunburstHit[0] * exposed;
    case 'amber':
      return MIX.amberHit[0] * exposed;
    case 'ruby':
      return rubyNow(state) * exposed;
    default:
      return 0;
  }
}

const heroOf = (state: BattleState, colour: number): HeroState =>
  state.heroes.find((h) => h.colour === COLOURS[colour])!;

const mixId = (state: BattleState, input: BattleInput): MixId | undefined => mixOf(state, input)?.id;

/** Picks the input a value function likes best; ties go to the earlier input in the legal list. */
function best(state: BattleState, value: (input: BattleInput) => number): BattleInput {
  let top = legalInputs(state)[0]!;
  let topValue = -Infinity;
  for (const input of legalInputs(state)) {
    const v = value(input);
    if (v > topValue) {
      top = input;
      topValue = v;
    }
  }
  return top;
}

/** Gargolem takes the suits off at the end of this round, as the HUD's countdown shows: a suit put on now is wasted. */
const recapDue = (state: BattleState, fight: FightDef): boolean => fight.monster.gimmick === 'recap' && roundsToGimmick(fight, state.round) === 1;

/** Any legal input, uniformly: any hero, any action. The floor every other bot must beat. */
export const randomBot: Bot = {
  name: 'random',
  choose: (state, _fight, rng) => pick(legalInputs(state), rng),
};

/**
 * The safe, efficient player: heals anyone at 10 HP or less, morphs whoever it
 * can, fills the meter with unmorphed heroes, then takes the most damage per
 * turn. The bot whose wins should score little.
 */
export const greedyBot: Bot = {
  name: 'greedy',
  choose(state, fight, rng) {
    if (onGrid(state)) return chooseOnGrid(state, fight, greedyTaste, rng);
    const value = (i: BattleInput): number => {
      const me = heroOf(state, i.hero);
      switch (i.act) {
        case 'finale':
          return 1000;
        case 'heal': {
          const target = heroOf(state, i.target);
          return target.hp <= 10 ? 100 - target.hp + (me.morphed ? 0 : 1) : -1;
        }
        case 'morph':
          return recapDue(state, fight) ? -1 : 60;
        case 'mix': {
          const perTurn = mixDamage(state, mixId(state, i)!) / 2;
          return perTurn > strikeAvg(true) ? 20 + perTurn : -1;
        }
        case 'strike':
          return me.morphed ? 20 + strikeAvg(true) : strikeAvg(false);
        case 'play':
          return me.morphed ? 0 : 5;
        case 'distract':
          return 0;
        case 'move':
        case 'guard':
        case 'throw':
        case 'watch':
        case 'shoot':
        case 'cover':
          return -1;
      }
    };
    return [best(state, value), rng];
  },
};

/** What a mix is worth to the showboat beyond its damage: the ratings it pays and the trouble it saves. */
function mixShowValue(state: BattleState, id: MixId): number {
  let v = isRerun(state, id) ? RATINGS.mix >> 1 : RATINGS.mix;
  if (!state.mixesUsed.includes(id) && !onReel(state, id)) v += RATINGS.newMix;
  // Loopwyrm: a fresh mix since its last clip boos the clip off (R6).
  if (state.freshMixes && !onReel(state, id) && state.freshMixes.length === 0) v += RERUN.booRatings;
  const hurt = state.heroes.filter((h) => !h.down && h.hp * 2 < h.maxHp).length;
  const unmorphed = state.heroes.filter((h) => !h.down && !h.morphed).length;
  if (id === 'coral') v += MIX.coralRatings;
  if (id === 'teal') v += hurt * 4 - 4;
  if (id === 'mint') v += state.heroes.some((h) => h.down) ? 12 : hurt * 2 - 6;
  if (id === 'lime') v += unmorphed * 3 - 3;
  return v;
}

/**
 * The showboat: morphs the heroes that open mixes it has not used yet, plays to
 * the cameras while waiting for meter, hunts new mixes, avoids reruns, poses,
 * heals only when someone is about to fall, and saves a mix (or the finale)
 * for the final blow. It weighs damage more as the round cap nears, so it
 * still wins.
 */
export const styleBot: Bot = {
  name: 'style',
  choose(state, fight, rng) {
    if (onGrid(state)) return chooseOnGrid(state, fight, styleTaste, rng);
    const standing = state.heroes.filter((h) => !h.down);
    const roundsLeft = Math.max(1, fight.maxRounds - state.round + 1);
    const needPerTurn = state.monster.hp / roundsLeft / Math.max(1, standing.length);
    const w = needPerTurn > strikeAvg(true) * 0.6 ? 2 : 0.4;
    const lowEnough = state.monster.hp <= strikeAvg(true) * 2;
    // A rerun as the final blow earns no flair, so with time in hand it waits a round for a fresh one.
    const finishers = legalInputs(state).filter((i) => i.act === 'mix' && mixMinDamage(state, mixId(state, i)!) >= state.monster.hp);
    const waitForFresh =
      roundsLeft > 2 && finishers.length > 0 && finishers.every((i) => isRerun(state, mixId(state, i)!));
    const value = (i: BattleInput): number => {
      const me = heroOf(state, i.hero);
      switch (i.act) {
        case 'finale':
          return 1000;
        case 'mix': {
          const id = mixId(state, i)!;
          if (mixMinDamage(state, id) >= state.monster.hp) return waitForFresh ? 0 : 900;
          return (mixShowValue(state, id) + w * mixDamage(state, id)) / 2;
        }
        case 'heal': {
          const target = heroOf(state, i.target);
          return target.hp <= 6 ? 100 - target.hp : -1;
        }
        case 'morph': {
          const opens = state.heroes.filter(
            (h) => h.morphed && !h.down && !state.mixesUsed.includes(mixFor(suitOf(heroOf(state, i.hero)), suitOf(h)).id),
          ).length;
          return recapDue(state, fight) ? -1 : 60 + 5 * opens;
        }
        case 'play':
          return me.morphed ? (lowEnough && !waitForFresh ? -1 : RATINGS.pose) : RATINGS.play + 3;
        case 'strike':
          return waitForFresh ? RATINGS.strike : RATINGS.strike + w * strikeAvg(me.morphed);
        case 'distract':
          return RATINGS.distract;
        case 'move':
        case 'guard':
        case 'throw':
        case 'watch':
        case 'shoot':
        case 'cover':
          return -1;
      }
    };
    return [best(state, value), rng];
  },
};

export const BOTS: readonly Bot[] = [randomBot, greedyBot, styleBot];

export interface BotRun {
  won: boolean;
  rounds: number;
  inputs: BattleInput[];
  /** How many times the monster attacked. */
  monsterAttacks: number;
  score: number;
  ratings: number;
  /** Estimated play time; see secondsFor. */
  minutes: number;
}

/**
 * The time model, from the owner's own playtest (R29, 5 Dec: medians off the R3.9 stopwatch in Settings): a hero's
 * input takes 3.5 s to choose (75 samples) and a Colossus move 2.2 s (18); what it did plays out in 0.9 s (56), or in
 * 1.9 s when the monster hits back in the same beat (37). A move on the board is an input like any other (the
 * stopwatch files it under choosing a hero move). It replaces the 29 Nov guess of 4 s to choose, 3 s to play out and
 * 1.5 + 3 s a monster attack, which ran every length about 1.7 times long.
 */
export const SECONDS_PER_INPUT = 3.5;
export const SECONDS_PER_GIANT_INPUT = 2.2;
export const SECONDS_PLAYBACK = 0.9;
export const SECONDS_PLAYBACK_MONSTER = 1.9;

/** As the stopwatch files a beat: the monster hit back while it played out. */
export const monsterBeat = (events: readonly { e: string }[]): boolean => events.some((e) => e.e === 'monster-hit' || e.e === 'giant-hit');

/**
 * The monster attacks a list of events shows, one playback each: every hit off
 * the board, every squad attack, and on the board one per shown aim that
 * landed (R8.10: its hits play at once).
 */
export function attacksIn(events: readonly BattleEvent[]): number {
  const aims = new Set<number>();
  let n = 0;
  for (const e of events) {
    if (e.e === 'squad-attack') n += 1;
    else if (e.e === 'monster-hit') {
      if (e.aim === undefined) n += 1;
      else aims.add(e.aim);
    }
  }
  return n + aims.size;
}

/** Seconds of play: every input chosen and played out, the beats where the monster hit back playing out longer. */
export function secondsFor(inputs: number, monsterBeats: number, kind: 'battle' | 'giant' = 'battle'): number {
  return inputs * ((kind === 'giant' ? SECONDS_PER_GIANT_INPUT : SECONDS_PER_INPUT) + SECONDS_PLAYBACK) + monsterBeats * (SECONDS_PLAYBACK_MONSTER - SECONDS_PLAYBACK);
}

/**
 * The owner's length rule (29 Nov: the Pilot's two-hero fight about 2 minutes, every further hero +90 s), restated
 * at the owner's measured pace (R29, 5 Dec, fights kept as played): the same fights run about a minute and a half
 * for two heroes and 45 s more for every further hero. An estimate, not a lock.
 */
export function targetMinutes(fight: FightDef): number {
  return 1.5 + 0.75 * (fight.heroes.length - 2);
}

export function runBot(fight: FightDef, bot: Bot, seed: number): BotRun {
  const rules = battleRules(fight);
  let state = rules.init(seed);
  let rng = seedRng((seed ^ 0xb075) >>> 0);
  const inputs: BattleInput[] = [];
  let monsterAttacks = 0;
  let monsterBeats = 0;
  while (!rules.isOver(state)) {
    let input: BattleInput;
    [input, rng] = bot.choose(state, fight, rng);
    inputs.push(input);
    state = rules.step(state, input);
    monsterAttacks += attacksIn(state.events);
    if (monsterBeat(state.events)) monsterBeats += 1;
  }
  return {
    won: state.outcome === 'won',
    rounds: state.round,
    inputs,
    monsterAttacks,
    score: rules.score(state),
    ratings: state.ratings,
    minutes: secondsFor(inputs.length, monsterBeats) / 60,
  };
}

export interface BotReport {
  fight: string;
  bot: string;
  runs: number;
  winRate: number;
  rounds: Spread;
  minutes: Spread;
  /** Estimated minutes of the runs it won. */
  winMinutes: Spread;
  /** Over all runs, losses scoring 0. */
  score: Spread;
}

export interface Spread {
  min: number;
  p25: number;
  median: number;
  p75: number;
  max: number;
  mean: number;
}

export function spread(values: readonly number[]): Spread {
  const v = [...values].sort((a, b) => a - b);
  const at = (q: number) => v[Math.min(v.length - 1, Math.floor(q * v.length))] ?? 0;
  const mean = v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0;
  return { min: v[0] ?? 0, p25: at(0.25), median: at(0.5), p75: at(0.75), max: v[v.length - 1] ?? 0, mean };
}

export function playtest(fight: FightDef, bot: Bot, seeds: number, from = 1): BotReport {
  const runs = Array.from({ length: seeds }, (_, i) => runBot(fight, bot, from + i));
  return {
    fight: fight.id,
    bot: bot.name,
    runs: runs.length,
    winRate: runs.filter((r) => r.won).length / runs.length,
    rounds: spread(runs.map((r) => r.rounds)),
    minutes: spread(runs.map((r) => r.minutes)),
    winMinutes: spread(runs.filter((r) => r.won).map((r) => r.minutes)),
    score: spread(runs.map((r) => r.score)),
  };
}
