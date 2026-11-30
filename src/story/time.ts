import type { EpisodeScript } from './types';

/** How many lines the player reads in an episode: scenes, phase intros, run-in lines (retake lines not counted). */
export function storyLines(script: EpisodeScript): { scenes: number; intros: number; arrivals: number } {
  return {
    scenes: script.scenes.reduce((n, s) => n + s.lines.length, 0),
    intros: script.order.reduce((n, st) => n + ('phase' in st ? st.intro.length : 'choice' in st ? st.prompt.length : 0), 0),
    arrivals: Object.values(script.arrivals).reduce((n, l) => n + (l?.length ?? 0), 0),
  };
}
