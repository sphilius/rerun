import { CARDS, earned, finisherOpen, giantCards, giantDefFor, limbsOf, superAt, type GiantAction, type GiantDef, type GiantState, type Limb, type Timing } from '../../sim/giant';

/**
 * R59: the timed-card kaiju fight on screen. The hand shows every card the robot could ever play, in limb order,
 * each with its pilot and a fixed key, so a card is always in the same place: ready, resting (its limb cooling down),
 * locked (the episode has not earned it yet, and what earns it), or dead (its pilot is not aboard). Playing a card
 * starts the timing ring; the press on the ring gives the timing (sloppy, clean or perfect) the share code keeps.
 */

/** Limb order on screen, left to right: Dolly's arm, Leon's arm, Ingrid's legs, Marco's torso, Keisha's wings. */
export const LIMB_ORDER: readonly Limb[] = ['larm', 'rarm', 'legs', 'torso', 'wings'];

export const LIMB_PILOT: Readonly<Record<Limb, { pilot: string; mech: string; part: string }>> = {
  larm: { pilot: 'Dolly', mech: 'Volt Firefly', part: 'left arm' },
  rarm: { pilot: 'Leon', mech: 'Grove Weevil', part: 'right arm' },
  legs: { pilot: 'Ingrid', mech: 'Tide Whirligig', part: 'legs' },
  torso: { pilot: 'Marco', mech: 'Kiln Mantis', part: 'torso' },
  wings: { pilot: 'Keisha', mech: 'Aurora Moth', part: 'wings' },
};

/** The hand on screen, left to right: two cards per limb, in limb order. */
export const HAND_ORDER: readonly GiantAction[] = ['jab', 'flurry', 'punch', 'driver', 'sweep', 'step', 'guard', 'cover', 'hop', 'finisher'];

/** Fixed keys, two per limb, left to right on the keyboard. */
export const CARD_KEYS: Readonly<Record<GiantAction, string>> = {
  jab: '1',
  flurry: '2',
  punch: '3',
  driver: '4',
  sweep: '5',
  step: '6',
  guard: '7',
  cover: '8',
  hop: '9',
  finisher: '0',
};

export const CARD_NAMES: Readonly<Record<GiantAction, string>> = {
  jab: 'Jab',
  flurry: 'Volt Flurry',
  punch: 'Heavy',
  driver: 'Grove Driver',
  sweep: 'Sweep',
  step: 'Step up',
  guard: 'Block',
  cover: 'Cover',
  hop: 'Hop',
  finisher: 'Full Spectrum',
};

const CARD_DOES: Readonly<Record<GiantAction, string>> = {
  jab: 'a light hit, never rests',
  flurry: 'two quick hits',
  punch: 'the heavy; perfect on a building blow stops it',
  driver: 'a heavier lunge that wins ground back',
  sweep: 'perfect on a low blow stops it',
  step: 'one step off the building',
  guard: 'guards the robot, never the building; perfect parries',
  cover: "takes the building's blow in full, a quarter more on a heavy one",
  hop: 'clears a low blow',
  finisher: 'the super: all five pilots, once a fight',
};

const GRADE_NAMES = ['Losing viewers', 'Steady', 'Trending', 'Must-see TV'] as const;

export type CardState = 'ready' | 'resting' | 'locked' | 'dead' | 'closed';

export interface HandCard {
  card: GiantAction;
  key: string;
  name: string;
  limb: Limb;
  pilot: string;
  state: CardState;
  /** Why it cannot be played, or what it does when it can. */
  note: string;
}

/** Every card, in limb order, with whether it can be played now and why not. */
export function handView(written: GiantDef, g: GiantState): HandCard[] {
  const def = giantDefFor(written, g);
  const live = limbsOf(def, g);
  const hand = new Set(giantCards(written, g));
  return HAND_ORDER.map((card): HandCard => {
    const c = CARDS[card];
    const who = LIMB_PILOT[c.limb];
    const base = { card, key: CARD_KEYS[card], name: CARD_NAMES[card], limb: c.limb, pilot: who.pilot };
    if (hand.has(card)) return { ...base, state: 'ready', note: `${who.pilot}, ${who.part}: ${CARD_DOES[card]}` };
    if (!live.includes(c.limb)) return { ...base, state: 'dead', note: `${who.pilot} is not aboard: no ${who.part}` };
    if (!earned(g, card)) return { ...base, state: 'locked', note: `Earned with a ${GRADE_NAMES[c.grade ?? 0]} gauge in the ground fights` };
    if (g.cool[c.limb] > 0) return { ...base, state: 'resting', note: `${who.part} rests ${g.cool[c.limb]} more beat${g.cool[c.limb] === 1 ? '' : 's'}` };
    if (card === 'finisher') {
      const why = live.length < LIMB_ORDER.length ? 'needs all five pilots aboard' : finisherOpen(written, g) ? '' : `opens at ${superAt(def)} on the meter`;
      return { ...base, state: 'closed', note: `Full Spectrum ${why}`.trim() };
    }
    if (card === 'step') return { ...base, state: 'closed', note: 'Only when pushed back toward the building' };
    if (card === 'cover') return { ...base, state: 'closed', note: 'The building is down' };
    return { ...base, state: 'closed', note: CARD_DOES[card] };
  });
}

/** The lane the kaiju telegraphs, as the chip under its nameplate says it, and how to answer it. */
export function laneLine(def: GiantDef, g: GiantState): { text: string; tone: 'warn' | '' ; hint: string } {
  if (g.lane === 'building' && g.building.hp > 0) return { text: `Winding up at ${def.building.name}!`, tone: 'warn', hint: 'Cover it (the robot takes the blow), or a perfect heavy stops it cold.' };
  if (g.lane === 'low') return { text: 'Low blow coming', tone: '', hint: 'Hop it, a perfect sweep stops it, or block.' };
  return { text: 'High blow coming', tone: '', hint: 'Block it (perfect parries), or trade blows.' };
}

/** How far the robot has been pushed toward the building: 0 is centre stage, 3 is cornered. */
export const cornerLine = (g: GiantState): string | null => (g.back <= 0 ? null : g.back >= 3 ? 'Cornered: blows shake the building' : `Pushed back ${g.back}/3`);

/**
 * The timing ring: one sweep of the pointer from 0 to 1. The gold heart of the ring is perfect, the band around it
 * clean, the rest sloppy; a ring left to run out is sloppy.
 */
export const RING = { perfectHalf: 0.08, cleanHalf: 0.24, centre: 0.62, ms: 1100 } as const;

export function ringTiming(at: number): Timing {
  if (!(at >= 0 && at <= 1)) return 0;
  const off = Math.abs(at - RING.centre);
  return off <= RING.perfectHalf ? 2 : off <= RING.cleanHalf ? 1 : 0;
}

export const TIMING_NAMES = ['Sloppy', 'Clean', 'Perfect'] as const;
