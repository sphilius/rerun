/**
 * R41: the trailers, playable from the home screen. The video files are too big for the game's 50 MB budget, so they are
 * not in the build: they stream from the GitHub Pages site (folder `trailers/`, published beside the game from
 * `site/trailers/`), the same address for the Pages copy and for the itch copy. With no network the player says so.
 */
export const TRAILER_BASE = 'https://sphilius.github.io/rerun/trailers/';

export interface Trailer {
  id: string;
  title: string;
  note: string;
  file: string;
  poster: string;
}

/** Newest first. */
export const TRAILERS: readonly Trailer[] = [
  {
    id: 'cut2',
    title: 'Trailer, cut 2',
    note: 'To the anime theme song, with the rebuilt cast. 45 s. 8 Dec 2026.',
    file: 'rerun-trailer-cut2.mp4',
    poster: 'rerun-trailer-cut2.jpg',
  },
  {
    id: 'cut1',
    title: 'Trailer, cut 1',
    note: 'The first cut, from before the show was renamed. 45 s. 5 Dec 2026.',
    file: 'rerun-trailer-cut1.mp4',
    poster: 'rerun-trailer-cut1.jpg',
  },
];

export const trailerUrl = (file: string): string => TRAILER_BASE + file;

export const OFFLINE_NOTE = 'The trailers stream from the web, and this copy cannot reach it right now. Try again when you are online.';
