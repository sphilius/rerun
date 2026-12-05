/// <reference types="vitest" />
import { defineConfig } from 'vite';

// Relative base so the build works from any static host path (OpenGame, GitHub Pages, itch.io, a local file server).
// R32: `vite build --mode release` is the build itch.io gets: the same game with the dev tools left out
// (see src/app/devtools.ts), written to dist-release/ so it never replaces the build in dist/.
export default defineConfig(({ mode }) => ({
  base: './',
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
