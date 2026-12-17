import { nextInt, seedRng, type RngState } from '../sim/rng';
import { CARDS, giantCards, giantDefFor, giantInputs, giantRules, isFit, needsFit, type GiantAction, type GiantDef, type GiantInput, type GiantKit, type GiantState, type Timing } from '../sim/giant';
import { LOADOUTS, formIndex, loadoutFromIds, type FormId } from '../sim/garage';
import { monsterBeat, secondsFor, spread, type Spread } from './bots';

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
export const SHOWY_LOADOUT = loadoutFromIds({ arms: 'wrecking-arm', body: 'bounce-core', rig: 'spotlight' });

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
    const [k, r1] = nextInt(rng, legal.length);
    const [t, r2] = nextInt(r1, 3);
    return [press((legal[k] as { titan: GiantAction }).titan, t as Timing), r2];
  },
};

/** A card as a share code keeps it: a clean press carries no timing (R59). */
const press = (titan: GiantAction, timing: Timing): GiantInput => (timing === 1 ? { titan } : { titan, timing });

const play = (cards: readonly GiantAction[], ...wants: GiantAction[]): GiantAction | undefined => wants.find((w) => cards.includes(w));

/** Safe and efficient (R59): clean presses, the hardest hit in hand, blocks a blow it cannot dodge, the super as soon as it opens. Ignores the building. Fits the toughest parts. */
export const greedyGiant: GiantBot = {
  name: 'greedy',
  fit: (_def, rng) => [SAFE_LOADOUT, rng],
  form: (def) => likedForm(def, ['ground-knight', 'sky-form']),
  choose(state, def, rng) {
    const cards = giantCards(def, state);
    const pick =
      play(cards, 'finisher') ??
      (state.lane !== 'building' && state.titan.hp <= def.monster.hit[1] * 2 ? play(cards, 'guard') : undefined) ??
      play(cards, 'driver', 'punch', 'flurry', 'sweep', 'jab', 'guard') ??
      cards[0]!;
    return [{ titan: pick }, rng];
  },
};

/** Plays for the cameras (R59): mostly perfect presses, covers the building, parries, hops low blows, varies its limbs and saves the super for the final blow. */
export const styleGiant: GiantBot = {
  name: 'style',
  fit: (_def, rng) => [SHOWY_LOADOUT, rng],
  form: (def) => likedForm(def, ['guardian', 'ground-knight', 'siege-shell']),
  choose(state, def, rng) {
    const [roll, next] = nextInt(rng, 10);
    const timing: Timing = roll < 7 ? 2 : 1;
    const cards = giantCards(def, state);
    const maxHit = def.monster.hit[1];
    if (cards.includes('finisher') && (def.finisherDmg * 2 >= state.monster.hp || state.titan.hp <= maxHit)) return [press('finisher', timing), next];
    const domed = (def.titan.domes ?? 0) > (state.domed ?? 0);
    const exposed = !domed && (def.titan.brace ? state.building.hp <= maxHit - (maxHit >> 1) : true);
    const heavy = play(cards, 'driver', 'punch');
    if (state.lane === 'building' && state.building.hp > 0 && timing === 2 && heavy) return [press(heavy, timing), next];
    if (state.lane === 'low' && timing === 2 && cards.includes('sweep')) return [press('sweep', timing), next];
    // Covers while the clock allows: with too few beats left to fell the monster, it swings instead.
    const hi = def.titan.punch[1];
    const clock = (def.maxRounds - state.round) * (hi + 2) >= state.monster.hp;
    if (state.lane === 'building' && state.building.hp > 0 && exposed && clock && cards.includes('cover') && state.titan.hp > maxHit * 1.25) return [press('cover', timing), next];
    if (state.lane === 'low' && cards.includes('hop') && !cards.includes('finisher')) return [press('hop', timing), next];
    if (state.back >= 2 && cards.includes('driver')) return [press('driver', timing), next];
    if (state.back >= 3 && cards.includes('step')) return [press('step', timing), next];
    if (state.titan.charged && cards.includes('punch')) return [press('punch', timing), next];
    if (state.lane === 'high' && cards.includes('guard') && !state.titan.charged && timing === 2) return [press('guard', timing), next];
    const fresh = (['driver', 'punch', 'flurry', 'sweep', 'jab'] as const).filter((c) => cards.includes(c));
    const pick = fresh.find((c: GiantAction) => CARDS[c].limb !== state.last) ?? fresh[0] ?? cards[0]!;
    return [press(pick, timing), next];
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

export function runGiantBot(def: GiantDef, bot: GiantBot, seed: number, kit?: GiantKit): GiantRun {
  const rules = giantRules(def, kit);
  let state = rules.init(seed);
  let rng = seedRng((seed ^ 0x6147) >>> 0);
  const inputs: GiantInput[] = [];
  let monsterAttacks = 0;
  let monsterBeats = 0;
  while (!rules.isOver(state)) {
    let input: GiantInput;
    [input, rng] = chooseGiant(bot, state, def, rng);
    inputs.push(input);
    state = rules.step(state, input);
    monsterAttacks += state.events.filter((e) => e.e === 'giant-hit').length;
    if (!isFit(input) && monsterBeat(state.events)) monsterBeats += 1;
  }
  return {
    won: state.outcome === 'won',
    rounds: state.round,
    inputs,
    score: rules.score(state),
    standing: state.building.hp > 0,
    monsterAttacks,
    minutes: secondsFor(inputs.filter((i) => !isFit(i)).length, monsterBeats, 'giant') / 60,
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
