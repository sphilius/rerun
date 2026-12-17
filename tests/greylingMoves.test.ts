import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { ASSET_INDEX } from '../src/app/assets/index.gen';
import { poolsOf } from '../src/app/stage/models';
import { MASKS } from '../src/app/view/masks';

/** The clip names inside a GLB, read from its JSON chunk. */
const clipNames = (file: string): string[] => {
  const b = readFileSync(`public/assets/${file}`);
  const json = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')) as { animations?: { name: string }[] };
  return (json.animations ?? []).map((a) => a.name);
};

describe('R53.4 Greyling moves by mask', () => {
  it.each(MASKS)('the %s mask has its own idle, walk, attack, hit and fall', (mask) => {
    const file = ASSET_INDEX[`clips:greyling-${mask}`];
    expect(file).toBeTruthy();
    const pools = poolsOf(clipNames(file!).map((n) => new THREE.AnimationClip(n, 1, [])));
    (['idle', 'walk', 'attack', 'hit', 'fall'] as const).forEach((m) => expect(pools[m]?.length, m).toBeGreaterThan(0));
  });

  it('gives each mask its own clips file', () => {
    const sets = MASKS.map((m) => readFileSync(`public/assets/${ASSET_INDEX[`clips:greyling-${m}`]!}`).length);
    expect(new Set(sets).size).toBe(MASKS.length);
  });
});
