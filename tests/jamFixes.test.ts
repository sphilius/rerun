import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { describe, expect, it } from 'vitest';
import { ASSET_INDEX } from '../src/app/assets/index.gen';
import { ATTACK_BLEND, BLEND, POOLS, SLICES, STRIDE_PER_HEIGHT, TURN_RATE, WALK_RATE, WALK_RATE_RANGE, canFall, clipsFor, modelReady, puppetOf, setDowned, stepWalks, walkRate, type Puppet } from '../src/app/stage/models';
import { CURTAIN_MAX_MS, MS_PER_METRE, RUN_IN_SPEED, STRIKE_REACH, reachOf, runInEase, runInMs, strikeGap } from '../src/app/stage/standby';
import { castOf } from '../src/app/view/shots';
import { OPENING_ASSETS } from '../src/app/view/prefetch';
import { playableScript } from '../src/story';

async function loadClips(file: string): Promise<THREE.AnimationClip[]> {
  const bytes = readFileSync(`public/assets/models/${file}`);
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), './');
  return gltf.animations;
}

/** How far the hips turn about the vertical across a slice of a clip, in degrees: a spin shows as a big turn. */
function hipsTurn(clip: THREE.AnimationClip, from: number, to: number): number {
  const t = clip.tracks.find((x) => x.name === 'Hips.quaternion');
  if (!t) return 0;
  const yaw = (i: number) => new THREE.Euler().setFromQuaternion(new THREE.Quaternion().fromArray(t.values, i * 4), 'YXZ').y;
  const keys = Array.from(t.times, (time, i) => ({ time, i })).filter((k) => k.time >= from && k.time <= to);
  if (keys.length < 2) return 0;
  const y0 = yaw(keys[0]!.i);
  return Math.max(...keys.map((k) => Math.abs(THREE.MathUtils.radToDeg(Math.atan2(Math.sin(yaw(k.i) - y0), Math.cos(yaw(k.i) - y0))))));
}

describe('R35 jam feedback: the limp-noodle blows', () => {
  it('throws only the four tight blows from guard on the board', () => {
    expect(POOLS.attack).toEqual(['Left_Jab_from_Guard', 'Right_Jab_from_Guard', 'Left_Hook_from_Guard', 'Right_Uppercut_from_Guard']);
  });

  it('keeps every board blow square: the hips never spin away from the monster inside its slice', async () => {
    const fight = await loadClips('clips-fight.glb');
    for (const name of POOLS.attack!) {
      const clip = fight.find((c) => c.name === name)!;
      expect(clip, name).toBeTruthy();
      for (const s of SLICES[name]!) expect(hipsTurn(clip, s.from, s.to), name).toBeLessThan(45);
    }
    const kick = fight.find((c) => c.name === 'Roundhouse_Kick')!;
    expect(hipsTurn(kick, SLICES.Roundhouse_Kick![0]!.from, SLICES.Roundhouse_Kick![0]!.to)).toBeGreaterThan(45);
  });

  it('snaps a blow up into its guard faster than other moves blend', () => {
    expect(ATTACK_BLEND).toBeLessThan(BLEND);
    expect(ATTACK_BLEND).toBeGreaterThan(0);
  });

  it('stops a strike at the monster\'s skin, never inside a broad monster', () => {
    expect(strikeGap(0.95, 0)).toBe(0.95);
    expect(strikeGap(0.95, 0.2)).toBe(0.95);
    expect(strikeGap(0.95, 0.85)).toBeCloseTo(0.85 + STRIKE_REACH);
    const wide = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.4, 1.2));
    expect(reachOf(wide)).toBeCloseTo((1.6 + 1.2) / 4);
    expect(reachOf(new THREE.Group())).toBe(0);
  });

  it('R37: measures a monster\'s reach from its trunk, not its outstretched arms, tail or puddle', () => {
    const monster = new THREE.Group();
    monster.add(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 2.6, 24, 12)));
    monster.children[0]!.position.y = 1.3;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.25, 0.25, 12, 2, 2));
    arm.position.set(1.4, 2.0, 0);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 2.4, 2, 2, 12));
    tail.position.set(0, 0.1, -1.6);
    const puddle = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.05, 32, 1));
    puddle.position.y = 0.03;
    monster.add(arm, tail, puddle);
    const reach = reachOf(monster);
    expect(reach).toBeGreaterThan(0.4);
    expect(reach).toBeLessThan(0.55);
    const box = new THREE.Box3().setFromObject(monster).getSize(new THREE.Vector3());
    expect((box.x + box.z) / 4).toBeGreaterThan(1.3);
    expect(strikeGap(0.95, reach)).toBeLessThan(1.05);
  });
});

