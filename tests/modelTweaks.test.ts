import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { MODEL_TWEAKS, REST_MATCHED, restMatched, tweakClip } from '../src/app/stage/models';
import { ASSET_INDEX as index } from '../src/app/assets/index.gen';

const BONES = ['Hips', 'Spine02', 'Spine01', 'Spine', 'neck', 'Head', 'head_end', 'headfront', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase'];

describe('R45 per-model turns on borrowed moves', () => {
  it('names only shipped models and bones of the shared 24-bone rig', () => {
    for (const [use, bones] of Object.entries(MODEL_TWEAKS)) {
      expect(Object.keys(index)).toContain(use);
      for (const [bone, turn] of Object.entries(bones)) {
        expect(BONES).toContain(bone);
        expect(turn.slice(0, 3).every((d) => Math.abs(d) <= 90)).toBe(true);
      }
    }
  });

  it('gives every mask model the same head lift', () => {
    for (const m of ['crying', 'angry', 'disgusted', 'scared']) expect(MODEL_TWEAKS[`model:greyling-${m}`]).toEqual(MODEL_TWEAKS['model:extra']);
  });

  it('lifts the rebuilt Greyling\'s head through a borrowed move and leaves other bones alone', () => {
    const id = [0, 0, 0, 1];
    const clip = new THREE.AnimationClip('Idle', 1, [
      new THREE.QuaternionKeyframeTrack('Head.quaternion', [0, 1], [...id, ...id]),
      new THREE.QuaternionKeyframeTrack('LeftArm.quaternion', [0, 1], [...id, ...id]),
    ]);
    const out = tweakClip(clip, MODEL_TWEAKS['model:greyling-crying'], {});
    const head = new THREE.Quaternion().fromArray(out.tracks[0]!.values, 4);
    expect(head.angleTo(new THREE.Quaternion()) * (180 / Math.PI)).toBeCloseTo(30, 0);
    expect(Array.from(out.tracks[1]!.values)).toEqual([...id, ...id]);
    expect(Array.from(clip.tracks[0]!.values)).toEqual([...id, ...id]);
  });

  it('re-bases a borrowed turn onto the body\'s own rest, only on the bones listed', () => {
    const deg = Math.PI / 180;
    const lender = new Map([['Head', new THREE.Quaternion().setFromEuler(new THREE.Euler(10 * deg, 0, 0))], ['LeftUpLeg', new THREE.Quaternion()]]);
    const own = new Map([['Head', new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 150 * deg, 0))], ['LeftUpLeg', new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 40 * deg))]]);
    const clip = new THREE.AnimationClip('Idle', 1, [
      new THREE.QuaternionKeyframeTrack('Head.quaternion', [0], lender.get('Head')!.toArray()),
      new THREE.QuaternionKeyframeTrack('LeftUpLeg.quaternion', [0], [0, 0, 0, 1]),
    ]);
    const out = restMatched(clip, lender, own, ['Head']);
    expect(new THREE.Quaternion().fromArray(out.tracks[0]!.values).angleTo(own.get('Head')!)).toBeCloseTo(0, 3);
    expect(Array.from(out.tracks[1]!.values)).toEqual([0, 0, 0, 1]);
    for (const [use, bones] of Object.entries(REST_MATCHED)) {
      expect(Object.keys(index)).toContain(use);
      for (const b of bones) expect(BONES).toContain(b);
    }
  });
});
