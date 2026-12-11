import { IllegalInput, type Rules } from '../core';
import { nextInt, seedRng } from '../rng';
import { BUILDING_HP_PCT, CARDS, MONSTER_HP_PCT, TITAN_HP_PCT, GIANT_RATINGS, GIANT_VERSION, KNOCK_THROUGH, SPOTLIGHT_PERFECT, BOUNCE_RATING, METER_GAIN, TIMING_PCT } from './tuning';
import { LOADOUTS, isLoadout, titanFor } from '../garage/parts';
import { FORMS, isForm } from '../garage/forms';
import { AUDIENCE_FLAIR_BONUS } from '../battle/tuning';
import { LIMBS, PILOT_LIMB, type FitInput, type GiantAction, type GiantDef, type GiantEvent, type GiantInput, type GiantKit, type GiantRatingReason, type GiantState, type Lane, type Limb, type Timing } from './types';

/** Every card, in code order: a share code carries the index here (R59). */
export const GIANT_ACTIONS: readonly GiantAction[] = ['punch', 'guard', 'finisher', 'jab', 'driver', 'flurry', 'sweep', 'step', 'cover', 'hop'];

export function giantRules(def: GiantDef, kit?: GiantKit): Rules<GiantState, GiantInput> {
  return {
    id: `giant-${def.id}`,
    version: GIANT_VERSION,
    init: (seed) => initGiant(def, seed, kit),
    step: (state, input) => stepGiant(def, state, input),
    isOver: (state) => state.outcome !== 'ongoing',
    score: (state) => (state.outcome === 'won' ? state.ratings : 0),
  };
}

export function initGiant(def: GiantDef, seed: number, kit?: GiantKit): GiantState {
  const hp = titanHp(def.titan.hp, kit);
  const s: GiantState = {
    giant: def.id,
    round: 1,
    titan: { hp, maxHp: hp, charged: false },
    monster: { hp: pctOf(def.monster.hp, MONSTER_HP_PCT), maxHp: pctOf(def.monster.hp, MONSTER_HP_PCT) },
    building: { hp: pctOf(def.building.hp, BUILDING_HP_PCT), maxHp: pctOf(def.building.hp, BUILDING_HP_PCT) },
    aim: 'titan',
    lane: 'high',
    cool: { larm: 0, rarm: 0, legs: 0, torso: 0, wings: 0 },
    back: 0,
    meter: kit?.meter ?? 0,
    last: null,
    closeups: kit?.closeups ?? 0,
    lifts: kit?.lifts ?? 0,
    finisherUsed: false,
    ratings: 0,
    cityDamage: 0,
    outcome: 'ongoing',
    events: [],
    rng: seedRng(seed),
  };
  if (kit) s.kit = kit;
  rollAim(def, s);
  return s;
}

/** R59: the robot's HP in the timed-card fight: the parts' HP, scaled for the longer fight, less what downed heroes cost. */
export const titanHp = (parts: number, kit?: GiantKit): number => Math.floor((parts * TITAN_HP_PCT * (kit?.hpPct ?? 100)) / 10000);

const pctOf = (n: number, pct: number): number => Math.floor((n * pct) / 100);

/** R5: whether a Garage giant is waiting for its parts. */
export const needsFit = (def: GiantDef, s: GiantState): boolean => def.garage === true && s.loadout === undefined && s.outcome === 'ongoing';

/** The fight as it is being played: a Garage giant with its fitted Colossus, any other giant as written. */
export const giantDefFor = (def: GiantDef, s: GiantState): GiantDef => (def.garage && s.loadout !== undefined ? titanFor(def, s.loadout, s.form) : def);

export const isFit = (input: GiantInput): input is FitInput => input.titan === 'fit';

/** R59: the limbs with a pilot aboard: the form's mechs, or the foam prop's as the giant says. */
export function limbsOf(def: GiantDef, s?: GiantState): readonly Limb[] {
  const form = s?.form ?? def.form;
  if (form !== undefined) return FORMS[form]!.mechs.map((c) => PILOT_LIMB[c]!);
  return def.limbs ?? LIMBS;
}