describe('R35 jam feedback: no placeholders on screen', () => {
  it('prefetches only files the build ships, the Pilot\'s first heroes and monster among them', () => {
    expect(OPENING_ASSETS.filter((u) => !(u in ASSET_INDEX))).toEqual([]);
    for (const u of ['model:hero-red', 'model:hero-blue', 'model:laugh-track', 'clips:fight']) expect(OPENING_ASSETS).toContain(u);
  });

  it('counts a use with no file as ready, and one not yet fetched as not', () => {
    expect(modelReady('model:no-such-thing')).toBe(true);
    expect(modelReady('model:hero-red')).toBe(false);
  });

  it('lifts the stand-by card within ten seconds whatever happens', () => {
    expect(CURTAIN_MAX_MS).toBeGreaterThan(2000);
    expect(CURTAIN_MAX_MS).toBeLessThanOrEqual(10000);
  });

  it('never stands the model-less guest on a set: the Runner is heard, not shown as a capsule', () => {
    const pilot = playableScript('pilot')!;
    const threat = pilot.scenes.find((s) => s.id === 'threat')!;
    expect(threat.lines.some((l) => l.who === 'guest')).toBe(true);
    expect(castOf(threat)).toEqual(['bea']);
  });
});

/** A one-bone body with a walk, an idle and a fall, each a second long. */
function body(): THREE.Group {
  const root = new THREE.Group();
  const hips = new THREE.Bone();
  hips.name = 'Hips';
  root.add(hips);
  const clips = ['Walking', 'Idle', 'Knock_Down'].map((n) => new THREE.AnimationClip(n, 1, [new THREE.VectorKeyframeTrack('Hips.position', [0, 1], [0, 1, 0, 0, n === 'Knock_Down' ? 0.1 : 1, 0])]));
  const g = new THREE.Group();
  g.add(root);
  g.userData.rig = puppetOf(root, clips, { idles: ['Idle'], stride: STRIDE_PER_HEIGHT * 1.8 });
  return g;
}

describe('R35 jam feedback: no gliding', () => {
  it('plays the walk at the pace the body moves, inside its range, with slow steps for a turn on the spot', () => {
    const stride = STRIDE_PER_HEIGHT * 1.8;
    expect(walkRate(stride, stride)).toBeCloseTo(1);
    expect(walkRate(2 * stride, stride)).toBeCloseTo(2);
    expect(walkRate(100, stride)).toBe(WALK_RATE_RANGE[1]);
    expect(walkRate(0.01, stride)).toBe(WALK_RATE_RANGE[0]);
    expect(walkRate(0, stride, true)).toBe(TURN_RATE);
    expect(walkRate(1, 0)).toBe(WALK_RATE);
  });

  it('walks a tile at a pace the feet can keep, and runs in at a run, not a slide', () => {
    expect(1000 / MS_PER_METRE / (STRIDE_PER_HEIGHT * 1.85)).toBeLessThanOrEqual(WALK_RATE_RANGE[1]);
    expect(runInMs(6)).toBeGreaterThan(1500);
    expect(6 / (runInMs(6) / 1000)).toBeCloseTo(RUN_IN_SPEED, 1);
    expect(runInEase(0)).toBe(0);
    expect(runInEase(1)).toBeCloseTo(1);
    for (let k = 0; k < 1; k += 0.05) expect(runInEase(k + 0.05)).toBeGreaterThanOrEqual(runInEase(k));
  });

  it('steps a body round when it turns on the spot over several frames, but not on a snap of its facing', () => {
    const g = body();
    const p = g.userData.rig as Puppet;
    stepWalks(g, 1 / 60);
    expect(p.current).toBe('idle');
    g.rotation.y = 1.4;
    stepWalks(g, 1 / 60);
    expect(p.current).toBe('idle');
    for (let i = 0; i < 5; i++) {
      g.rotation.y += 0.06;
      stepWalks(g, 1 / 60);
    }
    expect(p.current).toBe('walk');
  });
});

describe('R35 jam feedback: real knockdowns', () => {
  it('ships the fall in the fight pack and lends it to the Greylings', async () => {
    const fight = await loadClips('clips-fight.glb');
    expect(POOLS.fall).toEqual(['Knock_Down', 'Shot_and_Fall_Backward']);
    expect(fight.some((c) => c.name === 'Knock_Down')).toBe(true);
    expect(clipsFor('model:extra')).toContain('clips:fight');
    expect(clipsFor('model:hero-red')).toContain('clips:fight');
    expect(clipsFor('model:civ-red')).toContain('clips:fight');
  });

  it('ends the fall with the hips low: the body is on the floor, not standing', async () => {
    const clip = (await loadClips('clips-fight.glb')).find((c) => c.name === 'Knock_Down')!;
    const t = clip.tracks.find((x) => x.name === 'Hips.position')!;
    const y0 = t.values[1]!;
    const y1 = t.values[t.values.length - 2]!;
    expect(y1).toBeLessThan(y0 * 0.5);
  });

  it('puts a body with a fall on the floor and keeps it there until it is stood up', () => {
    const g = body();
    const p = g.userData.rig as Puppet;
    expect(canFall(g)).toBe(true);
    expect(setDowned(g, true)).toBe(true);
    expect(p.down).toBe(true);
    for (let i = 0; i < 200; i++) stepWalks(g, 1 / 30);
    expect(p.current).toBe('fall');
    g.position.x += 1;
    stepWalks(g, 1 / 30);
    expect(p.current).toBe('fall');
    expect(setDowned(g, false)).toBe(true);
    expect(p.down).toBe(false);
    expect(p.current).toBe('idle');
  });

  it('leaves a body without a fall to the stage to tip over', () => {
    const g = new THREE.Group();
    expect(setDowned(g, true)).toBe(false);
    expect(canFall(g)).toBe(false);
  });
});
