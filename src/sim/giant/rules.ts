import { IllegalInput, type Rules } from '../core';
import { nextInt, seedRng } from '../rng';
import { GIANT_RATINGS, GIANT_VERSION, KNOCK_THROUGH } from './tuning';
import { LOADOUTS, isLoadout, titanFor } from '../garage/parts';
import { isForm } from '../garage/forms';
import { AUDIENCE_FLAIR_BONUS } from '../battle/tuning';
import type { FitInput, GiantAction, GiantDef, GiantEvent, GiantInput, GiantRatingReason, GiantState } from './types';

export const GIANT_ACTIONS: readonly GiantAction[] = ['punch', 'guard', 'charge', 'finisher'];

export function giantRules(def: GiantDef): Rules<GiantState, GiantInput> {
  return {
    id: `giant-${def.id}`,
    version: GIANT_VERSION,
    init: (seed) => initGiant(def, seed),
    step: (state, input) => stepGiant(def, state, input),
    isOver: (state) => state.outcome !== 'ongoing',
    score: (state) => (state.outcome === 'won' ? state.ratings : 0),
  };
}

export function initGiant(def: GiantDef, seed: number): GiantState {
  const s: GiantState = {
    giant: def.id,
    round: 1,
    titan: { hp: def.titan.hp, maxHp: def.titan.hp, charged: false },
    monster: { hp: def.monster.hp, maxHp: def.monster.hp },
    building: { hp: def.building.hp, maxHp: def.building.hp },
    aim: 'titan',
    finisherUsed: false,
    ratings: 0,
    cityDamage: 0,
    outcome: 'ongoing',
    events: [],
    rng: seedRng(seed),
  };
  rollAim(def, s);
  return s;
}

/** R5: whether a Garage giant is waiting for its parts. */
export const needsFit = (def: GiantDef, s: GiantState): boolean => def.garage === true && s.loadout === undefined && s.outcome === 'ongoing';

/** The fight as it is being played: a Garage giant with its fitted Colossus, any other giant as written. */
export const giantDefFor = (def: GiantDef, s: GiantState): GiantDef => (def.garage && s.loadout !== undefined ? titanFor(def, s.loadout, s.form) : def);

export const isFit = (input: GiantInput): input is FitInput => input.titan === 'fit';

/** Whether the one-use finisher is open: the Colossus is low enough and has not used it. */
export function finisherOpen(def: GiantDef, s: GiantState): boolean {
  if (needsFit(def, s)) return false;
  return !s.finisherUsed && s.titan.hp * 100 <= s.titan.maxHp * giantDefFor(def, s).finisherBelowPct;
}

/** Every input the player may make now: in a Garage giant, first every loadout; then the moves. */
export function giantInputs(def: GiantDef, s: GiantState): GiantInput[] {
  if (s.outcome !== 'ongoing') return [];
  if (needsFit(def, s)) {
    const loadouts = Array.from({ length: LOADOUTS }, (_, loadout) => loadout);
    if (!def.forms?.length) return loadouts.map((loadout): GiantInput => ({ titan: 'fit', loadout }));
    return def.forms.flatMap((form) => loadouts.map((loadout): GiantInput => ({ titan: 'fit', loadout, form })));
  }
  const out: GiantInput[] = [{ titan: 'punch' }, { titan: 'guard' }];
  if (!s.titan.charged) out.push({ titan: 'charge' });
  if (finisherOpen(def, s)) out.push({ titan: 'finisher' });
  return out;
}

function stepGiant(written: GiantDef, prev: GiantState, input: GiantInput): GiantState {
  if (prev.outcome !== 'ongoing') throw new IllegalInput('the giant fight is over');
  if (typeof input !== 'object' || input === null) throw new IllegalInput(`input is not an action: ${String(input)}`);
  if (isFit(input)) return fit(written, prev, input);
  if (!giantInputs(written, prev).some((i) => i.titan === input.titan)) {
    throw new IllegalInput(`illegal giant input ${JSON.stringify(input)} in round ${prev.round}`);
  }
  const def = giantDefFor(written, prev);
  const s: GiantState = {
    ...prev,
    titan: { ...prev.titan },
    monster: { ...prev.monster },
    building: { ...prev.building },
    events: [],
  };
  let guarding = false;
  let finalBlow: 'punch' | 'finisher' = 'punch';
  switch (input.titan) {
    case 'punch': {
      const charged = s.titan.charged;
      const times = charged ? (def.titan.chargedTimes ?? 2) : 1;
      // R10: the Sky Form punches twice, each at three fifths.
      const dmg = def.titan.twin
        ? (((roll(s, def.titan.punch[0], def.titan.punch[1]) * 3) / 5) | 0) * times + (((roll(s, def.titan.punch[0], def.titan.punch[1]) * 3) / 5) | 0) * times
        : roll(s, def.titan.punch[0], def.titan.punch[1]) * times;
      s.titan.charged = false;
      hit(s, dmg);
      s.events.push({ e: 'punch', dmg, charged });
      rate(s, charged ? GIANT_RATINGS.charged : GIANT_RATINGS.punch, charged ? 'charged' : 'punch');
      if (charged && def.titan.knockThrough && !s.knocked && s.monster.hp > 0) {
        s.knocked = true;
        hit(s, KNOCK_THROUGH.dmg);
        s.cityDamage += KNOCK_THROUGH.city;
        s.events.push({ e: 'knock-through', dmg: KNOCK_THROUGH.dmg, city: KNOCK_THROUGH.city });
        rate(s, GIANT_RATINGS.smash, 'smash');
      }
      break;
    }
    case 'guard': {
      guarding = true;
      const shove = roll(s, def.titan.punch[0], def.titan.punch[1]);
      const dmg = def.titan.fullShove ? shove : shove >> 1;
      hit(s, dmg);
      s.events.push({ e: 'guard', dmg });
      break;
    }
    case 'charge':
      s.titan.charged = true;
      s.events.push({ e: 'charge' });
      rate(s, GIANT_RATINGS.charge, 'charge');
      break;
    case 'finisher':
      s.finisherUsed = true;
      hit(s, def.finisherDmg);
      s.events.push({ e: 'finisher', dmg: def.finisherDmg });
      rate(s, GIANT_RATINGS.finisher, 'finisher');
      finalBlow = 'finisher';
      break;
  }
  if (s.monster.hp <= 0) {
    if (finalBlow === 'finisher') rate(s, GIANT_RATINGS.flair + (def.flairBonus ?? 0) + AUDIENCE_FLAIR_BONUS * (def.audience ?? 0), 'flair');
    if (s.building.hp > 0) rate(s, GIANT_RATINGS.standing, 'standing');
    rate(s, GIANT_RATINGS.win, 'win');
    s.outcome = 'won';
    s.events.push({ e: 'won' });
    return s;
  }
  if (guarding) {
    const saved = s.aim === 'building' && s.building.hp > 0;
    rate(s, saved ? GIANT_RATINGS.save : GIANT_RATINGS.guard, saved ? 'save' : 'guard');
    if (def.titan.guardCharges && !s.titan.charged) s.titan.charged = true;
  }
  monsterTurn(def, s, guarding);
  if (s.outcome !== 'ongoing') return s;
  if (s.round >= def.maxRounds) {
    s.outcome = 'lost';
    s.events.push({ e: 'lost', why: 'feed-cut' });
    return s;
  }
  s.round += 1;
  s.events.push({ e: 'round', round: s.round });
  rollAim(def, s);
  return s;
}