/** R59: the meter the Full Spectrum super needs (the studio spotlight lowers it). */
export const superAt = (def: GiantDef): number => 100 - Math.max(0, def.finisherBelowPct - 40);

/** Whether the Full Spectrum super (the one-use finisher) is open: a full meter and all five pilots aboard. */
export function finisherOpen(written: GiantDef, s: GiantState): boolean {
  if (needsFit(written, s)) return false;
  const def = giantDefFor(written, s);
  return !s.finisherUsed && limbsOf(def, s).length === LIMBS.length && s.meter >= superAt(def);
}

/** R59: whether the episode earned a card: the Grove Driver from a Steady gauge, the Volt Flurry from Trending. */
export const earned = (s: GiantState, card: GiantAction): boolean => {
  const need = CARDS[card].grade;
  return need === undefined || (s.kit?.grade ?? 1) >= need;
};

/** Every card the player may play now, each at the three timings (the ring decides which). */
export function giantInputs(def: GiantDef, s: GiantState): GiantInput[] {
  if (s.outcome !== 'ongoing') return [];
  if (needsFit(def, s)) {
    const loadouts = Array.from({ length: LOADOUTS }, (_, loadout) => loadout);
    if (!def.forms?.length) return loadouts.map((loadout): GiantInput => ({ titan: 'fit', loadout }));
    return def.forms.flatMap((form) => loadouts.map((loadout): GiantInput => ({ titan: 'fit', loadout, form })));
  }
  return giantCards(def, s).map((titan) => ({ titan }));
}

/** R59: the hand: the cards that can be played now, in code order. */
export function giantCards(written: GiantDef, s: GiantState): GiantAction[] {
  if (s.outcome !== 'ongoing' || needsFit(written, s)) return [];
  const def = giantDefFor(written, s);
  const live = limbsOf(def, s);
  const hand = GIANT_ACTIONS.filter((card) => {
    const c = CARDS[card];
    if (!live.includes(c.limb) || s.cool[c.limb] > 0 || !earned(s, card)) return false;
    if (card === 'finisher') return finisherOpen(written, s);
    if (card === 'step') return s.back > 0;
    if (card === 'cover') return s.building.hp > 0;
    return true;
  });
  // A form without Marco, with every limb resting, can still brace itself: the block is never out of reach.
  return hand.length ? hand : ['guard'];
}

const isTiming = (t: unknown): t is Timing => t === 0 || t === 1 || t === 2;

