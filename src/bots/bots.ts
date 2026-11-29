import { nextInt, seedRng, type RngState } from '../sim/rng';
import {
  FIGHTS,
  MIX,
  RATINGS,
  TUNING,
  battleRules,
  colourIndex,
  currentHero,
  isRerun,
  legalInputs,
  mixFor,
  type BattleInput,
  type BattleState,
  type FightDef,
  type MixId,
} from '../sim/battle';

/**
 * Headless players for balance checks. A bot sees only what a player sees (the
 * state, never the rolls to come) and draws its own choices from its own seeded
 * generator, so a bot run reproduces exactly.
 */
export interface Bot {
  name: string;
  choose(state: BattleState, rng: RngState): [BattleInput, RngState];
}

const pick = <T>(items: readonly T[], rng: RngState): [T, RngState] => {
  const [k, next] = nextInt(rng, items.length);
  return [items[k]!, next];
};

const strikeAvg = (morphed: boolean) => {
  const [lo, hi] = morphed ? TUNING.strikeMorphed : TUNING.strikeUnmorphed;
  return (lo + hi) / 2;
};

/** Expected damage of a mix this turn (burn counted in full), as a player would reckon it from the move list. */
function mixDamage(state: BattleState, id: MixId): number {
  const avg = (r: readonly [number, number]) => (r[0] + r[1]) / 2;
  switch (id) {
    case 'violet':
      return avg(MIX.violetHit);
    case 'sunburst':
      return avg(MIX.sunburstHit) + MIX.sunburstBurn * MIX.sunburstRounds;
    case 'amber':
      return avg(MIX.amberHit);
    case 'ruby':
      return MIX.rubyBase + MIX.rubyPerMix * (state.mixesUsed.length + (state.mixesUsed.includes('ruby') ? 0 : 1));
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
      return (MIX.rubyBase + MIX.rubyPerMix * (state.mixesUsed.length + (state.mixesUsed.includes('ruby') ? 0 : 1))) * exposed;
    default:
      return 0;
  }
}

const mixOf = (state: BattleState, input: BattleInput): MixId | undefined => {
  if (input.act !== 'mix') return undefined;
  const me = state.heroes[currentHero(state)]!;
  return mixFor(colourIndex(me), input.partner).id;
};

function lowestHurt(state: BattleState, below: number): number | undefined {
  const hurt = state.heroes.filter((h) => !h.down && h.hp <= below).sort((a, b) => a.hp - b.hp)[0];
  return hurt ? colourIndex(hurt) : undefined;
}

/** Any legal input, uniformly. The floor every other bot must beat. */
export const randomBot: Bot = {
  name: 'random',
  choose: (state, rng) => pick(legalInputs(state), rng),
};

/**
 * The safe, efficient player: heals anyone in danger, morphs as soon as it can
 * (playing to the cameras only to fill the meter for that), then takes the
 * most damage per turn. The bot whose wins should score little.
 */
export const greedyBot: Bot = {
  name: 'greedy',
  choose(state, rng) {
    const legal = legalInputs(state);
    const has = (act: BattleInput['act']) => legal.find((i) => i.act === act);
    const me = state.heroes[currentHero(state)]!;
    const finale = has('finale');
    if (finale) return [finale, rng];
    const hurt = lowestHurt(state, 10);
    if (hurt !== undefined && legal.some((i) => i.act === 'heal' && i.target === hurt)) {
      return [{ act: 'heal', target: hurt }, rng];
    }
    if (!me.morphed) return [has('morph') ?? { act: 'play' }, rng];
    let best: BattleInput = { act: 'strike' };
    let bestPerTurn = strikeAvg(true);
    for (const i of legal) {
      const id = mixOf(state, i);
      if (!id) continue;
      const perTurn = mixDamage(state, id) / 2;
      if (perTurn > bestPerTurn) {
        best = i;
        bestPerTurn = perTurn;
      }
    }
    return [best, rng];
  },
};

