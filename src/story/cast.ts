import type { SpeakerId } from './types';

/** Who says what, by colour index for the heroes. Placeholders from the spine until the owner rewrites them. */
export const CAST = [
  { colour: 'Red', name: 'Dex Marlow', short: 'Dex', id: 'dex' },
  { colour: 'Blue', name: 'Priya Halvorsen', short: 'Priya', id: 'priya' },
  { colour: 'Yellow', name: 'Marisol "Sunny" Vega', short: 'Sunny', id: 'sunny' },
  { colour: 'Green', name: 'Theo Park', short: 'Theo', id: 'theo' },
  { colour: 'Pink', name: 'Bea Lindqvist', short: 'Bea', id: 'bea' },
] as const;

export const SHOW = { name: 'Prism Squad!', word: 'Refract!', service: 'Halcyon', titan: 'Prism Titan' } as const;

export const SPEAKERS: Record<SpeakerId, string> = {
  caption: '',
  dex: 'Dex',
  priya: 'Priya',
  sunny: 'Sunny',
  theo: 'Theo',
  bea: 'Bea',
  vance: 'Gordon Vance',
  director: 'Director',
  monster: 'Laugh Track',
  announcer: 'Announcer',
  guest: 'Guest',
};

/** The name over a line: the episode's own name for the speaker when it has one (its monster, its guest), else the default. */
export function speakerName(script: { speakers?: Partial<Record<SpeakerId, string>> } | undefined, who: SpeakerId): string {
  return script?.speakers?.[who] ?? SPEAKERS[who];
}
