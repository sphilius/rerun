/**
 * R49.3: every Greyling wears one of five masks (owner, 9 Dec). A mask is
 * fixed by the Greyling's roster id, so replays, share codes and the story
 * always agree on who wore what. Ids come in blocks of five, and each block
 * holds all five masks in its own order, so any fight of three or more
 * neighbouring ids shows at least two masks (never all one), and the Pilot
 * shows all five before it ends. R64 (owner, 17 Dec): the mask also sets how a
 * Greyling behaves on the board (rules.ts, squadsAct), so it lives in the sim.
 */
export const MASKS = ['smiling', 'crying', 'angry', 'disgusted', 'scared'] as const;
export type Mask = (typeof MASKS)[number];

/** Twelve orders of the five masks; block b of five ids uses order b mod 12. */
const ORDERS: readonly (readonly number[])[] = [
  [0, 2, 4, 1, 3],
  [3, 0, 1, 4, 2],
  [1, 4, 2, 3, 0],
  [2, 3, 0, 1, 4],
  [4, 1, 3, 0, 2],
  [0, 3, 2, 4, 1],
  [2, 0, 4, 3, 1],
  [3, 1, 0, 2, 4],
  [1, 2, 3, 0, 4],
  [4, 0, 1, 2, 3],
  [2, 4, 1, 0, 3],
  [3, 2, 4, 1, 0],
];

/** The mask Greyling `id` (0 to 212) wears. */
export const maskOf = (id: number): Mask => MASKS[ORDERS[Math.floor(id / 5) % ORDERS.length]![id % 5]!]!;
