import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ASSET_INDEX } from '../src/app/assets/index.gen';
import { FILM_BASE, filmUrl, playFilm } from '../src/app/filmPlayer';
import { INTRO_CARD_FROM, INTRO_FILM, INTRO_SECONDS, OUTRO_FILM, OUTRO_SECONDS } from '../src/app/opening';

/**
 * R61: the episode intro and outro films play over the game's own music. R61.7: they stream from the Pages site
 * (`site/films/`, published beside the game like the trailers), so they add nothing to the build.
 */
describe('episode intro and outro films', () => {
  it('stream from the Pages site and are not in the build', () => {
    expect(filmUrl(INTRO_FILM, '')).toBe(`${FILM_BASE}intro.webm`);
    expect(filmUrl(OUTRO_FILM, '')).toBe(`${FILM_BASE}outro.webm`);
    expect(FILM_BASE).toMatch(/^https:\/\/sphilius\.github\.io\/rerun\/films\/$/);
    expect(ASSET_INDEX[INTRO_FILM]).toBeUndefined();
    expect(ASSET_INDEX[OUTRO_FILM]).toBeUndefined();
    expect(existsSync('site/films/intro.webm') && existsSync('site/films/outro.webm')).toBe(true);
  });
  it('the intro runs the theme song whole, the episode card over its last shot', () => {
    expect(INTRO_SECONDS).toBe(60);
    expect(INTRO_CARD_FROM).toBeGreaterThan(50);
    expect(INTRO_CARD_FROM).toBeLessThan(INTRO_SECONDS);
  });
  it('each film is as long as its song, within a second', () => {
    let probe = true;
    try {
      execFileSync('ffprobe', ['-version']);
    } catch {
      probe = false;
    }
    if (!probe) return;
    const len = (f: string) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' }));
    expect(Math.abs(len('site/films/intro.webm') - INTRO_SECONDS)).toBeLessThan(1);
    expect(Math.abs(len('site/films/outro.webm') - OUTRO_SECONDS)).toBeLessThan(1);
    expect(Math.abs(len('public/assets/music/outro.mp3') - OUTRO_SECONDS)).toBeLessThan(1);
  });
  it('a film that does not exist says so at once, so the caller shows its old titles', async () => {
    expect(filmUrl('film:none', '')).toBeNull();
    const root = { appendChild: () => undefined } as unknown as HTMLElement;
    await expect(playFilm(root, 'film:none', { music: 'music:theme', seconds: 1 })).resolves.toBe(false);
  });
});
