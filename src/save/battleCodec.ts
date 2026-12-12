import type { BattleInput } from '../sim/battle';
import { isTile } from '../sim/battle/grid';
import { BadShareCode, type InputCodec } from './shareCode';

/**
 * Battle inputs for share codes (codec 3, R8.6). An action is one byte: the
 * acting hero's colour (0 red to 4 pink) times 24, plus the action: 0 strike
 * the monster, 1 and 2 strike Greyling squad 1 or 2, 3 morph, 4 play, 5
 * distract, 6 to 10 heal a colour, 11 to 15 mix with a colour, 16 finale, 17
 * guard, 18 and 19 strike violet shard 1 or 2 (R9.2). A move on the board is two bytes: 224 plus the hero, then the tile
 * (0 to 35). A throw (R9.3) is two bytes too: 229 plus the hero, then who
 * times 36 plus the tile, where who is an ally's colour (0 to 4) or a squad
 * (5 or 6). R40: 20 is overwatch, and a blaster shot is two bytes, 234 plus
 * the hero, then the direction (0 to 3). R49.3: Greylings are single units,
 * up to 14 a fight: striking one is two bytes, 208 plus the hero, then the
 * Greyling (0 to 13); throwing one is 213 plus the hero, then the Greyling
 * times 36 plus the tile for Greylings 0 to 6, or 252 and a third byte, the
 * Greyling less 7 times 36 plus the tile, for Greylings 7 to 13 (so a share
 * code of a long fight still fits a QR code); codes 1 and 2 no longer decode, and a throw's who is only an
 * ally (0 to 4). R46.1: 21 patches up the camera
 * operator next to the hero (heal target 5); 22 covers them (R49.2). Only those bytes decode, so a code can only ever give
 * well-formed inputs; whether an input is legal is the battle's call when the
 * replay runs.
 */
const PER_HERO = 24;
const STRIKE = 0;
const SIMPLE = { morph: 3, play: 4, distract: 5, guard: 17, watch: 20 } as const;
const HEAL = 6;
const MIX = 11;
const FINALE = 16;
const SHARD = 18;
const CREW = 21;
const COVER = 22;
const LAST = 22;
export const MOVE_BASE = 0xe0;
export const THROW_BASE = 0xe5;
export const SHOOT_BASE = 0xea;
export const GREY_STRIKE_BASE = 0xd0;
export const GREY_THROW_BASE = 0xd5;
const GREYLINGS = 14;
/** R49.3: Greyling throws whose Greyling and tile fit in one byte (7 times 36 is 252); the rest take an escape byte. */
const GREY_PACKED = 7;
const GREY_ESCAPE = GREY_PACKED * 36;
const SHARD_TARGET = 20;
const GREYLING_WHO = 5;

const colourOk = (c: unknown): c is number => Number.isInteger(c) && (c as number) >= 0 && (c as number) <= 4;

