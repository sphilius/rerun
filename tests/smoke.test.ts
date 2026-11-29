import { describe, expect, it } from 'vitest';
import pkg from '../package.json';

describe('build config', () => {
  it('pins exact dependency versions', () => {
    const all = { ...pkg.dependencies, ...pkg.devDependencies } as Record<string, string>;
    for (const [name, version] of Object.entries(all)) {
      expect(version, `${name} must be pinned`).toMatch(/^\d+\.\d+\.\d+$/);
    }
  });
});
