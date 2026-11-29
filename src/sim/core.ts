import { hashState } from './hash';

/**
 * The contract every episode's rules follow. `init` and `step` must be pure:
 * no clocks, no unseeded randomness, no I/O. State is plain data (numbers, strings,
 * booleans, arrays, objects) so it can be hashed, saved and sent to a server.
 */
export interface Rules<S, I> {
  readonly id: string;
  /** Bumped whenever a change would alter the outcome of an existing replay. */
  readonly version: number;
  init(seed: number): S;
  /** Throws IllegalInput when the input is not allowed in this state. */
  step(state: S, input: I): S;
  isOver(state: S): boolean;
  score(state: S): number;
}

export class IllegalInput extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'IllegalInput';
  }
}

/** Everything needed to reproduce a run: which rules, which version, the seed and the inputs. */
export interface Replay<I> {
  rules: string;
  version: number;
  seed: number;
  inputs: I[];
}

export interface ReplayResult<S> {
  state: S;
  score: number;
  over: boolean;
  hash: string;
  /** Number of inputs applied before the run ended or an input was rejected. */
  applied: number;
}

/**
 * Runs a replay from scratch. Rejects a replay made for other rules or another
 * version, and stops at the first illegal input, so a tampered replay can never
 * produce a score its inputs did not earn.
 */
export function runReplay<S, I>(rules: Rules<S, I>, replay: Replay<I>): ReplayResult<S> {
  if (replay.rules !== rules.id) throw new Error(`replay is for ${replay.rules}, not ${rules.id}`);
  if (replay.version !== rules.version) {
    throw new Error(`replay is version ${replay.version}; ${rules.id} is version ${rules.version}`);
  }
  let state = rules.init(replay.seed >>> 0);
  let applied = 0;
  for (const input of replay.inputs) {
    if (rules.isOver(state)) throw new IllegalInput(`input ${applied} arrives after the run ended`);
    state = rules.step(state, input);
    applied += 1;
  }
  return { state, score: rules.score(state), over: rules.isOver(state), hash: hashState(state), applied };
}
