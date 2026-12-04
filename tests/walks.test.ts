import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { act, actTimed, BLEND, movesOf, pinRoot, puppetOf, RATE_RANGE, SLICES, sliceOf, stepWalks, WALK_RATE, type Puppet } from '../src/app/stage/models';

function clip(name: string, seconds: number, drift = 0): THREE.AnimationClip {
  return new THREE.AnimationClip(name, seconds, [
    new THREE.VectorKeyframeTrack('Hips.position', [0, seconds], [0, 1, 0, drift, 1, drift]),
    new THREE.NumberKeyframeTrack('Hips.rotation[x]', [0, seconds], [0, 1]),
  ]);
}

function rigged(clips: THREE.AnimationClip[]) {
  const model = new THREE.Group();
  const hips = new THREE.Object3D();
  hips.name = 'Hips';
  model.add(hips);
  const g = new THREE.Group();
  g.add(model);
  const p = puppetOf(model, clips);
  g.userData.rig = p;
  const root = new THREE.Group();
  root.add(g);
  return { root, g, p, hips };
}

const FULL = () => [clip('Walk_Fight_Forward', 2), clip('Combat_Stance', 2), clip('Attack', 3), clip('Hit_Reaction', 2, 90), clip('Chest_Pound_Taunt', 5)];

describe('rigged models play their moves', () => {
  it('reads each move from its clip name, and takes a lone clip as the walk', () => {
    const m = movesOf(FULL());
    expect(Object.keys(m).sort()).toEqual(['attack', 'cheer', 'hit', 'idle', 'walk']);
    expect(movesOf([clip('Armature|mixamo', 1)]).walk?.name).toBe('Armature|mixamo');
  });

  it('keeps the hips on their spot, so a hit does not carry the model off its mark', () => {
    const c = pinRoot(clip('Hit_Reaction', 2, 90));
    const t = c.tracks[0]!;
    expect(Array.from(t.values)).toEqual([0, 1, 0, 0, 1, 0]);
    expect(Array.from(c.tracks[1]!.values)).toEqual([0, 1]);
  });

  it('stands in its stance while still, and walks at the walk rate while it crosses the floor', () => {
    const r = rigged(FULL());
    stepWalks(r.root, 0.1);
    expect(r.p.current).toBe('idle');
    r.g.position.x += 0.2;
    stepWalks(r.root, 0.1);
    expect(r.p.current).toBe('walk');
    expect(r.p.actions.walk!.time).toBeCloseTo(0.1 * WALK_RATE);
    stepWalks(r.root, 0.1);
    expect(r.p.current).toBe('idle');
  });

  it('plays a slice of a one-shot near its own speed, over the walk, then goes back to its stance (R14)', () => {
    const r = rigged(FULL());
    stepWalks(r.root, 0.1);
    expect(act(r.root, 'attack', 0.5)).toBe(true);
    r.g.position.x += 0.2;
    stepWalks(r.root, 0.25);
    expect(r.p.current).toBe('attack');
    const s = SLICES.Attack![0]!;
    expect(r.p.actions.attack!.time).toBeCloseTo(s.from + 0.25 * RATE_RANGE[1]);
    stepWalks(r.root, (s.to - s.from) / RATE_RANGE[1]);
    expect(r.p.once).toBeNull();
    expect(r.p.current).toBe('idle');
  });

  it('says when the blow of a slice lands, in stage seconds (R14)', () => {
    const r = rigged(FULL());
    const s = SLICES.Attack![0]!;
    const rate = Math.min(RATE_RANGE[1], (s.to - s.from) / 1);
    expect(actTimed(r.root, 'attack', 1)).toBeCloseTo((s.hit - s.from) / rate);
    expect(actTimed(new THREE.Group(), 'attack', 1)).toBeNull();
  });

  it('takes turns between the slices of a long clip (R14)', () => {
    const r = rigged([clip('Combat_Stance', 2), clip('Kung_Fu_Punch', 7.3)]);
    const starts = [0, 1, 2, 3].map(() => {
      act(r.root, 'attack', 0.8);
      return r.p.actions.attack!.time;
    });
    const list = SLICES.Kung_Fu_Punch!;
    expect(starts).toEqual([0, 1, 2, 3].map((i) => list[i % list.length]!.from));
    expect(sliceOf(clip('Something', 2), 0)).toEqual({ from: 0, to: 2, hit: 1 });
  });

  it('blends from one move into the next instead of popping (R14)', () => {
    const r = rigged(FULL());
    stepWalks(r.root, 0.5);
    act(r.root, 'hit', 0.6);
    stepWalks(r.root, BLEND / 2);
    expect(r.p.actions.idle!.getEffectiveWeight()).toBeGreaterThan(0);
    expect(r.p.actions.idle!.getEffectiveWeight()).toBeLessThan(1);
    stepWalks(r.root, BLEND);
    expect(r.p.actions.idle!.getEffectiveWeight()).toBe(0);
  });

  it('leaves a puppet without that move as it is', () => {
    const r = rigged([clip('walking', 1)]);
    expect(act(r.root, 'cheer', 1)).toBe(false);
    expect(r.p.once).toBeNull();
  });

  it('without a stance, snaps the walk back to its first pose when it stops', () => {
    const r = rigged([clip('walking', 1)]);
    stepWalks(r.root, 0.1);
    r.g.position.z += 0.3;
    stepWalks(r.root, 0.1);
    expect(r.p.mixer.time).toBeGreaterThan(0);
    stepWalks(r.root, 0.1);
    expect(r.p.mixer.time).toBe(0);
  });

  it('acts on every puppet in a crowd', () => {
    const a = rigged(FULL());
    const b = rigged(FULL());
    const crowd = new THREE.Group();
    crowd.add(a.root, b.root);
    act(crowd, 'hit', 0.6);
    expect([a.p.once, b.p.once]).toEqual<(Puppet['once'])[]>(['hit', 'hit']);
  });
});
