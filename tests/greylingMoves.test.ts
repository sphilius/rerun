import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { ASSET_INDEX } from '../src/app/assets/index.gen';
import { ownClips, poolsOf } from '../src/app/stage/models';
import { MASKS } from '../src/app/view/masks';

/** The clip names inside a GLB, read from its JSON chunk. */
const clipNames = (file: string): string[] => {
  const b = readFileSync(`public/assets/${file}`);
  const json = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')) as { animations?: { name: string }[] };
  return (json.animations ?? []).map((a) => a.name);
};

describe('R53.4 Greyling moves by mask', () => {
  const all = clipNames(ASSET_INDEX['clips:greylings']!).map((n) => new THREE.AnimationClip(n, 1, []));

  it.each(MASKS)('the %s mask has its own idle, walk, attack, hit and fall', (mask) => {
    const pools = poolsOf(ownClips(all, mask));
    (['idle', 'walk', 'attack', 'hit', 'fall'] as const).forEach((m) => expect(pools[m]?.length, m).toBeGreaterThan(0));
  });

  it('gives no mask another mask\'s moves', () => {
    MASKS.forEach((mask) => expect(ownClips(all, mask).map((c) => c.name).sort()).toEqual(['Attack', 'Hit_Reaction', 'Idle', 'Knock_Down', 'Walking']));
  });

  it('keeps every clip when no body is named', () => {
    expect(ownClips(all)).toHaveLength(all.length);
  });
});
