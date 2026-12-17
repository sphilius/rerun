/**
 * R49.3: every Greyling wears one of five masks (owner, 9 Dec). A mask is
 * fixed by the Greyling's roster id, so replays, share codes and the story
 * always agree on who wore what. Ids come in blocks of five, and each block
 * holds all five masks in its own order, so any fight of three or more
 * neighbouring ids shows at least two masks (never all one), and the Pilot
 * shows all five before it ends.
 */
export { MASKS, maskOf, type Mask } from '../../sim/battle/masks';
import type { Mask } from '../../sim/battle/masks';

/** The asset id of a mask's Greyling model (made by the enemy rebuild); the stage falls back to the plain Greyling (`model:extra`, which wears the smiling mask) for a mask with no model of its own. */
export const maskModel = (mask: Mask): string => `model:greyling-${mask}`;
