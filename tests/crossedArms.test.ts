import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CLIP_HOLDS, CLIP_TWEAKS, tweakClip } from '../src/app/stage/models';

const ARM = ['Shoulder', 'Arm', 'ForeArm', 'Hand'].flatMap((b) => ['Left' + b, 'Right' + b]);

// R50: the rebuilt suits have thicker chest armour. Ingrid's and Leon's arms are held in solved poses that rest on
// the suit's surface, in place of the old clips' arms (which sank into the armour) and of turns made by eye.
describe('R50 arms rest on the suit', () => {
  it('holds every arm bone of Ingrid and Leon as a unit rotation, with no by-eye turn on top', () => {
    for (const clip of ['Stance_Blue', 'Stance_Green']) {
      for (const bone of ARM) {
        const q = CLIP_HOLDS[clip]![bone]!;
        expect(q, `${clip} ${bone}`).toHaveLength(4);
        expect(Math.hypot(...q)).toBeCloseTo(1, 3);
        expect(CLIP_TWEAKS[clip]?.[bone], `${clip} ${bone}`).toBeUndefined();
      }
    }
  });
  it("bows Ingrid's head into her palm and keeps Leon's wide feet", () => {
    expect(CLIP_HOLDS.Stance_Blue!.Head![0]).toBeGreaterThan(0.2);
    expect(CLIP_TWEAKS.Stance_Green!.RightUpLeg![2]).toBeGreaterThan(0);
    expect(CLIP_TWEAKS.Stance_Green!.LeftUpLeg![2]).toBeLessThan(0);
  });
  it('writes a hold over every key of the bone and leaves other bones alone', () => {
    const track = (bone: string) => new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, [0, 1], [0, 0, 0, 1, 0, 1, 0, 0]);
    const out = tweakClip(new THREE.AnimationClip('Stance_Green', 1, [track('LeftArm'), track('Spine')]));
    const hold = CLIP_HOLDS.Stance_Green!.LeftArm!;
    expect(Array.from(out.tracks[0]!.values).map((v) => +v.toFixed(5))).toEqual([...hold, ...hold]);
    expect(Array.from(out.tracks[1]!.values)).toEqual([0, 0, 0, 1, 0, 1, 0, 0]);
  });
});
