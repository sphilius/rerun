import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BODY_SHARE } from '../src/app/stage/models';

describe("Ground Knight's sword (R50)", () => {
  const file = readFileSync('public/assets/models/combo-ground-knight.glb');
  const gltf = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString('utf8'));

  it('ships the blade and the hilt as primitives of the body mesh, each skinned', () => {
    const names = gltf.meshes[0].primitives.map((p: { material: number }) => gltf.materials[p.material].name);
    expect(names).toContain('sword-blade');
    expect(names).toContain('sword-hilt');
    gltf.meshes[0].primitives.forEach((p: { attributes: Record<string, number> }) => {
      expect(p.attributes.JOINTS_0).toBeDefined();
      expect(p.attributes.WEIGHTS_0).toBeDefined();
    });
    expect(gltf.skins[0].joints).toHaveLength(24);
  });

  it('is fitted by its body, since the sword tip stands above the head', () => {
    expect(BODY_SHARE['model:combo-ground-knight']).toBeCloseTo(1.75 / 1.826);
  });
});
