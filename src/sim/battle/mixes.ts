import type { MixId } from './types';

export interface MixDef {
  id: MixId;
  name: string;
  /** Colour indexes, lower first. */
  pair: readonly [number, number];
  hex: string;
  /** One line for the screen. */
  does: string;
}

/** Ten pairs from five colours. Names and colours are placeholders. */
export const MIXES: readonly MixDef[] = [
  { id: 'violet', name: 'Violet Lance', pair: [0, 1], hex: '#8a3ffc', does: 'the heaviest single hit' },
  { id: 'sunburst', name: 'Sunburst', pair: [0, 2], hex: '#ff8c1a', does: 'a hit, then burn for 3 rounds' },
  { id: 'amber', name: 'Amber Quake', pair: [0, 3], hex: '#b8860b', does: 'a hit, and the monster skips its next attack' },
  { id: 'ruby', name: 'Ruby Rush', pair: [0, 4], hex: '#e0115f', does: 'a hit that grows with every different mix used' },
  { id: 'seafoam', name: 'Seafoam Shield', pair: [1, 2], hex: '#5fd3b3', does: 'halves the next two attacks' },
  { id: 'teal', name: 'Teal Tide', pair: [1, 3], hex: '#1aa6a6', does: 'heals every hero' },
  { id: 'lilac', name: 'Lilac Lock', pair: [1, 4], hex: '#b48ee8', does: 'the next hit on the monster does double' },
  { id: 'lime', name: 'Lime Spark', pair: [2, 3], hex: '#a6e22e', does: 'refills the morph meter by 40' },
  { id: 'coral', name: 'Coral Confetti', pair: [2, 4], hex: '#ff7f6e', does: 'a ratings burst and a small team heal' },
  { id: 'mint', name: 'Mint Encore', pair: [3, 4], hex: '#98ff98', does: 'revives a downed hero, or fully heals one' },
];

export function mixFor(a: number, b: number): MixDef {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  const mix = MIXES.find((m) => m.pair[0] === lo && m.pair[1] === hi);
  if (!mix) throw new RangeError(`no mix for colours ${a} and ${b}`);
  return mix;
}
