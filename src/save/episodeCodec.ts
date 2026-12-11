import type { EpisodeInput } from '../sim/episode';
import { isChoice, isGiantInput, isNext, isRetake, isRetry } from '../sim/episode';
import { GIANT_ACTIONS } from '../sim/giant';
import { FORMS, LOADOUTS, isForm, isLoadout } from '../sim/garage';
import { GREY_STRIKE_BASE, GREY_THROW_BASE, MOVE_BASE, SHOOT_BASE, THROW_BASE, battleCodec } from './battleCodec';
import { BadShareCode, type InputCodec } from './shareCode';

/**
 * Episode inputs as bytes. Battle inputs keep their battle bytes (0 to 119,
 * and moves 224 to 228 plus a tile byte, R8.6; throws 229 to 233 plus a unit-and-tile byte, R9.3; blaster shots 234 to 238 plus a direction byte, R40; a Greyling struck 208 to 212 plus its number, thrown 213 to 217 plus its number and a tile, R49.3); the Colossus's cards are 128 to 137 in GIANT_ACTIONS order (R59), a sloppy or perfect press led by 140 or 141; fitting the
 * Garage's parts is 144 to 170 (R5), and with a form (R10) two bytes, 176 plus the form, then the fit byte; a retry
 * after a lost phase is 240, going on after a won phase is 241, and the
 * finale's choice (R6) is 242 to end the broadcast and 243 for record ratings. Whether an input is legal is the
 * episode's call when the replay runs.
 */
export const RETRY_BYTE = 0xf0;
export const NEXT_BYTE = 0xf1;
export const END_BYTE = 0xf2;
export const RECORD_BYTE = 0xf3;
/** R43: the episode's one Retake (reshoot the round). */
export const RETAKE_BYTE = 0xf4;
export const GIANT_BASE = 0x80;
/** R59: a card pressed off the beat (140) or at the heart of the timing ring (141) comes as this byte, then the card's byte; a clean press is the card's byte alone. */
export const TIMING_BASE = 0x8c;
/** R5: fitting the Garage's parts is 144 plus the loadout (0 to 26). */
export const FIT_BASE = 0x90;
/** R10: a fit with a form is 176 plus the form (0 to 6), then the fit byte. */
export const FORM_BASE = 0xb0;

export const episodeCodec: InputCodec<EpisodeInput> = {
  encode(input) {
    if (isRetry(input)) return RETRY_BYTE;
    if (isNext(input)) return NEXT_BYTE;
    if (isRetake(input)) return RETAKE_BYTE;
    if (isChoice(input)) return input.ending === 'end' ? END_BYTE : RECORD_BYTE;
    if (isGiantInput(input) && input.titan === 'fit') {
      if (!isLoadout(input.loadout)) throw new Error(`cannot encode ${JSON.stringify(input)}`);
      if (input.form === undefined) return FIT_BASE + input.loadout;
      if (!isForm(input.form)) throw new Error(`cannot encode ${JSON.stringify(input)}`);
      return [FORM_BASE + input.form, FIT_BASE + input.loadout];
    }
    if (isGiantInput(input)) {
      const k = GIANT_ACTIONS.indexOf(input.titan);
      if (k < 0) throw new Error(`cannot encode ${JSON.stringify(input)}`);
      const t = input.timing ?? 1;
      if (t === 1) return GIANT_BASE + k;
      if (t !== 0 && t !== 2) throw new Error(`cannot encode ${JSON.stringify(input)}`);
      return [TIMING_BASE + (t >> 1), GIANT_BASE + k];
    }
    return battleCodec.encode(input);
  },
  decode(byte, take) {
    if (byte === RETRY_BYTE) return { retry: true };
    if (byte === NEXT_BYTE) return { next: true };
    if (byte === RETAKE_BYTE) return { retake: true };
    if (byte === END_BYTE) return { ending: 'end' };
    if (byte === RECORD_BYTE) return { ending: 'record' };
    if (byte >= GIANT_BASE && byte < GIANT_BASE + GIANT_ACTIONS.length) return { titan: GIANT_ACTIONS[byte - GIANT_BASE]! };
    if (byte === TIMING_BASE || byte === TIMING_BASE + 1) {
      const k = (take ? take() : -1) - GIANT_BASE;
      if (k < 0 || k >= GIANT_ACTIONS.length) throw new BadShareCode(`timing ${byte - TIMING_BASE} without a card`);
      return { titan: GIANT_ACTIONS[k]!, timing: byte === TIMING_BASE ? 0 : 2 };
    }
    if (byte >= FIT_BASE && byte < FIT_BASE + LOADOUTS) return { titan: 'fit', loadout: byte - FIT_BASE };
    if (byte >= FORM_BASE && byte < FORM_BASE + FORMS.length) {
      const fit = (take ? take() : -1) - FIT_BASE;
      if (!isLoadout(fit)) throw new BadShareCode(`form ${byte - FORM_BASE} without a fit`);
      return { titan: 'fit', loadout: fit, form: byte - FORM_BASE };
    }
    if (byte >= MOVE_BASE && byte < MOVE_BASE + 5) return battleCodec.decode(byte, take);
    if (byte >= THROW_BASE && byte < THROW_BASE + 5) return battleCodec.decode(byte, take);
    if (byte >= SHOOT_BASE && byte < SHOOT_BASE + 5) return battleCodec.decode(byte, take);
    if (byte >= GREY_STRIKE_BASE && byte < GREY_THROW_BASE + 5) return battleCodec.decode(byte, take);
    if (byte >= 0x80) throw new BadShareCode(`byte ${byte} is not an episode input`);
    return battleCodec.decode(byte);
  },
};
