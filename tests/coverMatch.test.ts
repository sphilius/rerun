import { describe, expect, it } from 'vitest';
import type * as T from 'three';

describe('R24 cover match', () => {
  it('shoots the cover twice, over the painted plate and on the modelled set, and the plate ships', async () => {
    const { FILM_SHOTS, COVER_PLATE } = await import('../src/app/film');
    const { assetFile } = await import('../src/app/assets/assets');
    expect(FILM_SHOTS).toEqual(expect.arrayContaining(['cover', 'cover-3d', 'cover-small']));
    expect(assetFile(COVER_PLATE)).toBe('film/stage4-plate.webp');
  });

  it('stands Keisha in a wide lunge, Leon planted wider and Marco with his right arm down', async () => {
    const { CLIP_TWEAKS } = await import('../src/app/stage/models');
    expect(CLIP_TWEAKS.Stance_Pink!.RightUpLeg![2]).toBeGreaterThan(20);
    expect(CLIP_TWEAKS.Stance_Pink!.LeftLeg![0]).toBeGreaterThan(30);
    expect(CLIP_TWEAKS.Stance_Green!.RightUpLeg![2]).toBeGreaterThan(0);
    expect(CLIP_TWEAKS.Stance_Green!.LeftUpLeg![2]).toBeLessThan(0);
    expect(CLIP_TWEAKS.Stance_Red!.RightArm![2]).toBeGreaterThan(0);
  });

  it('opens every haze beam at the lamp so no point shows through the lens, and sizes cameras', async () => {
    const THREE = await import('three');
    const { lightCone, studioCamera } = await import('../src/app/stage/dressing');
    const world = new THREE.Group();
    lightCone(world, new THREE.Vector3(0, 6, 0), new THREE.Vector3(0, 0, 0), 0xffffff, 1.2);
    const geo = (world.children[0] as T.Mesh).geometry as T.CylinderGeometry;
    expect(geo.parameters.radiusTop).toBeGreaterThan(0);
    expect(geo.parameters.radiusBottom).toBe(1.2);
    studioCamera(world, 5, 5, new THREE.Vector3(), 1.3);
    expect(world.children[1]!.scale.x).toBeCloseTo(1.3);
  });
});
