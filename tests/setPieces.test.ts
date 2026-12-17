import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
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

describe('the giant fight streetlamps (props swap)', () => {
  it('stand the toy street-lamp model with a glow at its head instead of the code-drawn pole', async () => {
    const { cityLamp } = await import('../src/app/stage/dressing');
    const { hasAsset } = await import('../src/app/assets/assets');
    expect(hasAsset('model:set-street-lamp')).toBe(true);
    // No DOM here: a canvas whose 2D context answers every call, and a model load that never finishes.
    const ctx = new Proxy({}, { get: () => () => ({ addColorStop: () => {} }) });
    vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) });
    const models = await import('../src/app/stage/models');
    const load = vi.spyOn(models, 'modelCopy').mockReturnValue(new Promise(() => {}));
    const world = new THREE.Group();
    cityLamp(world, 8, -2.5, 3.6);
    expect(load).toHaveBeenCalledWith('model:set-street-lamp', 3.6);
    vi.unstubAllGlobals();
    expect(world.children.filter((o) => o instanceof THREE.Mesh)).toHaveLength(0);
    const glow = world.children.filter((o): o is THREE.Sprite => o instanceof THREE.Sprite);
    expect(glow).toHaveLength(1);
    expect(glow[0]!.position.y).toBeCloseTo(3.6 * 0.94);
  });
});

describe('the backlot fire escape as one model per tile (props swap)', () => {
  it('turns each landing to put its rails on the board edge and keep them off the tiles it joins', async () => {
    const { SETS, tileAt } = await import('../src/sim/battle');
    const { sidesOf, tileTurns } = await import('../src/app/stage/pieces');
    const backlot = SETS.backlot!;
    // Rails sit on the model's n and e sides, the ladder on its s; q quarter turns move side i to side i - q.
    expect(tileTurns(sidesOf(backlot, tileAt(5, 0)))).toBe(0);
    expect(tileTurns(sidesOf(backlot, tileAt(5, 1)))).toBe(3);
    expect(tileTurns(sidesOf(backlot, tileAt(4, 0)))).toBe(1);
  });
});

describe('Meshy props that replace code-built ones (props swap)', () => {
  it('ships every model the board camera, operator, foam sword, flatbed and fire escape ask for', async () => {
    const { hasAsset } = await import('../src/app/assets/assets');
    const { PROPS } = await import('../src/app/stage/propModels');
    const { PIECE_MODELS, TILE_MODELS } = await import('../src/app/stage/pieces');
    const uses = [...Object.values(PROPS).map((p) => p.use), PIECE_MODELS.flatbed!.use, TILE_MODELS['fire-escape']!.use];
    expect(uses).toEqual(['model:prop-studio-camera', 'model:prop-camera-operator', 'model:prop-foam-sword', 'model:set-flatbed', 'model:set-fire-escape-landing']);
    for (const u of uses) expect(hasAsset(u)).toBe(true);
  });

  it('ships every model the cutscene sets ask for (light stand, desk, sofa, arcade cabinet, crates)', async () => {
    const { hasAsset } = await import('../src/app/assets/assets');
    const { SET_PROPS } = await import('../src/app/stage/propModels');
    expect(Object.keys(SET_PROPS)).toEqual(['light', 'desk', 'sofa', 'arcade', 'crates']);
    for (const p of Object.values(SET_PROPS)) expect(hasAsset(p.use)).toBe(true);
  });
});

describe('the cutscene studio camera (props swap)', () => {
  it('aims the toy camera at the middle of the set with its operator behind it, as tall as the cast', async () => {
    const { studioCamera, CUT_CREW_SCALE } = await import('../src/app/stage/cutscene');
    const { PROPS } = await import('../src/app/stage/propModels');
    const models = await import('../src/app/stage/models');
    const placed: THREE.Object3D[] = [];
    const load = vi.spyOn(models, 'modelCopy').mockImplementation(async () => {
      const g = new THREE.Group();
      placed.push(g);
      return g;
    });
    const world = new THREE.Group();
    studioCamera(world, -5, -1.6);
    await new Promise((r) => setTimeout(r, 0));
    const uses = load.mock.calls.map((c) => c[0]);
    const heights = load.mock.calls.map((c) => c[1]);
    load.mockRestore();
    expect(uses).toEqual([PROPS.camera.use, PROPS.operator.use]);
    expect(heights[1]).toBeCloseTo(1.75);
    expect(heights[0]! / heights[1]!).toBeCloseTo(PROPS.camera.height / PROPS.operator.height);
    const [cam, op] = placed as [THREE.Object3D, THREE.Object3D];
    const lens = new THREE.Vector3(0, 0, 1).applyEuler(cam.rotation);
    const toCentre = new THREE.Vector3(5, 0, 1.6).normalize();
    expect(lens.dot(toCentre)).toBeCloseTo(1);
    expect(op.position.distanceTo(cam.position)).toBeCloseTo(0.95 * CUT_CREW_SCALE);
    expect(op.position.clone().sub(cam.position).normalize().dot(toCentre)).toBeCloseTo(-1);
  });
});

describe('the old Colossus prop in Storage C (props swap)', () => {
  it('stands the shipped Colossus model washed out toward the foam tint, keeping its texture', async () => {
    const { fadedPiece } = await import('../src/app/stage/cutscene');
    const models = await import('../src/app/stage/models');
    const map = new THREE.Texture();
    const load = vi.spyOn(models, 'modelCopy').mockImplementation(async () => {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ map })));
      return g;
    });
    const world = new THREE.Group();
    fadedPiece(world, 'model:combo-a-colossus', -0.1, -5, 3.8, 0, 0xf0d2cc, () => {});
    await new Promise((r) => setTimeout(r, 0));
    load.mockRestore();
    const mesh = world.children[0]!.children[0] as THREE.Mesh;
    const m = mesh.material as THREE.MeshLambertMaterial;
    expect(m.map).toBe(map);
    expect(m.color.getHex()).toBe(0xf0d2cc);
    expect(world.children[0]!.position.z).toBe(-5);
  });
});
