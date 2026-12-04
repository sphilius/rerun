import { describe, expect, it } from 'vitest';
import { SETS, TILES, tileAt } from '../src/sim/battle';
import { PIECES, pieceOf, sidesOf } from '../src/app/stage/pieces';

describe('R25 set pieces for raised tiles', () => {
  it('gives every raised tile on every set a piece that fits the place, and none to the floor', () => {
    for (const set of Object.values(SETS)) {
      expect(PIECES[set.id]).toBeDefined();
      for (let t = 0; t < TILES; t++) {
        if (set.heights[t]! > 0) expect(pieceOf(set, t)).not.toBeNull();
        else expect(pieceOf(set, t)).toBeNull();
      }
    }
  });

  it('names the pieces each set raises', () => {
    expect(pieceOf(SETS.backlot!, tileAt(5, 0))).toBe('fire-escape');
    expect(pieceOf(SETS.backlot!, tileAt(2, 2))).toBe('flatbed');
    expect(pieceOf(SETS.lobby!, tileAt(0, 0))).toBe('mezzanine');
    expect(pieceOf(SETS.lobby!, tileAt(3, 2))).toBe('desk');
    expect(pieceOf(SETS.garden!, tileAt(1, 1))).toBe('castle');
    expect(pieceOf(SETS.garden!, tileAt(5, 5))).toBe('garden-wall');
    expect(pieceOf(SETS.stage4!, tileAt(0, 0))).toBe('truss');
    expect(pieceOf(SETS.stage4!, tileAt(4, 4))).toBe('riser');
  });

  it('joins a piece across its tiles and opens it to the rest', () => {
    // The bouncy castle is two by two: its top-left quarter goes on east and south, and is open north and west.
    expect(sidesOf(SETS.garden!, tileAt(1, 1))).toEqual({ n: 'open', e: 'same', s: 'same', w: 'open' });
    // The garden wall runs down the east edge, so its last stretch meets the board's edges on two sides.
    expect(sidesOf(SETS.garden!, tileAt(5, 5))).toEqual({ n: 'same', e: 'edge', s: 'edge', w: 'open' });
    // The mezzanine runs the whole far row.
    expect(sidesOf(SETS.lobby!, tileAt(2, 0))).toEqual({ n: 'edge', e: 'same', s: 'open', w: 'same' });
  });

  it('leaves the heights to the sim', () => {
    expect(SETS.stage4!.heights.filter((h) => h > 0).length).toBe(8);
  });
});
