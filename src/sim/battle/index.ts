export * from './types';
export { AUDIENCE_HIT, AUDIENCE_HP_PCT, AUDIENCE_MAX, AUDIENCE_FLAIR_BONUS, BATTLE_VERSION, LAUGH, MIX, RATINGS, RECAP, RERUN, STATIC, TUNING } from './tuning';
export { roundsToGimmick, onReel } from './gimmicks';
export { EXTRAS_HP, FIGHTS, MAX_ROUNDS, WAVES, extras, laughTrack, staticMonster, theRecap, theRerun } from './fights';
export { MIXES, mixFor, type MixDef } from './mixes';
export {
  actionsFor,
  battleRules,
  colourIndex,
  finaleReady,
  initBattle,
  inputKey,
  isRerun,
  legalInputs,
  mixOf,
  readyHeroes,
  suitOf,
} from './rules';
