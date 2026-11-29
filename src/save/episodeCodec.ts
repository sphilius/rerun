import type { EpisodeInput } from '../sim/episode';
import { isGiantInput, isRetry } from '../sim/episode';
import { GIANT_ACTIONS } from '../sim/giant';
import { battleCodec } from './battleCodec';
import { BadShareCode, type InputCodec } from './shareCode';

/**
 * Episode inputs as single bytes. Battle inputs keep their battle bytes (0 to
 * 78); the Titan's punch, guard, charge and finisher are 128 to 131; a retry
 * after a lost phase is 240. Whether an input is legal is the
 * episode's call when the replay runs.
 */
export const RETRY_BYTE = 0xf0;
export const GIANT_BASE = 0x80;

export const episodeCodec: InputCodec<EpisodeInput> = {
  encode(input) {
    if (isRetry(input)) return RETRY_BYTE;
    if (isGiantInput(input)) {
      const k = GIANT_ACTIONS.indexOf(input.titan);
      if (k < 0) throw new Error(`cannot encode ${JSON.stringify(input)}`);
      return GIANT_BASE + k;
    }
    return battleCodec.encode(input);
  },
  decode(byte) {
    if (byte === RETRY_BYTE) return { retry: true };
    if (byte >= GIANT_BASE && byte < GIANT_BASE + GIANT_ACTIONS.length) return { titan: GIANT_ACTIONS[byte - GIANT_BASE]! };
    if (byte >= 0x80) throw new BadShareCode(`byte ${byte} is not an episode input`);
    return battleCodec.decode(byte);
  },
};
