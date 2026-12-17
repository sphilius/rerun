import type { SpeakerId } from './types';
import { COLOSSUS } from '../sim/names';

/** Who says what, by colour index for the heroes. Placeholders from the spine until the owner rewrites them. */
export const CAST = [
  { colour: 'Red', name: 'Marco Reyes', short: 'Marco', id: 'dex' },
  { colour: 'Blue', name: 'Ingrid Lundorf', short: 'Ingrid', id: 'priya' },
  { colour: 'Yellow', name: 'Dolores "Dolly" Albright', short: 'Dolly', id: 'sunny' },
  { colour: 'Green', name: 'Leon Thompson', short: 'Leon', id: 'theo' },
  { colour: 'Pink', name: 'Keisha Moore', short: 'Keisha', id: 'bea' },
] as const;

export const SHOW = { name: 'Spectrum Five!', word: 'Colorburst!', service: 'Evermore', titan: COLOSSUS } as const;

export const SPEAKERS: Record<SpeakerId, string> = {
  caption: '',
  dex: 'Marco',
  priya: 'Ingrid',
  sunny: 'Dolly',
  theo: 'Leon',
  bea: 'Keisha',
  vance: 'Royce Myers',
  achrom: 'Lord Achrom',
  director: 'Director',
  monster: 'Solvent',
  announcer: 'Announcer',
  guest: 'Guest',
  greyling: 'A Greyling',
};

/** The name over a line: the episode's own name for the speaker when it has one (its monster, its guest), else the default. */
export function speakerName(script: { speakers?: Partial<Record<SpeakerId, string>> } | undefined, who: SpeakerId): string {
  return script?.speakers?.[who] ?? SPEAKERS[who];
}