export const battleCodec: InputCodec<BattleInput> = {
  encode(input) {
    if (!colourOk(input.hero)) throw new Error(`hero out of range in ${JSON.stringify(input)}`);
    let code: number;
    switch (input.act) {
      case 'move':
        if (!isTile(input.to)) throw new Error(`tile out of range in ${JSON.stringify(input)}`);
        return [MOVE_BASE + input.hero, input.to];
      case 'throw':
        if (!isTile(input.to) || !Number.isInteger(input.who) || input.who < 0 || input.who >= GREYLING_WHO + GREYLINGS) throw new Error(`throw out of range in ${JSON.stringify(input)}`);
        if (input.who >= GREYLING_WHO) {
          const k = input.who - GREYLING_WHO;
          return k < GREY_PACKED ? [GREY_THROW_BASE + input.hero, k * 36 + input.to] : [GREY_THROW_BASE + input.hero, GREY_ESCAPE, (k - GREY_PACKED) * 36 + input.to];
        }
        return [THROW_BASE + input.hero, input.who * 36 + input.to];
      case 'shoot':
        if (!Number.isInteger(input.dir) || input.dir < 0 || input.dir > 3) throw new Error(`direction out of range in ${JSON.stringify(input)}`);
        return [SHOOT_BASE + input.hero, input.dir];
      case 'strike': {
        const t = input.target ?? 0;
        if (!Number.isInteger(t) || t < 0 || t > SHARD_TARGET + 1 || (t > GREYLINGS && t < SHARD_TARGET)) throw new Error(`target out of range in ${JSON.stringify(input)}`);
        if (t >= 1 && t < SHARD_TARGET) return [GREY_STRIKE_BASE + input.hero, t - 1];
        code = t >= SHARD_TARGET ? SHARD + t - SHARD_TARGET : STRIKE;
        break;
      }
      case 'heal':
        if (input.target === 5) {
          code = CREW;
          break;
        }
        if (!colourOk(input.target)) throw new Error(`colour out of range in ${JSON.stringify(input)}`);
        code = HEAL + input.target;
        break;
      case 'mix':
        if (!colourOk(input.partner)) throw new Error(`colour out of range in ${JSON.stringify(input)}`);
        code = MIX + input.partner;
        break;
      case 'finale':
        code = FINALE;
        break;
      case 'morph':
      case 'play':
      case 'distract':
      case 'guard':
      case 'watch':
        code = SIMPLE[input.act];
        break;
      case 'cover':
        code = COVER;
        break;
      default:
        throw new Error(`cannot encode ${JSON.stringify(input)}`);
    }
    return input.hero * PER_HERO + code;
  },
  decode(byte, take) {
    if (byte >= MOVE_BASE && byte < MOVE_BASE + 5) {
      const to = take ? take() : -1;
      if (!isTile(to)) throw new BadShareCode(`move to ${to} is not a tile`);
      return { hero: byte - MOVE_BASE, act: 'move', to };
    }
    if (byte >= THROW_BASE && byte < THROW_BASE + 5) {
      const n = take ? take() : -1;
      const who = Math.floor(n / 36);
      const to = n % 36;
      if (!Number.isInteger(n) || n < 0 || who >= GREYLING_WHO) throw new BadShareCode(`throw byte ${n} is not a unit and a tile`);
      return { hero: byte - THROW_BASE, act: 'throw', who, to };
    }
    if (byte >= GREY_STRIKE_BASE && byte < GREY_STRIKE_BASE + 5) {
      const k = take ? take() : -1;
      if (!Number.isInteger(k) || k < 0 || k >= GREYLINGS) throw new BadShareCode(`Greyling ${k} is not on any board`);
      return { hero: byte - GREY_STRIKE_BASE, act: 'strike', target: k + 1 };
    }
    if (byte >= GREY_THROW_BASE && byte < GREY_THROW_BASE + 5) {
      let n = take ? take() : -1;
      let base = 0;
      if (n === GREY_ESCAPE) {
        n = take ? take() : -1;
        base = GREY_PACKED;
      } else if (n > GREY_ESCAPE) n = -1;
      const k = base + Math.floor(n / 36);
      const to = n % 36;
      if (!Number.isInteger(n) || n < 0 || n >= GREY_ESCAPE || k >= GREYLINGS) throw new BadShareCode(`Greyling throw byte ${n} is not a Greyling and a tile`);
      return { hero: byte - GREY_THROW_BASE, act: 'throw', who: GREYLING_WHO + k, to };
    }
    if (byte >= SHOOT_BASE && byte < SHOOT_BASE + 5) {
      const dir = take ? take() : -1;
      if (!Number.isInteger(dir) || dir < 0 || dir > 3) throw new BadShareCode(`shot direction ${dir} is not one of the four`);
      return { hero: byte - SHOOT_BASE, act: 'shoot', dir };
    }
    const hero = Math.floor(byte / PER_HERO);
    const code = byte % PER_HERO;
    if (hero > 4 || code > LAST) throw new BadShareCode(`byte ${byte} is not a battle input`);
    if (code === STRIKE) return { hero, act: 'strike' };
    if (code <= 2) throw new BadShareCode(`byte ${byte} is an old squad strike`);
    if (code === SIMPLE.morph) return { hero, act: 'morph' };
    if (code === SIMPLE.play) return { hero, act: 'play' };
    if (code === SIMPLE.distract) return { hero, act: 'distract' };
    if (code === SIMPLE.guard) return { hero, act: 'guard' };
    if (code === SIMPLE.watch) return { hero, act: 'watch' };
    if (code === CREW) return { hero, act: 'heal', target: 5 };
    if (code === COVER) return { hero, act: 'cover' };
    if (code >= SHARD && code < SHARD + 2) return { hero, act: 'strike', target: code - SHARD + SHARD_TARGET };
    if (code < MIX) return { hero, act: 'heal', target: code - HEAL };
    if (code < FINALE) return { hero, act: 'mix', partner: code - MIX };
    return { hero, act: 'finale' };
  },
};
