import { describe, expect, it } from 'vitest';
import type * as T from 'three';

describe('R24 cover match', () => {
  it('shoots the cover twice, over the painted plate and on the modelled set, and the plate ships', async () => {
    const { FILM_SHOTS, COVER_PLATE } = await import('../src/app/film');
    const { assetFile } = await import('../src/app/assets/assets');
    expect(FILM_SHOTS).toEqual(expect.arrayContaining(['cover', 'cover-3d', 'cover-small']));
    expect(assetFile(COVER_PLATE)).toBe('film/stage4-plate.webp');
  });

  it('stands Keisha in a lunge narrow enough not to stretch her suit, Leon planted wider and Marco with his right arm hanging down', async () => {
    const { CLIP_TWEAKS } = await import('../src/app/stage/models');
    expect(CLIP_TWEAKS.Stance_Pink!.RightUpLeg![2]).toBeGreaterThan(10);
    expect(CLIP_TWEAKS.Stance_Pink!.RightUpLeg![2]).toBeLessThanOrEqual(20);
    expect(Math.abs(CLIP_TWEAKS.Stance_Pink!.LeftUpLeg![0]!)).toBeLessThanOrEqual(35);
    expect(CLIP_TWEAKS.Stance_Pink!.LeftLeg![0]).toBeGreaterThan(30);
    expect(CLIP_TWEAKS.Stance_Green!.RightUpLeg![2]).toBeGreaterThan(0);
    expect(CLIP_TWEAKS.Stance_Green!.LeftUpLeg![2]).toBeLessThan(0);
    expect(CLIP_TWEAKS.Stance_Red!.RightArm![0]).toBeLessThan(-30);
    expect(CLIP_TWEAKS.Stance_Red!.RightForeArm).toBeUndefined();
  });

  it('frames cover B like the target: heroes square to the lens, a low lens, Solvent moved in, haze and hero seams on', async () => {
    const { FILM_SHOTS } = await import('../src/app/film');
    expect(FILM_SHOTS).toContain('cover-3d');
    const src = (await import('node:fs')).readFileSync('src/app/film.ts', 'utf8');
    const lens = /const COVER_LENS[^=]*= \{([^}]*)\}/.exec(src)![1]!.split(',').map((p) => Number(p.split(':')[1]));
    lens.forEach((v) => expect(Math.abs(v)).toBeLessThanOrEqual(0.45));
    const eye = /const COVER_EYE: V = \[([^\]]*)\]/.exec(src)![1]!.split(',').map(Number);
    expect(eye[1]).toBeLessThan(1.6);
    expect(src).toMatch(/'cover-3d': \{[^}]*faceLens: true,\s*seamsByHero: true,\s*haze: true,\s*monsterShift/);
  });

  it('lays Stage 4 as the target has it: the flat wide behind the back row and nine lamps on two rails', async () => {
    const { STAGE4_FLAT, STAGE4_LAMPS } = await import('../src/app/stage/dressing');
    expect(STAGE4_LAMPS).toHaveLength(9);
    expect(STAGE4_LAMPS.filter(([x]) => x > 0)).toHaveLength(4);
    expect(STAGE4_FLAT.w / STAGE4_FLAT.h).toBeCloseTo(1024 / 616, 1);
    expect(STAGE4_FLAT.z).toBeGreaterThan(4.5);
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
