import type { BattleInput } from '../sim/battle';
import { BadShareCode, type InputCodec } from './shareCode';

/**
 * Battle inputs as single bytes for share codes: the acting hero's colour
 * (0 red to 4 pink) times 16, plus the action: 0 strike, 1 morph, 2 play,
 * 3 distract, 4 to 8 heal a colour, 9 to 13 mix with a colour, 14 finale.
 * Only those 75 bytes decode, so a code can only ever give well-formed inputs;
 * whether an input is legal is the battle's call when the replay runs.
 */
const SIMPLE = ['strike', 'morph', 'play', 'distract'] as const;
const HEAL = 4;
const MIX = 9;
const FINALE = 14;

const colourOk = (c: unknown): c is number => Number.isInteger(c) && (c as number) >= 0 && (c as number) <= 4;

export const battleCodec: InputCodec<BattleInput> = {
  encode(input) {
    if (!colourOk(input.hero)) throw new Error(`hero out of range in ${JSON.stringify(input)}`);
    let code: number;
    if (input.act === 'heal') {
      if (!colourOk(input.target)) throw new Error(`colour out of range in ${JSON.stringify(input)}`);
      code = HEAL + input.target;
    } else if (input.act === 'mix') {
      if (!colourOk(input.partner)) throw new Error(`colour out of range in ${JSON.stringify(input)}`);
      code = MIX + input.partner;
    } else if (input.act === 'finale') {
      code = FINALE;
    } else if (input.act === 'move' || input.act === 'guard') {
      throw new Error(`cannot encode a move yet: ${JSON.stringify(input)}`);
    } else {
      code = SIMPLE.indexOf(input.act);
      if (code < 0) throw new Error(`cannot encode ${JSON.stringify(input)}`);
    }
    return input.hero * 16 + code;
  },
  decode(byte) {
    const hero = byte >> 4;
    const code = byte & 15;
    if (hero > 4 || code > FINALE) throw new BadShareCode(`byte ${byte} is not a battle input`);
    if (code < HEAL) return { hero, act: SIMPLE[code]! };
    if (code < MIX) return { hero, act: 'heal', target: code - HEAL };
    if (code < FINALE) return { hero, act: 'mix', partner: code - MIX };
    return { hero, act: 'finale' };
  },
};
