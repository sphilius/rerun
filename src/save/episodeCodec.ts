import type { EpisodeInput } from '../sim/episode';
import { isRetry } from '../sim/episode';
import { battleCodec } from './battleCodec';
import { BadShareCode, type InputCodec } from './shareCode';

/**
 * Episode inputs as single bytes. Battle inputs keep their battle bytes (0 to
 * 78); a retry after a lost phase is 240. Whether an input is legal is the
 * episode's call when the replay runs.
 */
export const RETRY_BYTE = 0xf0;

export const episodeCodec: InputCodec<EpisodeInput> = {
  encode(input) {
    if (isRetry(input)) return RETRY_BYTE;
    return battleCodec.encode(input);
  },
  decode(byte) {
    if (byte === RETRY_BYTE) return { retry: true };
    if (byte >= 0x80) throw new BadShareCode(`byte ${byte} is not an episode input`);
    return battleCodec.decode(byte);
  },
};
