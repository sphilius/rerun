import { SETS, legalInputs, type BattleState, type FightDef } from '../../sim/battle';
import type { GiantState } from '../../sim/giant';

/**
 * R20.6, the Pilot's rehearsal: the first time each thing a fight asks of the
 * player shows up, Royce walks the cast through it from the director's chair,
 * as if the night's first take were a blocking run. One tip at a time, each
 * shown once (the ids are kept in the save), never blocking a key or a click.
 * Pure: which tip, if any, a state calls for.
 */
export type TipId = 'marks' | 'red-tiles' | 'morph' | 'facing' | 'height' | 'throw' | 'pair' | 'mix' | 'colossus' | 'charge';

export interface Tip {
  id: TipId;
  text: string;
}

/** Royce's lines, in the order a first play meets them. */
export const TIPS: Record<TipId, string> = {
  marks: 'Rehearsal, people! Hit your marks: a panel in your own colour makes your hits land harder. Pick who acts, then a move.',
  'red-tiles': 'See the red tiles? That is where it swings at the end of the round. Step off them, or guard.',
  morph: 'The meter is full enough. Say the words, "Colorburst!": the suit hits harder and takes half.',
  facing: 'Mind which way it faces. Hit it from the side or from behind and you land more often, and the cameras love it.',
  height: 'Crates and scaffold are high ground. Strike from up there for a better chance to land.',
  throw: 'Standing next to a teammate? T throws them across the set, into a better spot.',
  pair: 'Two of you on set now. Both suited and close together, and you can mix your colours.',
  mix: 'There it is: a mix. Two colours in one move, your biggest hit, and a fresh one pulls the ratings up.',
  colossus: 'Now the big one. Watch the lane it telegraphs: Cover the building when it aims there (the robot takes the blow), block or hop the rest.',
  charge: 'Press a card when the ring is gold to parry or stop a blow cold: the next heavy hits twice as hard.',
};

/** The first tip this battle state calls for that has not been seen, or null. */
export function battleTip(fight: FightDef, b: BattleState, seen: ReadonlySet<TipId>): Tip | null {
  const pick = (id: TipId): Tip | null => (seen.has(id) ? null : { id, text: TIPS[id] });
  const grid = b.monster.tile !== undefined && !!fight.set;
  const inputs = legalInputs(b, fight);
  const set = fight.set ? SETS[fight.set] : undefined;
  const onBoard = b.heroes.filter((h) => !h.down && h.tile !== undefined);
  const order: Array<[TipId, boolean]> = [
    ['marks', grid],
    ['red-tiles', grid && (b.monster.aims?.length ?? 0) > 0],
    ['morph', inputs.some((i) => i.act === 'morph')],
    ['facing', grid && b.monster.id !== 'extras'],
    ['height', grid && !!set && set.heights.some((h) => h > 0) && onBoard.length > 0],
    ['throw', inputs.some((i) => i.act === 'throw')],
    ['pair', onBoard.length >= 2],
    ['mix', inputs.some((i) => i.act === 'mix')],
  ];
  for (const [id, now] of order) {
    if (!now) continue;
    const t = pick(id);
    if (t) return t;
  }
  return null;
}

/** The giant fight's tips: the Colossus first, then the charge once a punch has landed. */
export function giantTip(g: GiantState, seen: ReadonlySet<TipId>): Tip | null {
  if (!seen.has('colossus')) return { id: 'colossus', text: TIPS.colossus };
  if (!seen.has('charge') && g.round > 1) return { id: 'charge', text: TIPS.charge };
  return null;
}
