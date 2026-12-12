import { PILOT } from './pilot';
import { PREVIOUSLY_ON } from './previouslyOn';
import { CLIFFHANGER } from './cliffhanger';
import { TERMS_AND_CONDITIONS } from './termsAndConditions';
import { FINALE_PART_ONE } from './finalePartOne';
import { THE_NOTES } from './theNotes';
import { MASTER_TAPE } from './masterTape';
import { SERIES_FINALE } from './seriesFinale';
import type { EpisodeScript } from './types';

/** Every episode that has a script, by id (R50: the eight of Season 1). */
export const SCRIPTS: Record<string, EpisodeScript> = {
  pilot: PILOT,
  'previously-on': PREVIOUSLY_ON,
  cliffhanger: CLIFFHANGER,
  'terms-and-conditions': TERMS_AND_CONDITIONS,
  'finale-part-one': FINALE_PART_ONE,
  'the-notes': THE_NOTES,
  'master-tape': MASTER_TAPE,
  'series-finale': SERIES_FINALE,
};
