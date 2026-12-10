import { afterEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { bodyHeight, footfalls, HEAVY_HEIGHT, puppetOf, setFootstepHook, STRIDE_PER_HEIGHT, stepWalks } from '../src/app/stage/models';

function clip(name: string, seconds: number): THREE.AnimationClip {
  return new THREE.AnimationClip(name, seconds, [new THREE.NumberKeyframeTrack('Hips.rotation[x]', [0, seconds], [0, 1])]);
}

function walker(height = 1.8, scale = 1) {
  const model = new THREE.Group();
  const hips = new THREE.Object3D();
  hips.name = 'Hips';
  model.add(hips);
  const g = new THREE.Group();
  g.add(model);
  g.scale.setScalar(scale);
  g.userData.rig = puppetOf(model, [clip('Walk_Fight_Forward', 1), clip('Combat_Stance', 2)], { stride: STRIDE_PER_HEIGHT * height });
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

  it('reads a body\'s height from the height it was fitted to, times its scale', () => {
    expect(bodyHeight({ stride: STRIDE_PER_HEIGHT * 1.8 }, 1)).toBeCloseTo(1.8);
    expect(bodyHeight({ stride: STRIDE_PER_HEIGHT * 6.24 }, 1)).toBeGreaterThan(HEAVY_HEIGHT);
    expect(bodyHeight({ stride: STRIDE_PER_HEIGHT * 1.8 }, 2)).toBeGreaterThan(HEAVY_HEIGHT);
    expect(bodyHeight({ stride: 0 }, 1)).toBeLessThan(HEAVY_HEIGHT);
  });

  it('makes a giant fitted at full height (as modelCopy does, wrapper unscaled) heavy', () => {
    const heard: boolean[] = [];
    setFootstepHook((_b, heavy) => heard.push(heavy));
    const w = walker(6.24);
    for (let i = 0; i < 60; i += 1) {
      w.g.position.x += 0.2;
      stepWalks(w.root, 1 / 30);
    }
    expect(heard.length).toBeGreaterThan(0);
    expect(heard.every((h) => h)).toBe(true);
  });
});
