import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { plateOf, platePaint, setPiece } from '../src/app/stage/dressing';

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

  it('leaves a material alone when its plate is not shipped', () => {
    const m = new THREE.MeshBasicMaterial({ color: 0x123456 });
    platePaint(m, plateOf('no-such-set'), true);
    expect(m.map).toBeNull();
    expect(m.color.getHex()).toBe(0x123456);
  });
});
