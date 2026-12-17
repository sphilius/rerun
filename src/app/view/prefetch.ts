/**
 * R35 (jam feedback: the first fight opened on capsule heroes and a purple blob while the models loaded): the files
 * the Pilot's cold open and first fight put on screen, fetched while the home screen is up so they are in by the
 * time the player presses Play. Fetching is bytes only: nothing is parsed and three.js stays out of the home chunk.
 */
export const OPENING_ASSETS: readonly string[] = [
  'model:hero-red',
  'model:hero-blue',
  'model:laugh-track',
  'clips:hero',
  'clips:pose',
  'clips:fight',
  'clips:stance',
  'clips:monster',
  'model:civ-red',
  'model:civ-blue',
  'clips:civ',
  'model:extra',
  'model:greyling-crying',
  'model:greyling-angry',
  'model:greyling-disgusted',
  'model:greyling-scared',
];

/** R35: how long after the home screen draws the prefetch starts, so the screen's own pictures load first. */
export const PREFETCH_AFTER_MS = 1200;