/** The monster strikes where it aimed. A guarding Colossus steps in front and takes the hit at half. */
function monsterTurn(def: GiantDef, s: GiantState, guarding: boolean): void {
  const dmg = roll(s, def.monster.hit[0], def.monster.hit[1]);
  if (guarding || s.aim === 'titan' || s.building.hp <= 0) {
    const raw = def.titan.frail ? dmg + (dmg >> 2) : dmg;
    const d = guarding ? raw >> (def.titan.guardShift ?? 1) : raw;
    s.titan.hp = Math.max(0, s.titan.hp - d);
    s.events.push({ e: 'giant-hit', target: 'titan', dmg: d, guarded: guarding });
    if (s.titan.hp <= 0) {
      s.outcome = 'lost';
      s.events.push({ e: 'lost', why: 'titan-down' });
    }
    return;
  }
  if ((def.titan.domes ?? 0) > (s.domed ?? 0)) {
    s.domed = (s.domed ?? 0) + 1;
    s.events.push({ e: 'domes', held: dmg });
    return;
  }
  const held = def.titan.brace ? dmg - (dmg >> 1) : 0;
  if (held) s.events.push({ e: 'brace', held });
  const d = Math.min(dmg - held, s.building.hp);
  s.building.hp -= d;
  s.cityDamage += d;
  s.events.push({ e: 'giant-hit', target: 'building', dmg: d, guarded: false });
  if (s.building.hp <= 0) {
    s.events.push({ e: 'building-falls' });
    const loss = Math.min(s.ratings, GIANT_RATINGS.collapse);
    s.ratings -= loss;
    s.events.push({ e: 'ratings', amount: -loss, why: 'collapse' });
  }
}

/** R5: the parts go on before the first move; the Colossus stands up with their HP. No round passes. */
function fit(def: GiantDef, prev: GiantState, input: FitInput): GiantState {
  if (!needsFit(def, prev)) throw new IllegalInput(def.garage ? 'the parts are already fitted' : 'this Colossus has no Garage');
  if (!isLoadout(input.loadout)) throw new IllegalInput(`no loadout ${JSON.stringify(input.loadout)}`);
  if (input.form !== undefined && (!isForm(input.form) || !def.forms?.includes(input.form))) throw new IllegalInput(`no form ${JSON.stringify(input.form)} in this fight`);
  const form = def.forms?.length ? (input.form ?? def.forms[0]!) : undefined;
  const built = titanFor(def, input.loadout, form);
  const s: GiantState = { ...prev, titan: { ...prev.titan, hp: built.titan.hp, maxHp: built.titan.hp }, loadout: input.loadout, events: [] };
  if (form !== undefined) s.form = form;
  s.events.push(form === undefined ? { e: 'fit', loadout: input.loadout, hp: built.titan.hp } : { e: 'fit', loadout: input.loadout, hp: built.titan.hp, form });
  return s;
}

function rollAim(def: GiantDef, s: GiantState): void {
  let aim: 'titan' | 'building' = 'titan';
  if (s.building.hp > 0) {
    const [q, rng] = nextInt(s.rng, 4);
    s.rng = rng;
    if (q < def.buildingAimQuarters) aim = 'building';
  }
  s.aim = aim;
  s.events.push({ e: 'aim', target: aim });
}

function hit(s: GiantState, dmg: number): void {
  s.monster.hp = Math.max(0, s.monster.hp - dmg);
}

function rate(s: GiantState, amount: number, why: GiantRatingReason): void {
  s.ratings += amount;
  s.events.push({ e: 'ratings', amount, why });
}

function roll(s: GiantState, lo: number, hi: number): number {
  const [v, rng] = nextInt(s.rng, hi - lo + 1);
  s.rng = rng;
  return lo + v;
}

export type { GiantEvent };
