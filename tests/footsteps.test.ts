import { afterEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { footfalls, HEAVY_SCALE, puppetOf, setFootstepHook, stepWalks } from '../src/app/stage/models';

function clip(name: string, seconds: number): THREE.AnimationClip {
  return new THREE.AnimationClip(name, seconds, [new THREE.NumberKeyframeTrack('Hips.rotation[x]', [0, seconds], [0, 1])]);
}

function walker(scale = 1) {
  const model = new THREE.Group();
  const hips = new THREE.Object3D();
  hips.name = 'Hips';
  model.add(hips);
  const g = new THREE.Group();
  g.add(model);
  g.scale.setScalar(scale);
  g.userData.rig = puppetOf(model, [clip('Walk_Fight_Forward', 1), clip('Combat_Stance', 2)]);
  const root = new THREE.Group();
  root.add(g);
  return { root, g };
}

afterEach(() => setFootstepHook(null));

describe('footsteps (jam feedback: no footstep sounds)', () => {
  it('counts one footfall each half of the walk cycle', () => {
    expect(footfalls(0, 0.1, 1)).toBe(0);
    expect(footfalls(0.45, 0.1, 1)).toBe(1);
    expect(footfalls(0.9, 0.2, 1)).toBe(1);
    expect(footfalls(0, 1, 1)).toBe(2);
    expect(footfalls(0.3, 0, 1)).toBe(0);
    expect(footfalls(0.3, 0.5, 0)).toBe(0);
  });

  it('steps while a body crosses the floor, and stays quiet while it stands', () => {
    const heard: boolean[] = [];
    setFootstepHook((_b, heavy) => heard.push(heavy));
    const w = walker();
    for (let i = 0; i < 30; i += 1) stepWalks(w.root, 1 / 30);
    expect(heard).toEqual([]);
    for (let i = 0; i < 60; i += 1) {
      w.g.position.x += 0.04;
      stepWalks(w.root, 1 / 30);
    }
    expect(heard.length).toBeGreaterThanOrEqual(2);
    expect(heard.every((h) => !h)).toBe(true);
  });

  it('makes a giant body heavy', () => {
    const heard: boolean[] = [];
    setFootstepHook((_b, heavy) => heard.push(heavy));
    const w = walker(HEAVY_SCALE + 1);
    for (let i = 0; i < 60; i += 1) {
      w.g.position.x += 0.2;
      stepWalks(w.root, 1 / 30);
    }
    expect(heard.length).toBeGreaterThan(0);
    expect(heard.every((h) => h)).toBe(true);
  });
});
