import { sightingById } from '../../sim/episode';

/**
 * R34: which music plays where. Each place names cues, best first; a cue is
 * one or more files (`music:<cue>`, or variants `music:<cue>-1`, `-2`, ...)
 * played in turn with crossfades, so a fight does not hear the same short
 * loop again and again. A place whose cues have no file falls back down its
 * list, and a fight with nothing to play stays quiet rather than reuse the
 * theme. Pure, so the choices are tested; src/app/audio.ts plays them.
 */
export type MusicPlace =
  /** Evermore's home screen, the first screen: the title loop. */
  | { kind: 'home' }
  /** R55: the screens opened from home (settings, the Crew room, the Director's Room). */
  | { kind: 'menu' }
  | { kind: 'city' }
  /** The scenes between fights. */
  | { kind: 'story'; episode: string }
  /** The crew on the grid against Greylings, a monster or Achrom. */
  | { kind: 'fight'; episode: string }
  /** Full Spectrum, the giant robot, against a grown monster. */
  | { kind: 'giant'; episode: string };

/** The season episode whose music a play uses: a sighting borrows the episode it opens after. */
export function musicEpisode(id: string): string {
  return sightingById(id)?.after ?? id;
}

/** The cues for a place, best first. */
export function musicCues(place: MusicPlace): string[] {
  switch (place.kind) {
    case 'home':
      return ['home', 'theme'];
    case 'menu':
      return ['menu', 'home', 'theme'];
    case 'city':
      return ['city', 'home', 'theme'];
    case 'story':
      return [`${musicEpisode(place.episode)}-story`, 'story'];
    case 'fight':
      return [`${musicEpisode(place.episode)}-fight`, 'fight'];
    case 'giant':
      return [`${musicEpisode(place.episode)}-giant`, 'giant'];
  }
}

/** The files of the first cue that has any, in play order: the bare cue first, then its numbered variants. */
export function musicTracks(cues: readonly string[], has: (use: string) => boolean, uses: readonly string[]): string[] {
  for (const cue of cues) {
    const variant = new RegExp(`^music:${cue.replace(/[-]/g, '\\-')}-(\\d+)$`);
    const numbered = uses
      .map((u) => [u, variant.exec(u)?.[1]] as const)
      .filter((x): x is readonly [string, string] => x[1] !== undefined)
      .sort((a, b) => Number(a[1]) - Number(b[1]))
      .map(([u]) => u);
    const list = [...(has(`music:${cue}`) ? [`music:${cue}`] : []), ...numbered];
    if (list.length) return list;
  }
  return [];
}

/** Seconds two tracks overlap when one hands over to the next, or a track to its own start. */
export const CROSSFADE = 3;

/** Where a track starts, and starts again on a repeat: Evermore's theme past its opening fanfare, so the seam is not the intro again. */
export function repeatFrom(use: string): number {
  return use === 'music:theme' ? 4 : 0;
}

/** R55: tracks cut bar-exact to loop on themselves: they wrap with no crossfade, so the beat never stumbles at the seam. */
export function seamless(use: string): boolean {
  return use === 'music:home' || use === 'music:menu';
}

/** R55: the end card's music, played once over the wrap of a won episode. */
export const OUTRO = 'music:outro';
