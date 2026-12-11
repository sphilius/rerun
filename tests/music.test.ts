import { describe, expect, it } from 'vitest';
import { musicCues, musicEpisode, musicTracks, OUTRO, repeatFrom, seamless } from '../src/app/view/music';
import { hasAsset } from '../src/app/assets/assets';
import { SIGHTINGS } from '../src/sim/episode';

const set = (uses: string[]) => ({ has: (u: string) => uses.includes(u), uses });

describe('music by place (R34)', () => {
  it('each episode has its own story, grid and giant cues, with a shared fallback', () => {
    expect(musicCues({ kind: 'fight', episode: 'pilot' })).toEqual(['pilot-fight', 'fight']);
    expect(musicCues({ kind: 'giant', episode: 'cliffhanger' })).toEqual(['cliffhanger-giant', 'giant']);
    expect(musicCues({ kind: 'story', episode: 'series-finale' })).toEqual(['series-finale-story', 'story']);
    expect(musicCues({ kind: 'home' }).at(-1)).toBe('theme');
  });

  it('a sighting plays the music of the episode it opens after', () => {
    const s = SIGHTINGS[0]!;
    expect(musicEpisode(s.id)).toBe(s.after);
    expect(musicEpisode('pilot')).toBe('pilot');
  });

  it('a cue plays its bare file then its variants in number order, and falls back down the list', () => {
    const a = set(['music:pilot-fight-2', 'music:pilot-fight-10', 'music:pilot-fight', 'music:pilot-fight-1', 'music:pilot-fighter', 'music:fight']);
    expect(musicTracks(['pilot-fight', 'fight'], a.has, a.uses)).toEqual(['music:pilot-fight', 'music:pilot-fight-1', 'music:pilot-fight-2', 'music:pilot-fight-10']);
    const b = set(['music:fight-1', 'music:theme']);
    expect(musicTracks(['pilot-fight', 'fight'], b.has, b.uses)).toEqual(['music:fight-1']);
  });

  it('a fight with no file of its own stays quiet rather than loop the theme', () => {
    const c = set(['music:theme', 'music:theme-song']);
    expect(musicTracks(musicCues({ kind: 'fight', episode: 'pilot' }), c.has, c.uses)).toEqual([]);
    expect(musicTracks(musicCues({ kind: 'giant', episode: 'pilot' }), c.has, c.uses)).toEqual([]);
    expect(musicTracks(musicCues({ kind: 'home' }), c.has, c.uses)).toEqual(['music:theme']);
    expect(musicTracks(musicCues({ kind: 'city' }), c.has, c.uses)).toEqual(['music:theme']);
  });

  it("Evermore's theme repeats past its fanfare; other tracks from their start", () => {
    expect(repeatFrom('music:theme')).toBe(4);
    expect(repeatFrom('music:pilot-fight')).toBe(0);
  });

  it('R55: menus play the menu loop, falling back to the title loop then the theme', () => {
    expect(musicCues({ kind: 'menu' })).toEqual(['menu', 'home', 'theme']);
    const a = set(['music:home', 'music:theme']);
    expect(musicTracks(musicCues({ kind: 'menu' }), a.has, a.uses)).toEqual(['music:home']);
    const b = set(['music:home', 'music:menu', 'music:theme']);
    expect(musicTracks(musicCues({ kind: 'menu' }), b.has, b.uses)).toEqual(['music:menu']);
    expect(musicTracks(musicCues({ kind: 'home' }), b.has, b.uses)).toEqual(['music:home']);
  });

  it('R55: the title and menu loops wrap on themselves from the top; the outro ships', () => {
    expect(seamless('music:home')).toBe(true);
    expect(seamless('music:menu')).toBe(true);
    expect(seamless('music:pilot-fight')).toBe(false);
    expect(repeatFrom('music:home')).toBe(0);
    for (const use of ['music:home', 'music:menu', OUTRO]) expect(hasAsset(use)).toBe(true);
  });
});