function stepGiant(written: GiantDef, prev: GiantState, input: GiantInput): GiantState {
  if (prev.outcome !== 'ongoing') throw new IllegalInput('the giant fight is over');
  if (typeof input !== 'object' || input === null) throw new IllegalInput(`input is not an action: ${String(input)}`);
  if (isFit(input)) return fit(written, prev, input);
  const timing: Timing = input.timing ?? 1;
  if (!isTiming(timing) || !(input.titan in CARDS) || !giantCards(written, prev).includes(input.titan)) {
    throw new IllegalInput(`illegal giant input ${JSON.stringify(input)} in round ${prev.round}`);
  }
  const def = giantDefFor(written, prev);
  const s: GiantState = {
    ...prev,
    titan: { ...prev.titan },
    monster: { ...prev.monster },
    building: { ...prev.building },
    cool: { ...prev.cool },
    events: [],
  };
  delete s.air;
  const card = input.titan;
  const c = CARDS[card];
  for (const l of LIMBS) if (s.cool[l] > 0) s.cool[l] -= 1;
  if (limbsOf(def, s).includes(c.limb)) s.cool[c.limb] = c.cool;
  if (s.last !== null && s.last !== c.limb && card !== 'finisher') meter(s, METER_GAIN.varied);
  s.last = c.limb;
  const perfect = timing === 2;
  if (perfect && card !== 'guard' && card !== 'cover' && card !== 'hop' && card !== 'step') {
    rate(s, GIANT_RATINGS.perfect + (def.flairBonus ? SPOTLIGHT_PERFECT : 0), 'perfect');
    meter(s, METER_GAIN.perfect);
  }
  let finalBlow: 'punch' | 'finisher' = 'punch';
  let stuffed = false;
  const scale = (n: number) => Math.max(1, Math.floor((n * TIMING_PCT[timing]) / 100));
  const [lo, hi] = def.titan.punch;
  const blow = () => (def.titan.twin ? 2 * (((roll(s, lo, hi) * 3) / 5) | 0) : roll(s, lo, hi));
  switch (card) {
    case 'punch':
    case 'driver': {
      const charged = s.titan.charged;
      const times = charged ? (def.titan.chargedTimes ?? 2) : 1;
      const dmg = scale((blow() + (card === 'driver' ? 3 : 0)) * times);
      s.titan.charged = false;
      hit(s, dmg);
      s.events.push({ e: 'punch', dmg, charged, card, timing });
      rate(s, charged ? GIANT_RATINGS.charged + (def.titan.guardCharges ? BOUNCE_RATING : 0) : card === 'driver' ? GIANT_RATINGS.driver : GIANT_RATINGS.punch, charged ? 'charged' : 'punch');
      meter(s, METER_GAIN.heavy);
      if (card === 'driver' && s.back > 0) pushBack(s, -1);
      if (perfect && s.lane === 'building') stuffed = true;
      if (charged && def.titan.knockThrough && !s.knocked && s.monster.hp > 0) {
        s.knocked = true;
        hit(s, KNOCK_THROUGH.dmg);
        s.cityDamage += KNOCK_THROUGH.city;
        s.events.push({ e: 'knock-through', dmg: KNOCK_THROUGH.dmg, city: KNOCK_THROUGH.city });
        rate(s, GIANT_RATINGS.smash, 'smash');
      }
      break;
    }
    case 'jab':
    case 'flurry':
    case 'sweep': {
      const one = () => (card === 'sweep' ? ((roll(s, lo, hi) * 3) / 5) | 0 : roll(s, lo, hi) >> 1);
      const dmg = scale(card === 'flurry' ? one() + one() : one());
      hit(s, dmg);
      s.events.push({ e: 'punch', dmg, charged: false, card, timing });
      rate(s, GIANT_RATINGS[card], 'punch');
      meter(s, METER_GAIN.hit);
      if (card === 'sweep' && perfect && s.lane === 'low') stuffed = true;
      break;
    }
    case 'step':
      pushBack(s, -1);
      s.events.push({ e: 'step', to: s.back });
      break;
    case 'hop':
      s.air = true;
      s.events.push({ e: 'hop' });
      break;
    case 'cover':
      s.events.push({ e: 'cover' });
      break;
    case 'guard': {
      const shove = roll(s, lo, hi);
      const dmg = def.titan.fullShove ? shove : shove >> 1;
      hit(s, dmg);
      s.events.push({ e: 'guard', dmg, ...(perfect ? { perfect: true } : {}) });
      break;
    }
    case 'finisher': {
      s.finisherUsed = true;
      s.meter = 0;
      const dmg = def.finisherDmg * 2;
      hit(s, dmg);
      s.events.push({ e: 'finisher', dmg });
      rate(s, GIANT_RATINGS.finisher, 'finisher');
      finalBlow = 'finisher';
      break;
    }
  }
  if (s.monster.hp <= 0) {
    if (finalBlow === 'finisher') rate(s, GIANT_RATINGS.flair + (def.flairBonus ?? 0) + AUDIENCE_FLAIR_BONUS * (def.audience ?? 0), 'flair');
    if (s.building.hp > 0) rate(s, GIANT_RATINGS.standing, 'standing');
    rate(s, GIANT_RATINGS.win, 'win');
    s.outcome = 'won';
    s.events.push({ e: 'won' });
    return s;
  }
  if (stuffed) {
    // A counter that stops the blow cold winds up the next heavy, as a parry does: the drill's way to charge without Marco.
    s.titan.charged = true;
    s.events.push({ e: 'stuffed', lane: s.lane });
  } else {
    monsterTurn(def, s, card, timing);
    if (s.outcome !== 'ongoing') return s;
  }
  if (s.round >= def.maxRounds) {
    s.outcome = 'lost';
    s.events.push({ e: 'lost', why: 'feed-cut' });
    return s;
  }
  s.round += 1;
  s.events.push({ e: 'round', round: s.round });
  s.events.push({ e: 'meter', meter: s.meter });
  rollAim(def, s);
  return s;
}

