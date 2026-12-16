import type { BattleInput, BattleState, Colour, Crew, FightDef, MixId } from '../battle';
import type { GiantDef, GiantInput, GiantState } from '../giant';
import type { RngState } from '../rng';

/**
 * One playable phase of an episode. Scenes (cold open, stinger, "next time on")
 * are not phases: they take no input, so they live in the story script and the
 * screen, and the simulation never sees them.
 */
export type PhaseDef = { kind: 'battle'; fight: FightDef } | { kind: 'giant'; giant: GiantDef };

export interface EpisodeDef {
  /** Lower-case id; the rules id becomes `ep-<id>`. */
  id: string;
  phases: readonly PhaseDef[];
  /** Retries the player gets on each phase after losing it, before the episode is lost. */
  retries: number;
  /** The episode reads the ratings-feed dial (R4.4, from episode 3): last week's ratings set its audience. */
  dial?: boolean;
  /** The audience level it was built for, 0 to 3; part of the rules id, so a share code replays the same monsters. */
  audience?: number;
  /**
   * R6: the episode ends on a choice after its last phase (the finale, beat 9):
   * end the broadcast (the true ending, no bonus) or go for record ratings,
   * which adds `recordPct` % of the episode's ratings.
   */
  choice?: { recordPct: number };
  /** R6: Loopwyrm's reel this episode was built with (`withReel`); part of the rules id. Absent on an episode as written. */
  reel?: readonly MixId[];
  /** R42: the crew's jobs and rank skills it was built with (`withCrew`); part of the rules id. Absent plays as written. */
  crew?: Crew;
  /**
   * R50, Royce's notes (episodes 2 to 5): how many Greylings Royce asks the crew
   * to finish on camera. Win the episode with that many finished and Evermore
   * pays NOTE_BONUS ratings; the season counts the notes kept.
   */
  note?: number;
  /** R50: Achrom's ash soldiers it was built with (`withAsh`); part of the rules id. Absent plays as written. */
  ash?: number;
  /** R62: built with friendly fire off (`withFriendlyFire`); part of the rules id. Absent: on. */
  friendlyFire?: false;
}

/** After a lost phase: play it again from its start, with a fresh roll of the dice. */
export interface RetryInput {
  retry: true;
}

/** After a won phase: go on to the next one. The won phase stays on screen until then. */
export interface NextInput {
  next: true;
}

/** R6: the finale's choice, after the last phase is won. */
export type Ending = 'end' | 'record';
export interface ChoiceInput {
  ending: Ending;
}

/**
 * R43, the Retake (owner OK, 9 Dec; Into the Breach's Reset Turn in TV words):
 * once an episode, mid-fight, reshoot the round from its start. The dice come
 * out the same, so the same moves land the same way: what changes is the plan.
 */
export interface RetakeInput {
  retake: true;
}

export type EpisodeInput = BattleInput | GiantInput | RetryInput | NextInput | ChoiceInput | RetakeInput;

/**
 * The episode's report card: how the mission went, kept apart from ratings
 * (popularity) so a hero rank can later weigh both (owner's idea C, 29 Nov).
 * Counts cover every attempt, retries included.
 */
export interface ReportCard {
  /** Ratings of the won phases: the popularity side. */
  ratings: number;
  rounds: number;
  inputs: number;
  retries: number;
  heroesDowned: number;
  suitBreaks: number;
  /** Damage the team took, in HP. */
  damageTaken: number;
  /** Distinct colour mixes used across the episode. */
  mixesFound: string[];
  finales: number;
  cityDamage: number;
  buildingsSaved: number;
  buildingsLost: number;
  /**
   * R8.13, who comes home: the ids of the Greylings this run met on the board
   * in its won fights, and of those it destroyed (finished for the cameras).
   * Only the destroyed never come home. Absent in an episode with no squads.
   */
  greylings?: { met: number[]; lost: number[]; finished?: number[] };
  /** R50: Royce's note's bonus, already counted in `ratings`; absent when the episode has no note or it was not kept. */
  noteBonus?: number;
  /** R6: the ending chosen in an episode that ends on a choice; absent otherwise, so earlier episodes hash as before. */
  ending?: Ending;
  /** R6: the record-ratings bonus, already counted in `ratings`. */
  recordBonus?: number;
  /** R59: camera crews lost in the ground fights (absent: none). The giant fight's close-up needs every crew kept. */
  camerasLost?: number;
}

export interface EpisodeState {
  episode: string;
  /** Index into the episode's phases. */
  phase: number;
  /** 0 on the first try of the current phase, 1 after one retry, and so on. */
  attempt: number;
  /** One base seed per phase, drawn at the start from the episode seed. */
  seeds: number[];
  /** The current phase's state: a battle or a giant fight. */
  battle: BattleState | null;
  giant: GiantState | null;
  /**
   * R33: the heroes who were in their suits when the last fight was won, in colour order. They start the episode's
   * next fight suited, and a retry of that fight starts the same way; a giant fight leaves the list as it is.
   */
  suited: Colour[];
  /**
   * R49.4: each hero's HP at the end of the episode's last won fight, carried
   * into the next one (owner, 9 Dec: the monster fight does not reset the
   * Greyling bout's damage). A retry of a fight starts from the same HP; a hero
   * who has not fought yet is absent and starts full. Absent until a fight is won.
   */
  hp?: Partial<Record<Colour, number>>;
  /** Score of the phases already won. */
  banked: number;
  /** Score of each won phase, in order. */
  phaseScores: number[];
  /** Total retries used across the episode. */
  retries: number;
  report: ReportCard;
  outcome: 'ongoing' | 'won' | 'lost';
  rng: RngState;
  /** R43: the fight as it stood when this round began, and the inputs made since; absent outside a fight. */
  roundStart?: { battle: BattleState; inputs: number };
  /** R43: the episode's one Retake is spent. */
  retaken?: boolean;
}
