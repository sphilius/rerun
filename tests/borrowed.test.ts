import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { borrowed } from '../src/app/stage/models';

describe('R16 borrowed moves', () => {
  const clip = new THREE.AnimationClip('Kung_Fu_Punch', 2, [
    new THREE.QuaternionKeyframeTrack('Spine.quaternion', [0, 1], [0, 0, 0, 1, 0, 0.1, 0, 0.99]),
    new THREE.VectorKeyframeTrack('Hips.position', [0, 1], [0, 1, 0, 0, 0.9, 0.1]),
    new THREE.VectorKeyframeTrack('LeftArm.position', [0, 1], [0, 0.3, 0, 0, 0.4, 0]),
    new THREE.VectorKeyframeTrack('Head.scale', [0, 1], [1, 1, 1, 2, 2, 2]),
  ]);

  it('keeps every turn and the hips, never a bone length or a scale', () => {
    const b = borrowed(clip);
    expect(b.name).toBe('Kung_Fu_Punch');
    expect(b.duration).toBe(2);
    expect(b.tracks.map((t) => t.name)).toEqual(['Spine.quaternion', 'Hips.position']);
  });

  it('scales the hips to the borrowing body, leaving the lender untouched', () => {
    const b = borrowed(clip, 0.5);
    [0, 0.5, 0, 0, 0.45, 0.05].forEach((v, i) => expect(b.tracks[1]!.values[i]).toBeCloseTo(v, 5));
    [0, 1, 0, 0, 0.9, 0.1].forEach((v, i) => expect(clip.tracks[1]!.values[i]).toBeCloseTo(v, 5));
  });
});
