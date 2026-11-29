import type { BattleInput, BattleState, FightDef } from '../battle';
import type { RngState } from '../rng';

/**
 * One playable phase of an episode. Scenes (cold open, stinger, "next time on")
 * are not phases: they take no input, so they live in the story script and the
 * screen, and the simulation never sees them.
 */
export type PhaseDef = { kind: 'battle'; fight: FightDef };

export interface EpisodeDef {
  /** Lower-case id; the rules id becomes `ep-<id>`. */
  id: string;
  phases: readonly PhaseDef[];
  /** Retries the player gets on each phase after losing it, before the episode is lost. */
  retries: number;
}

/** After a lost phase: play it again from its start, with a fresh roll of the dice. */
export interface RetryInput {
  retry: true;
}

export type EpisodeInput = BattleInput | RetryInput;

export interface EpisodeState {
  episode: string;
  /** Index into the episode's phases. */
  phase: number;
  /** 0 on the first try of the current phase, 1 after one retry, and so on. */
  attempt: number;
  /** One base seed per phase, drawn at the start from the episode seed. */
  seeds: number[];
  battle: BattleState | null;
  /** Score of the phases already won. */
  banked: number;
  /** Score of each won phase, in order. */
  phaseScores: number[];
  /** Total retries used across the episode. */
  retries: number;
  outcome: 'ongoing' | 'won' | 'lost';
  rng: RngState;
}
