import { nextInt, seedRng, type RngState } from '../sim/rng';
import { finisherOpen, giantDefFor, giantInputs, giantRules, isFit, needsFit, type GiantDef, type GiantInput, type GiantState } from '../sim/giant';
import { LOADOUTS, formIndex, loadoutFromIds, type FormId } from '../sim/garage';
import { SECONDS_PER_INPUT, SECONDS_PER_MONSTER_INPUT, SECONDS_PLAYBACK, spread, type Spread } from './bots';

/**
 * A headless player for the giant fight. Its randomness comes from its own
 * seeded stream, so runs reproduce. `choose` sees the fight as played (the
 * fitted Colossus); `fit` picks the Garage's parts for a Garage giant (R5).
 */
export interface GiantBot {
  name: string;
  choose(state: GiantState, def: GiantDef, rng: RngState): [GiantInput, RngState];
  fit(def: GiantDef, rng: RngState): [number, RngState];
  /** R10: the form it locks the mechs into, where the fight offers forms; absent or undefined is the fight's default. */
  form?(def: GiantDef): number | undefined;
}

/** R10: the first of `likes` that the fight offers, else its default. */
export function likedForm(def: GiantDef, likes: readonly FormId[]): number | undefined {
  if (!def.forms?.length) return undefined;
  return likes.map(formIndex).find((k) => def.forms!.includes(k)) ?? def.forms[0]!;
}

/** R5 loadouts (src/sim/garage): what each kind of player fits. */
export const SAFE_LOADOUT = loadoutFromIds({ arms: 'steel-fist', body: 'steel-frame', rig: 'foam-sword' });
export const SHOWY_LOADOUT = loadoutFromIds({ arms: 'wrecking-arm', body: 'steel-frame', rig: 'spotlight' });

/** The bot's next input in any giant fight: the parts first in a Garage giant, then its moves against the fitted Colossus. */
export function chooseGiant(bot: GiantBot, state: GiantState, def: GiantDef, rng: RngState): [GiantInput, RngState] {
  if (needsFit(def, state)) {
    const [loadout, next] = bot.fit(def, rng);
    const form = bot.form?.(def);
    return [form === undefined ? { titan: 'fit', loadout } : { titan: 'fit', loadout, form }, next];
  }
  return bot.choose(state, giantDefFor(def, state), rng);
}

export const randomGiant: GiantBot = {
  name: 'random',
  fit: (_def, rng) => nextInt(rng, LOADOUTS),
  choose(state, def, rng) {
    const legal = giantInputs(def, state);
    const [k, next] = nextInt(rng, legal.length);
    return [legal[k]!, next];
  },
};

/** Safe and efficient: the most damage every round, the finisher as soon as it opens. Ignores the building. Fits the toughest parts. */
export const greedyGiant: GiantBot = {
  name: 'greedy',
  fit: (_def, rng) => [SAFE_LOADOUT, rng],
  form: (def) => likedForm(def, ['sky-form', 'ground-knight']),
  choose(state, def, rng) {
    if (finisherOpen(def, state)) return [{ titan: 'finisher' }, rng];
    return [{ titan: 'punch' }, rng];
  },
};

/** Plays for the cameras, and fits the showiest parts it can stand up in: guards the building when it is aimed at, charges for the big punch, saves the finisher for the final blow unless the Colossus is about to fall. */
export const styleGiant: GiantBot = {
  name: 'style',
  fit: (_def, rng) => [SHOWY_LOADOUT, rng],
  form: (def) => likedForm(def, ['guardian', 'siege-shell']),
  choose(state, def, rng) {
    const maxHit = def.monster.hit[1];
    if (finisherOpen(def, state) && (def.finisherDmg >= state.monster.hp || state.titan.hp <= maxHit)) {
      return [{ titan: 'finisher' }, rng];
    }
    // A braced building can take a blow at half; guard it only when that half could bring it down.
    // R10: while the Guardian's domes hold, they take the blow at the building, and the Colossus can swing.
    const domed = (def.titan.domes ?? 0) > (state.domed ?? 0);
    const exposed = domed ? false : def.titan.brace ? state.building.hp <= maxHit - (maxHit >> 1) : true;
    if (state.aim === 'building' && state.building.hp > 0 && exposed) return [{ titan: 'guard' }, rng];
    if (state.titan.charged) return [{ titan: 'punch' }, rng];
    // A bounce core charges on a guard, which blocks too.
    if (state.monster.hp > def.titan.punch[1] * 2) return [{ titan: def.titan.guardCharges ? 'guard' : 'charge' }, rng];
    return [{ titan: 'punch' }, rng];
  },
};

export const GIANT_BOTS: readonly GiantBot[] = [randomGiant, greedyGiant, styleGiant];

export interface GiantRun {
  won: boolean;
  rounds: number;
  inputs: GiantInput[];
  score: number;
  standing: boolean;
  monsterAttacks: number;
  minutes: number;
}

export function runGiantBot(def: GiantDef, bot: GiantBot, seed: number): GiantRun {
  const rules = giantRules(def);
  let state = rules.init(seed);
  let rng = seedRng((seed ^ 0x6147) >>> 0);
  const inputs: GiantInput[] = [];
  let monsterAttacks = 0;
  while (!rules.isOver(state)) {
    let input: GiantInput;
    [input, rng] = chooseGiant(bot, state, def, rng);
    inputs.push(input);
    state = rules.step(state, input);
    monsterAttacks += state.events.filter((e) => e.e === 'giant-hit').length;
  }
  return {
    won: state.outcome === 'won',
    rounds: state.round,
    inputs,
    score: rules.score(state),
    standing: state.building.hp > 0,
    monsterAttacks,
    minutes:
      (inputs.filter((i) => !isFit(i)).length * (SECONDS_PER_INPUT + SECONDS_PLAYBACK) + monsterAttacks * (SECONDS_PER_MONSTER_INPUT + SECONDS_PLAYBACK)) / 60,
  };
}

export interface GiantReport {
  bot: string;
  winRate: number;
  standingRate: number;
  rounds: Spread;
  winMinutes: Spread;
  score: Spread;
}

export function giantPlaytest(def: GiantDef, bot: GiantBot, seeds: number, from = 1): GiantReport {
  const runs = Array.from({ length: seeds }, (_, i) => runGiantBot(def, bot, from + i));
  return {
    bot: bot.name,
    winRate: runs.filter((r) => r.won).length / runs.length,
    standingRate: runs.filter((r) => r.standing).length / runs.length,
    rounds: spread(runs.map((r) => r.rounds)),
    winMinutes: spread(runs.filter((r) => r.won).map((r) => r.minutes)),
    score: spread(runs.map((r) => r.score)),
  };
}
