import { describe, expect, it } from 'vitest';
import { existsSync, statSync } from 'node:fs';
import { TRAILER_BASE, TRAILERS, trailerUrl } from '../src/app/trailers';

// R41: the home screen's trailers stream from the Pages site, so the files live in site/trailers, outside the build's budget.
describe('the trailers on the home screen', () => {
  it('lists both cuts, newest first, each with a video and a poster in site/trailers', () => {
    expect(TRAILERS.map((t) => t.id)).toEqual(['cut2', 'cut1']);
    for (const t of TRAILERS) {
      for (const f of [t.file, t.poster]) {
        expect(existsSync(`site/trailers/${f}`), f).toBe(true);
        expect(statSync(`site/trailers/${f}`).size).toBeLessThan(95 * 1024 * 1024);
      }
    }
  });

  it('streams from one absolute https address, the same for the Pages and the itch copies', () => {
    expect(TRAILER_BASE).toMatch(/^https:\/\/sphilius\.github\.io\/rerun\/trailers\/$/);
    expect(trailerUrl('rerun-trailer-cut2.mp4')).toBe('https://sphilius.github.io/rerun/trailers/rerun-trailer-cut2.mp4');
  });

  it('keeps the video files out of the game build', () => {
    expect(existsSync('public/trailers')).toBe(false);
  });
});