/** What a mix is worth to the showboat beyond its damage: the ratings it pays and the trouble it saves. */
function mixShowValue(state: BattleState, id: MixId): number {
  let v = isRerun(state, id) ? RATINGS.mix >> 1 : RATINGS.mix;
  if (!state.mixesUsed.includes(id)) v += RATINGS.newMix;
  const hurt = state.heroes.filter((h) => !h.down && h.hp * 2 < h.maxHp).length;
  const unmorphed = state.heroes.filter((h) => !h.down && !h.morphed).length;
  if (id === 'coral') v += MIX.coralRatings;
  if (id === 'teal') v += hurt * 4 - 4;
  if (id === 'mint') v += state.heroes.some((h) => h.down) ? 12 : hurt * 2 - 6;
  if (id === 'lime') v += unmorphed * 3 - 3;
  return v;
}

/**
 * The showboat: morphs early, plays to the cameras while waiting for meter,
 * hunts for mixes it has not used yet, avoids straight reruns, keeps rounds
 * lively, heals only when someone is about to fall, and saves a mix (or the
 * finale) for the final blow. It weighs damage more as the round cap nears,
 * so it still wins.
 */
export const styleBot: Bot = {
  name: 'style',
  choose(state, rng) {
    const legal = legalInputs(state);
    const has = (act: BattleInput['act']) => legal.find((i) => i.act === act);
    const me = state.heroes[currentHero(state)]!;
    const finale = has('finale');
    if (finale) return [finale, rng];

    const mixes = legal.filter((i) => i.act === 'mix');
    const finisher = mixes.find((i) => mixMinDamage(state, mixOf(state, i)!) >= state.monster.hp);
    if (finisher) return [finisher, rng];

    const hurt = lowestHurt(state, 6);
    if (hurt !== undefined && legal.some((i) => i.act === 'heal' && i.target === hurt)) {
      return [{ act: 'heal', target: hurt }, rng];
    }
    if (!me.morphed) return [has('morph') ?? { act: 'play' }, rng];

    const roundsLeft = Math.max(1, FIGHT_ROUNDS(state) - state.round + 1);
    const needPerTurn = state.monster.hp / roundsLeft / Math.max(1, state.heroes.filter((h) => !h.down).length);
    const dmgWeight = needPerTurn > strikeAvg(true) * 0.6 ? 2 : 0.4;
    const lowEnough = state.monster.hp <= strikeAvg(true) * 2;
    let best: BattleInput = { act: 'play' };
    let bestValue = lowEnough ? -1 : RATINGS.pose;
    const consider = (input: BattleInput, value: number) => {
      if (value > bestValue) {
        best = input;
        bestValue = value;
      }
    };
    consider({ act: 'strike' }, RATINGS.strike + dmgWeight * strikeAvg(true));
    for (const i of mixes) {
      const id = mixOf(state, i)!;
      consider(i, (mixShowValue(state, id) + dmgWeight * mixDamage(state, id)) / 2);
    }
    return [best, rng];
  },
};

let roundsByFight: Record<string, number> = {};
/** The round cap of the state's fight, which the showboat watches. */
const FIGHT_ROUNDS = (state: BattleState): number => roundsByFight[state.fight] ?? 12;
export function knowFights(fights: readonly FightDef[]): void {
  roundsByFight = Object.fromEntries(fights.map((f) => [f.id, f.maxRounds]));
}

export const BOTS: readonly Bot[] = [randomBot, greedyBot, styleBot];

export interface BotRun {
  won: boolean;
  rounds: number;
  inputs: BattleInput[];
  score: number;
  ratings: number;
  /** Estimated play time: SECONDS_PER_INPUT per input plus SECONDS_PER_ROUND for each monster turn. */
  minutes: number;
}

/** Placeholders until the R3 screen gives real figures. */
export const SECONDS_PER_INPUT = 4;
export const SECONDS_PER_ROUND = 4;

export function runBot(fight: FightDef, bot: Bot, seed: number): BotRun {
  knowFights([...Object.values(FIGHTS), fight]);
  const rules = battleRules(fight);
  let state = rules.init(seed);
  let rng = seedRng((seed ^ 0xb075) >>> 0);
  const inputs: BattleInput[] = [];
  while (!rules.isOver(state)) {
    let input: BattleInput;
    [input, rng] = bot.choose(state, rng);
    inputs.push(input);
    state = rules.step(state, input);
  }
  return {
    won: state.outcome === 'won',
    rounds: state.round,
    inputs,
    score: rules.score(state),
    ratings: state.ratings,
    minutes: (inputs.length * SECONDS_PER_INPUT + state.round * SECONDS_PER_ROUND) / 60,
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
