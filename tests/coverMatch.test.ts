import { describe, expect, it } from 'vitest';
import type * as T from 'three';

describe('R24 cover match', () => {
  it('shoots the cover twice, over the painted plate and on the modelled set, and the plate ships', async () => {
    const { FILM_SHOTS, COVER_PLATE } = await import('../src/app/film');
    const { assetFile } = await import('../src/app/assets/assets');
    expect(FILM_SHOTS).toEqual(expect.arrayContaining(['cover', 'cover-3d', 'cover-small']));
    expect(assetFile(COVER_PLATE)).toBe('film/stage4-plate.webp');
  });

  it('stands Keisha in the wide lunge of the target on her rebuilt suit, Leon planted wider and Marco with his right arm hanging down', async () => {
    const { CLIP_TWEAKS } = await import('../src/app/stage/models');
    expect(CLIP_TWEAKS.Stance_Pink!.RightUpLeg![2]).toBeGreaterThanOrEqual(25);
    expect(CLIP_TWEAKS.Stance_Pink!.RightUpLeg![2]).toBeLessThanOrEqual(40);
    expect(Math.abs(CLIP_TWEAKS.Stance_Pink!.LeftUpLeg![0]!)).toBeGreaterThanOrEqual(35);
    expect(Math.abs(CLIP_TWEAKS.Stance_Pink!.LeftUpLeg![0]!)).toBeLessThanOrEqual(55);
    expect(CLIP_TWEAKS.Stance_Pink!.LeftLeg![0]).toBeGreaterThan(30);
    expect(CLIP_TWEAKS.Stance_Green!.RightUpLeg![2]).toBeGreaterThan(0);
    expect(CLIP_TWEAKS.Stance_Green!.LeftUpLeg![2]).toBeLessThan(0);
    expect(CLIP_TWEAKS.Stance_Red!.RightArm![0]).toBeLessThan(-30);
    expect(CLIP_TWEAKS.Stance_Red!.RightForeArm).toBeUndefined();
  });

  // R50: the owner asked for Pink to be redone altogether (10 Dec), so the R28 three-view build gave way to an
  // athletic A-pose rebuild on the same 24 bones; the lunge above still drives her.
  it('logs the suit that holds that lunge: Pink rebuilt from an athletic A-pose, rigged on the same bones', async () => {
    const manifest = JSON.parse((await import('node:fs')).readFileSync('assets/manifest.json', 'utf8')) as { assets: { file: string; model: string; prompt: string; post?: string }[] };
    const pink = manifest.assets.find((a) => a.file === 'models/hero-pink.glb')!;
    expect(pink.model).toMatch(/auto-rigging/);
    expect(pink.prompt).toMatch(/apose-hero-pink-v2\.json/);
    expect(pink.post).toMatch(/same 24 bones/);
  });

  it('frames cover B through the lens fitted to the target: the same eye, aim and field of view, heroes on the back row turned square to it, Solvent swept and posed', async () => {
    const { FILM_SHOTS } = await import('../src/app/film');
    const { assetFile } = await import('../src/app/assets/assets');
    expect(FILM_SHOTS).toContain('cover-3d');
    const src = (await import('node:fs')).readFileSync('src/app/film.ts', 'utf8');
    const nums = (re: RegExp) => re.exec(src)![1]!.split(',').map((p) => Number(p.includes(':') ? p.split(':')[1] : p));
    const eye = nums(/const COVER_EYE: V = \[([^\]]*)\]/);
    expect(eye[0]).toBeCloseTo(1.13, 1);
    expect(eye[1]).toBeCloseTo(1.71, 1);
    expect(eye[2]).toBeCloseTo(-1.73, 1);
    expect(Number(/const COVER_FOV = (\d+)/.exec(src)![1])).toBe(60);
    nums(/const COVER_LENS[^=]*= \{([^}]*)\}/).forEach((v) => {
      expect(v).toBeLessThanOrEqual(-0.5);
      expect(v).toBeGreaterThanOrEqual(-0.9);
    });
    nums(/const COVER_BACK[^=]*= \{([^}]*)\}/).forEach((t) => expect(Math.floor(t / 6)).toBe(5));
    expect(src).toMatch(/'cover-3d': \{[^}]*faceLens: true,\s*seamsByHero: true,\s*haze: true,\s*monsterShift[^}]*models: COVER_MODELS,\s*nudge: COVER_NUDGE,\s*monsterPose: COVER_POSE/);
    expect(src).toMatch(/'cover-small': \{[^}]*models: COVER_MODELS,[^}]*pos: COVER_EYE/);
    expect(assetFile('model:laugh-track-cover')).toBe('models/laugh-track-cover.glb');
    expect(assetFile('art:stage4-flat')).toBe('sets/stage4-flat.webp');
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
