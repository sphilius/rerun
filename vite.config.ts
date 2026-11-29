/// <reference types="vitest" />
import { defineConfig } from 'vite';

// Relative base so the build works from any static host path (OpenGame, GitHub Pages, a local file server).
export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    outDir: 'dist',
    assetsInlineLimit: 0,
    sourcemap: false,
  },
  test: {
    include: ['tests/**/*.test.ts'],
  },
});