/**
 * The kaiju strikes down its lane. A guard blocks the robot (a perfect one parries and charges the next heavy);
 * only a cover saves the building, by taking the blow in full (owner's rule, 9 Dec); a hop clears a low blow.
 * An unguarded blow pushes the robot back a step; cornered against the building, it shakes the building too.
 */
function monsterTurn(def: GiantDef, s: GiantState, card: GiantAction, timing: Timing): void {
  const [lo, hi] = def.monster.hit;
  const rolled = roll(s, lo, hi);
  const dmg = def.titan.frail ? rolled + (rolled >> 2) : rolled;
  const lane: Lane = s.lane === 'building' && s.building.hp <= 0 ? 'high' : s.lane;
  if (lane === 'building') {
    if (card === 'cover') {
      const d = rolled * 2 >= lo + hi ? Math.floor((dmg * 125) / 100) : dmg;
      hurtTitan(s, d, { guarded: false, covered: true, lane });
      rate(s, GIANT_RATINGS.save, 'save');
      meter(s, METER_GAIN.cover);
      if (def.titan.guardCharges && s.outcome === 'ongoing') s.titan.charged = true;
      return;
    }
    hitBuilding(def, s, rolled, false);
    return;
  }
  if (lane === 'low' && card === 'hop') {
    s.events.push({ e: 'dodged' });
    rate(s, GIANT_RATINGS.dodge, 'guard');
    return;
  }
  if (card === 'guard') {
    if (timing === 2) {
      s.titan.charged = true;
      s.events.push({ e: 'giant-hit', target: 'titan', dmg: 0, guarded: true, lane });
      rate(s, GIANT_RATINGS.parry, 'guard');
      meter(s, METER_GAIN.parry);
      if (s.closeups > 0) {
        s.closeups -= 1;
        s.events.push({ e: 'closeup' });
        rate(s, GIANT_RATINGS.parry, 'closeup');
        meter(s, METER_GAIN.closeup);
      }
      if (def.titan.guardCharges) s.titan.charged = true;
      return;
    }
    const d = timing === 0 ? dmg - (dmg >> 2) : dmg >> (def.titan.guardShift ?? 1);
    rate(s, GIANT_RATINGS.guard, 'guard');
    if (def.titan.guardCharges) s.titan.charged = true;
    hurtTitan(s, d, { guarded: true, lane });
    return;
  }
  hurtTitan(s, dmg, { guarded: false, lane });
  if (s.outcome !== 'ongoing') return;
  if (s.back >= 3) hitBuilding(def, s, rolled >> 1, true);
  else pushBack(s, 1);
}

function hurtTitan(s: GiantState, d: number, how: { guarded: boolean; covered?: boolean; lane: Lane }): void {
  s.titan.hp = Math.max(0, s.titan.hp - d);
  s.events.push({ e: 'giant-hit', target: 'titan', dmg: d, guarded: how.guarded, lane: how.lane, ...(how.covered ? { covered: true } : {}) });
  if (s.titan.hp <= 0) {
    s.outcome = 'lost';
    s.events.push({ e: 'lost', why: 'titan-down' });
  }
}

