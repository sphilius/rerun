import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { plateOf, platePaint, plateRepeats, setPiece } from '../src/app/stage/dressing';

describe('toy-diorama set pieces and plates (R60)', () => {
  it('names each set plate as an art use', () => {
    expect(plateOf('backlot')).toBe('art:set-backlot-plate');
  });

  it('draws the code-built piece when the model is not shipped', () => {
    const world = new THREE.Group();
    let drawn = 0;
    expect(setPiece(world, 'model:set-no-such-piece', 0, 0, 2, 0, () => drawn++)).toBe(false);
    expect(drawn).toBe(1);
  });

  it('repeats a plate round a cylinder often enough to keep its shape, in mirrored pairs', () => {
    expect(plateRepeats(8.57, 1.03)).toBe(8);
    expect(plateRepeats(8.57, 2.36)).toBe(4);
    expect(plateRepeats(1, 2.36)).toBe(2);
  });

  it('leaves a material alone when its plate is not shipped', () => {
    const m = new THREE.MeshBasicMaterial({ color: 0x123456 });
    platePaint(m, plateOf('no-such-set'), 8);
    expect(m.map).toBeNull();
    expect(m.color.getHex()).toBe(0x123456);
  });
});

describe('pieces that span tiles (R60)', () => {
  it('finds the whole bouncy castle and the whole garden wall from any of their tiles', async () => {
    const { SETS, tileAt } = await import('../src/sim/battle');
    const { spanOf, pieceOf } = await import('../src/app/stage/pieces');
    const garden = SETS.garden!;
    const castle = [tileAt(1, 1), tileAt(2, 1), tileAt(1, 2), tileAt(2, 2)].sort((a, b) => a - b);
    expect(spanOf(garden, tileAt(2, 2))).toEqual(castle);
    expect(pieceOf(garden, tileAt(5, 4))).toBe('garden-wall');
    expect(spanOf(garden, tileAt(5, 5))).toEqual([tileAt(5, 4), tileAt(5, 5)]);
    expect(spanOf(SETS.lobby!, tileAt(3, 2))).toEqual([tileAt(2, 2), tileAt(3, 2)]);
  });
});
