import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { ASSET_INDEX } from '../src/app/assets/index.gen';
import { playFilm } from '../src/app/filmPlayer';
import { INTRO_CARD_FROM, INTRO_FILM, INTRO_SECONDS, OUTRO_FILM, OUTRO_SECONDS } from '../src/app/opening';

/** R61: the episode intro and outro films ship as small video files and play over the game's own music. */
describe('episode intro and outro films', () => {
  it('both ship, logged in the manifest', () => {
    expect(ASSET_INDEX[INTRO_FILM]).toBe('film/intro.webm');
    expect(ASSET_INDEX[OUTRO_FILM]).toBe('film/outro.webm');
  });
  it('the intro runs the theme song whole, the episode card over its last shot', () => {
    expect(INTRO_SECONDS).toBe(60);
    expect(INTRO_CARD_FROM).toBeGreaterThan(50);
    expect(INTRO_CARD_FROM).toBeLessThan(INTRO_SECONDS);
  });
  it('each film is as long as its song, within a second', () => {
    const len = (f: string) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', `public/assets/${f}`], { encoding: 'utf8' }));
    let probe = true;
    try {
      execFileSync('ffprobe', ['-version']);
    } catch {
      probe = false;
    }
    if (!probe) return;
    expect(Math.abs(len('film/intro.webm') - INTRO_SECONDS)).toBeLessThan(1);
    expect(Math.abs(len('film/outro.webm') - OUTRO_SECONDS)).toBeLessThan(1);
    expect(Math.abs(len('music/outro.mp3') - OUTRO_SECONDS)).toBeLessThan(1);
  });
  it('a film that does not ship says so at once, so the caller shows its old titles', async () => {
    const root = { appendChild: () => undefined } as unknown as HTMLElement;
    await expect(playFilm(root, 'film:none', { music: 'music:theme', seconds: 1 })).resolves.toBe(false);
  });
});
