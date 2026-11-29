import type { BattleInput } from '../sim/battle';
import { BadShareCode, type InputCodec } from './shareCode';

/**
 * Battle inputs as single bytes for share codes: the action in the high bits,
 * a colour index (0 red to 4 pink) in the low three. Bytes that name no action
 * are refused, so a code can only ever decode to a well-formed input; whether
 * that input is legal is the battle's call when the replay runs.
 */
const ACTS = ['strike', 'morph', 'play', 'distract', 'heal', 'mix', 'finale'] as const;

export const battleCodec: InputCodec<BattleInput> = {
  encode(input) {
    const act = ACTS.indexOf(input.act);
    if (act < 0) throw new Error(`cannot encode ${JSON.stringify(input)}`);
    const param = input.act === 'heal' ? input.target : input.act === 'mix' ? input.partner : 0;
    if (!Number.isInteger(param) || param < 0 || param > 4) throw new Error(`colour out of range in ${JSON.stringify(input)}`);
    return act * 8 + param;
  },
  decode(byte) {
    const act = ACTS[byte >> 3];
    const param = byte & 7;
    if (act === 'heal' && param <= 4) return { act, target: param };
    if (act === 'mix' && param <= 4) return { act, partner: param };
    if (act && act !== 'heal' && act !== 'mix' && param === 0) return { act };
    throw new BadShareCode(`byte ${byte} is not a battle input`);
  },
};