function hitBuilding(def: GiantDef, s: GiantState, dmg: number, corner: boolean): void {
  if (s.building.hp <= 0 || dmg <= 0) return;
  if (!corner && (def.titan.domes ?? 0) > (s.domed ?? 0)) {
    s.domed = (s.domed ?? 0) + 1;
    s.events.push({ e: 'domes', held: dmg });
    return;
  }
  let taken = dmg;
  if (def.titan.brace) {
    const held = taken - (taken >> 1);
    s.events.push({ e: 'brace', held });
    taken -= held;
  }
  if (!corner && s.lifts > 0) {
    s.lifts -= 1;
    const held = taken >> 1;
    s.events.push({ e: 'lift', held });
    taken -= held;
  }
  const d = Math.min(taken, s.building.hp);
  s.building.hp -= d;
  s.cityDamage += d;
  s.events.push({ e: 'giant-hit', target: 'building', dmg: d, guarded: false, lane: 'building', ...(corner ? { corner: true } : {}) });
  if (s.building.hp <= 0) {
    s.events.push({ e: 'building-falls' });
    const loss = Math.min(s.ratings, GIANT_RATINGS.collapse);
    s.ratings -= loss;
    s.events.push({ e: 'ratings', amount: -loss, why: 'collapse' });
  }
}

function pushBack(s: GiantState, by: number): void {
  const to = Math.max(0, Math.min(3, s.back + by));
  if (to === s.back) return;
  s.back = to;
  if (by > 0) s.events.push({ e: 'pushed', to });
}

/** R5: the parts go on before the first move; the Colossus stands up with their HP. No round passes. */
function fit(def: GiantDef, prev: GiantState, input: FitInput): GiantState {
  if (!needsFit(def, prev)) throw new IllegalInput(def.garage ? 'the parts are already fitted' : 'this Colossus has no Garage');
  if (!isLoadout(input.loadout)) throw new IllegalInput(`no loadout ${JSON.stringify(input.loadout)}`);
  if (input.form !== undefined && (!isForm(input.form) || !def.forms?.includes(input.form))) throw new IllegalInput(`no form ${JSON.stringify(input.form)} in this fight`);
  const form = def.forms?.length ? (input.form ?? def.forms[0]!) : undefined;
  const built = titanFor(def, input.loadout, form);
  const hp = titanHp(built.titan.hp, prev.kit);
  const s: GiantState = { ...prev, titan: { ...prev.titan, hp, maxHp: hp }, loadout: input.loadout, events: [] };
  if (form !== undefined) s.form = form;
  s.events.push(form === undefined ? { e: 'fit', loadout: input.loadout, hp } : { e: 'fit', loadout: input.loadout, hp, form });
  return s;
}

/** Picks the next blow's lane: the building some of the time while it stands, else high or low. */
function rollAim(def: GiantDef, s: GiantState): void {
  let lane: Lane = 'high';
  const [q, r1] = nextInt(s.rng, 4);
  s.rng = r1;
  if (s.building.hp > 0 && q < def.buildingAimQuarters) lane = 'building';
  else {
    const [h, r2] = nextInt(s.rng, 2);
    s.rng = r2;
    lane = h ? 'low' : 'high';
  }
  s.lane = lane;
  s.aim = lane === 'building' ? 'building' : 'titan';
  s.events.push({ e: 'aim', target: s.aim, lane });
}

function hit(s: GiantState, dmg: number): void {
  s.monster.hp = Math.max(0, s.monster.hp - dmg);
}

function meter(s: GiantState, n: number): void {
  s.meter = Math.min(100, s.meter + n);
}

function rate(s: GiantState, amount: number, why: GiantRatingReason): void {
  if (!amount) return;
  s.ratings += amount;
  s.events.push({ e: 'ratings', amount, why });
}

function roll(s: GiantState, lo: number, hi: number): number {
  const [v, rng] = nextInt(s.rng, hi - lo + 1);
  s.rng = rng;
  return lo + v;
}

export type { GiantEvent };
