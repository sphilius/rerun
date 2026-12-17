import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { describe, expect, it } from 'vitest';
import { CIV_IDLES, POOLS, SLICES, SUIT_IDLES, TALK_OF, actTimed, idlesFor, poolsOf, puppetOf, seedOf, talkIdleOf, type Puppet } from '../src/app/stage/models';

/** A skeleton of one bone with clips of the given names, each a second long. */
function body(names: string[]): { root: THREE.Object3D; clips: THREE.AnimationClip[] } {
  const root = new THREE.Group();
  const hips = new THREE.Bone();
  hips.name = 'Hips';
  root.add(hips);
  const clips = names.map((n) => new THREE.AnimationClip(n, 4, [new THREE.QuaternionKeyframeTrack('Hips.quaternion', [0, 4], [0, 0, 0, 1, 0, 0, 0, 1])]));
  return { root, clips };
}

async function loadClips(file: string): Promise<THREE.AnimationClip[]> {
  const bytes = readFileSync(`public/assets/models/${file}`);
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), './');
  return gltf.animations;
}

describe('R22 posing pass', () => {
  it('ships every clip the pools and idles name, as clips that turn the bones', async () => {
    const all = (await Promise.all(['clips-hero.glb', 'clips-pose.glb', 'clips-fight.glb', 'clips-civ.glb', 'clips-suit-moves.glb'].map(loadClips))).flat();
    const names = new Set(all.map((c) => c.name));
    const wanted = [...SUIT_IDLES, ...CIV_IDLES, ...Object.values(POOLS).flat()];
    expect(wanted.filter((n) => !names.has(n))).toEqual([]);
    for (const c of all) {
      expect(c.tracks.some((t) => t.name.endsWith('.quaternion') && t.times.length > 1), c.name).toBe(true);
      const q = c.tracks.find((t) => t.name.endsWith('.quaternion') && t.times.length > 1)!;
      const len = Math.hypot(q.values[0]!, q.values[1]!, q.values[2]!, q.values[3]!);
      expect(len, c.name).toBeCloseTo(1, 2);
    }
  });

  it('times the blow of every new one-shot inside its slice and its clip', async () => {
    const fight = [...(await loadClips('clips-fight.glb')), ...(await loadClips('clips-pose.glb'))];
    for (const name of [...POOLS.attack!, ...POOLS.hit!, ...POOLS.cheer!]) {
      const clip = fight.find((c) => c.name === name);
      if (!clip) continue;
      for (const s of SLICES[name] ?? []) {
        expect(s.from, name).toBeLessThan(s.hit);
        expect(s.hit, name).toBeLessThan(s.to);
        expect(s.to, name).toBeLessThanOrEqual(clip.duration + 1e-3);
      }
    }
  });

  it('gives the suits and the street clothes their own idles', () => {
    expect(idlesFor('model:combo-a-colossus')).toBe(SUIT_IDLES);
    expect(idlesFor('model:civ-blue')).toBe(CIV_IDLES);
    expect(idlesFor('model:royce')).toBe(CIV_IDLES);
    expect(idlesFor('model:achrom')).toEqual([]);
  });

  it('keeps the named clips of each pool in order and falls back to the first clip that fits', () => {
    const { clips } = body(['Hit_Reaction', 'Right_Jab_from_Guard', 'Kung_Fu_Punch', 'Attack_2', 'Idle', 'Combat_Idle', 'Walking']);
    const pools = poolsOf(clips, SUIT_IDLES);
    expect(pools.attack!.map((c) => c.name)).toEqual(['Right_Jab_from_Guard']);
    expect(poolsOf(body(['Kung_Fu_Punch', 'Idle']).clips).attack!.map((c) => c.name)).toEqual(['Kung_Fu_Punch']);
    expect(pools.idle!.map((c) => c.name)).toEqual(['Combat_Idle', 'Idle']);
    expect(pools.walk!.map((c) => c.name)).toEqual(['Walking']);
    const monster = poolsOf(body(['Attack', 'Chest_Pound_Taunt', 'Walking_Woman']).clips);
    expect(monster.attack!.map((c) => c.name)).toEqual(['Attack']);
    expect(monster.cheer!.map((c) => c.name)).toEqual(['Chest_Pound_Taunt']);
  });

  it('stands a line of the same body in different idles and phases, the same every run', () => {
    const names = ['Combat_Idle', 'Idle', 'Long_Breathe_and_Look_Around', 'Idle_03', 'Combat_Stance'];
    const idle = (seed: number) => {
      const { root, clips } = body(names);
      const p = puppetOf(root, clips, { idles: SUIT_IDLES, seed });
      return { name: p.actions.idle!.getClip().name, time: p.playing!.time };
    };
    const line = [0, 1, 2, 3, 4].map((k) => idle(seedOf('model:extra') + k));
    expect(new Set(line.map((x) => x.name)).size).toBe(5);
    expect(idle(42)).toEqual(idle(42));
  });

  it('takes turns between blows, so a hero never throws the same one twice in a row', () => {
    const { root, clips } = body([...POOLS.attack!, 'Combat_Idle']);
    const p: Puppet = puppetOf(root, clips, { idles: SUIT_IDLES, seed: 3 });
    const g = new THREE.Group();
    g.add(root);
    root.userData.rig = p;
    const seen: string[] = [];
    for (let i = 0; i < POOLS.attack!.length * 2; i++) {
      expect(actTimed(g, 'attack', 0.7)).not.toBeNull();
      seen.push(p.actions.attack!.getClip().name);
    }
    seen.forEach((n, i) => i && expect(n).not.toBe(seen[i - 1]));
    expect(new Set(seen).size).toBe(POOLS.attack!.length);
  });
});

describe('R22 cast idles', () => {
  it('gives each of the five its own idle, in and out of the suit', async () => {
    const { IDLE_OF } = await import('../src/app/stage/models');
    const suits = ['red', 'blue', 'yellow', 'green', 'pink'].map((c) => SUIT_IDLES[IDLE_OF[`model:hero-${c}`]! % SUIT_IDLES.length]);
    const civs = ['red', 'blue', 'yellow', 'green', 'pink'].map((c) => CIV_IDLES[IDLE_OF[`model:civ-${c}`]! % CIV_IDLES.length]);
    expect(new Set(suits).size).toBe(5);
    expect(new Set(civs).size).toBe(5);
  });
});

describe('cutscene talking idles (CS.6)', () => {
  const civClips = (() => {
    const b = readFileSync('public/assets/models/clips-civ.glb');
    const j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()) as { animations?: { name: string }[] };
    return (j.animations ?? []).map((a) => a.name);
  })();

  it('every talking idle is a clip the street-clothes moves carry, and the five suits each take their own', () => {
    Object.values(TALK_OF).forEach((n) => expect(civClips).toContain(n));
    const suits = ['red', 'blue', 'yellow', 'green', 'pink'].map((c) => talkIdleOf(`hero-${c}`));
    expect(new Set(suits).size).toBe(5);
  });

  it('leaves the owner-flagged poses out: no Look_Around_Dumbfounded or Idle_02 hunch in a conversation', () => {
    expect(Object.values(TALK_OF)).not.toContain('Look_Around_Dumbfounded');
    expect(Object.values(TALK_OF)).not.toContain('Idle_02');
    expect(talkIdleOf('model:laugh-track')).toBeNull();
  });
});
