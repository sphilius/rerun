import type { EpisodeScript } from './types';
import { SCRIPTS } from './scripts';

/**
 * R11: the Greyling sightings, short side fights on the city map. Each opens
 * with a caption scene in its district and runs one fight. Keyed by the
 * sighting's id in src/sim/episode/sightings.ts.
 */
const sighting = (id: string, place: string, art: string, line: string, intro: string, home: string): EpisodeScript => ({
  episode: id,
  number: 0,
  title: `Sighting: ${place}`,
  scenes: [
    { id: 'sighted', beat: 1, art, chapter: 'Sighted', lines: [{ who: 'caption', text: line }] },
    { id: 'home', beat: 10, art, chapter: 'Home', lines: [{ who: 'caption', text: home }] },
  ],
  order: [{ scene: 'sighted' }, { phase: 0, beat: 6, chapter: 'The squads', intro: [{ who: 'caption', text: intro }] }, { scene: 'home' }],
  arrivals: {},
  retake: [{ who: 'caption', text: 'Rewind. Take two.' }],
});

export const SIGHTING_SCRIPTS: Record<string, EpisodeScript> = {
  'side-arcade-1': sighting(
    'side-arcade-1',
    'The Old Arcade',
    'arcade',
    'Grey figures in the old arcade, standing at machines that have been dark for twenty years.',
    'Two squads of Greylings between the cabinets. They are people from the 2006 audience: down them gently and they can still come home.',
    'The grey drains out of the ones still standing. A woman looks at the dark machines and asks who won the game.',
  ),
  'side-depot-1': sighting(
    'side-depot-1',
    'The Tram Depot',
    'tram',
    'A tram full of grey passengers, waiting for a driver who never came.',
    "Two squads on the platform. Down them, don't break them: every one of them had a ticket home in 2006.",
    'The ones still standing blink at the empty platform. One of them still has a ticket, dated 2006.',
  ),
  'side-funland-1': sighting(
    'side-funland-1',
    'Funland',
    'party',
    'Greylings in party hats at Funland, singing to nobody.',
    'Two squads among the balloons. Dolly knows this hall; mind the grey tiles.',
    'The party hats stay on. The grey comes off, and somebody asks Dolly for a song.',
  ),
  'side-tower-1': sighting(
    'side-tower-1',
    'Evermore Tower',
    'static',
    "Evermore's night guards report a crowd in the lobby. Nobody came through the doors.",
    "Two squads in the lobby, under the Evermore logo. Royce Myers's guards will not go near them.",
    'Two night guards walk the survivors out through the revolving doors, past the Evermore logo.',
  ),
  'side-arcade-2': sighting(
    'side-arcade-2',
    'The Old Arcade',
    'arcade',
    'The arcade lights are on. The high score table says 2006.',
    'Two squads at the machines again, bolder this time. Throw a hero past them if the aisle is blocked.',
    'The high score table goes dark. The people who were standing at it go home.',
  ),
  'side-depot-2': sighting(
    'side-depot-2',
    'The Tram Depot',
    'tram',
    'The grey tram is back, and this time it is moving.',
    'Two squads riding the grey tram in. Stop them on the platform.',
    'The grey tram stops for good. Its passengers get off, and walk.',
  ),
  'side-backlot-1': sighting(
    'side-backlot-1',
    'The Backlot',
    'studio',
    'After the finale, a last few wander the backlot, looking for the way out.',
    'Two squads on the backlot, the last of the stragglers. The whole crew is here for them.',
    'The last stragglers find the way out of the backlot at last.',
  ),
  'side-stage4-1': sighting(
    'side-stage4-1',
    'Stage 4',
    'stage4-reruns',
    'Stage 4 is dark. The bleachers are not empty.',
    'Two squads in the bleachers of Stage 4, where it began. Bring them down, and bring them home.',
    'The bleachers empty, the way they should have in 2006.',
  ),
};

/** The script for anything playable: a season episode or a sighting. */
export const playableScript = (id: string): EpisodeScript | undefined => SCRIPTS[id] ?? SIGHTING_SCRIPTS[id];
