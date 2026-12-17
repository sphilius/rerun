import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ANISOTROPY, sharpen } from '../src/app/stage/models';

describe('sharpen', () => {
  it('turns on anisotropic filtering for every texture a model carries', () => {
    const map = new THREE.Texture();
    const normalMap = new THREE.Texture();
    const root = new THREE.Group();
    root.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ map, normalMap })));
    sharpen(root);
    expect(map.anisotropy).toBe(ANISOTROPY);
    expect(normalMap.anisotropy).toBe(ANISOTROPY);
  });
});

describe('clipsFor', () => {
  it('lends the suits their own moves (R53.5), street clothes and mech forms the hero moves, and the monsters, Achrom and Greylings the monster moves', async () => {
    const { clipsFor } = await import('../src/app/stage/models');
    expect(clipsFor('model:hero-red')).toEqual(['clips:suit-moves', 'clips:suit-blows']);
    expect(clipsFor('model:combo-a-colossus')).toEqual(['clips:hero', 'clips:pose', 'clips:fight']);
    expect(clipsFor('model:civ-pink')).toEqual(['clips:civ', 'clips:hero', 'clips:fight']);
    expect(clipsFor('model:royce')).toEqual(['clips:civ', 'clips:hero', 'clips:fight']);
    expect(clipsFor('model:laugh-track')).toEqual(['clips:monster', 'clips:stance']);
    expect(clipsFor('model:achrom')).toEqual(['clips:monster']);
    expect(clipsFor('model:extra')).toEqual(['clips:monster', 'clips:fight']);
    expect(clipsFor('model:mech-kiln-mantis')).toEqual([]);
  });
});

describe('idlesFor', () => {
  it('stands a suit in the R53.5 combat stance, Solvent in its own, and keeps the R22 idles for the rest', async () => {
    const { idlesFor, STANCE_OF } = await import('../src/app/stage/models');
    expect(idlesFor('model:hero-red')).toEqual(['Combat_Stance']);
    expect(idlesFor('hero-blue')).toEqual(['Combat_Stance']);
    expect(idlesFor('model:hero-green')).toEqual(['Combat_Stance']);
    expect(idlesFor('model:hero-pink')).toEqual(['Combat_Stance']);
    expect(idlesFor('model:hero-yellow')).toEqual(['Combat_Stance']);
    expect(idlesFor('model:laugh-track')).toEqual(['Stance_Solvent']);
    for (const use of Object.keys(STANCE_OF)) expect(use).toMatch(/^model:(hero-|laugh-track$)/);
    expect(idlesFor('model:civ-red')).not.toContain('Stance_Red');
  });
});

describe('tweakClip', () => {
  it('turns a bone by its hand-set angle on every key and leaves other bones and clips alone', async () => {
    const THREE = await import('three');
    const { tweakClip, CLIP_TWEAKS } = await import('../src/app/stage/models');
    const id = [0, 0, 0, 1, 0, 0, 0, 1];
    const clip = new THREE.AnimationClip('Stance_Test', 1, [
      new THREE.QuaternionKeyframeTrack('LeftArm.quaternion', [0, 1], id),
      new THREE.QuaternionKeyframeTrack('Head.quaternion', [0, 1], id),
      new THREE.VectorKeyframeTrack('Hips.position', [0, 1], [0, 1, 0, 0, 1, 0]),
    ]);
    const out = tweakClip(clip, { LeftArm: [0, 0, 90], Hips: [0, 0, 0, -0.25] });
    const q = new THREE.Quaternion().fromArray(out.tracks[0]!.values, 4);
    expect(q.angleTo(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2))).toBeLessThan(1e-3);
    expect(Array.from(out.tracks[1]!.values)).toEqual(id);
    expect(out.tracks[2]!.values[1]).toBeCloseTo(0.75);
    expect(Array.from(clip.tracks[0]!.values)).toEqual(id);
    expect(tweakClip(clip)).toBe(clip);
    expect(Object.keys(CLIP_TWEAKS).every((n) => n.startsWith('Stance_'))).toBe(true);
  });
});
