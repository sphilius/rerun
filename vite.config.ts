/// <reference types="vitest" />
import { readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

/**
 * R63: files only the dev tools use (manifest entries with `devOnly: true`, such as the trailer's cover model)
 * are copied from public/ like everything else, then taken out of the release build. check-release.mjs checks.
 */
function dropDevOnlyAssets(outDir: string): Plugin {
  return {
    name: 'rerun-drop-dev-only-assets',
    closeBundle() {
      const manifest = JSON.parse(readFileSync('assets/manifest.json', 'utf8')) as { assets: { file: string; devOnly?: boolean }[] };
      for (const a of manifest.assets) if (a.devOnly) rmSync(join(outDir, 'assets', a.file), { force: true });
    },
  };
}

// Relative base so the build works from any static host path (OpenGame, GitHub Pages, itch.io, a local file server).
// R32: `vite build --mode release` is the build itch.io gets: the same game with the dev tools left out
// (see src/app/devtools.ts), written to dist-release/ so it never replaces the build in dist/.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: mode === 'release' ? [dropDevOnlyAssets('dist-release')] : [],
  define: {
    __DEV_TOOLS__: JSON.stringify(mode !== 'release'),
  },
  build: {
    target: 'es2022',
    outDir: mode === 'release' ? 'dist-release' : 'dist',
    assetsInlineLimit: 0,
    sourcemap: false,
  },
  test: {
    include: ['tests/**/*.test.ts'],
  },
}));
