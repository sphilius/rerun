import type { Replay } from '../sim/core';

/**
 * Share codes: a replay packed into bytes and written in Crockford base32, so it
 * survives being typed, read aloud or put in a QR code. Layout:
 *
 *   [format u8][rules id: len u8 + ASCII][rules version u8][seed u32 BE]
 *   [input count: varint][inputs: one or more bytes each][CRC-16 over everything before it]
 *
 * Format 2 (R8.6) lets an input take more than one byte (a move on the board is
 * two). A format 1 code, from before the grid battle, is refused.
 *
 * The checksum catches typos only. Cheating is caught elsewhere: the server
 * re-runs every replay before it accepts a score.
 */
export const SHARE_FORMAT = 2;

/** Maps a ruleset's inputs to bytes and back. An input is usually one byte; `decode` calls `take` for any further bytes of the same input. */
export interface InputCodec<I> {
  encode(input: I): number | number[];
  decode(byte: number, take?: () => number): I;
}

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

export class BadShareCode extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BadShareCode';
  }
}

export function encodeShareCode<I>(replay: Replay<I>, codec: InputCodec<I>): string {
  if (!/^[a-z0-9-]{1,32}$/.test(replay.rules)) throw new Error(`bad rules id ${replay.rules}`);
  if (!Number.isInteger(replay.version) || replay.version < 0 || replay.version > 255) {
    throw new Error(`rules version must fit in a byte, got ${replay.version}`);
  }
  const bytes: number[] = [SHARE_FORMAT, replay.rules.length];
  for (const ch of replay.rules) bytes.push(ch.charCodeAt(0));
  bytes.push(replay.version);
  const seed = replay.seed >>> 0;
  bytes.push((seed >>> 24) & 255, (seed >>> 16) & 255, (seed >>> 8) & 255, seed & 255);
  pushVarint(bytes, replay.inputs.length);
  for (const input of replay.inputs) {
    const enc = codec.encode(input);
    for (const b of Array.isArray(enc) ? enc : [enc]) {
      if (!Number.isInteger(b) || b < 0 || b > 255) throw new Error(`input encodes to ${b}, not a byte`);
      bytes.push(b);
    }
  }
  const crc = crc16(bytes);
  bytes.push(crc >>> 8, crc & 255);
  return group(toBase32(bytes));
}

export function decodeShareCode<I>(code: string, codec: InputCodec<I>): Replay<I> {
  const bytes = fromBase32(normalise(code));
  if (bytes.length < 10) throw new BadShareCode('code is too short');
  const body = bytes.slice(0, -2);
  const crc = ((bytes[bytes.length - 2] ?? 0) << 8) | (bytes[bytes.length - 1] ?? 0);
  if (crc16(body) !== crc) throw new BadShareCode('code has a typo (checksum mismatch)');

  let i = 0;
  const take = (): number => {
    const b = body[i++];
    if (b === undefined) throw new BadShareCode('code ends early');
    return b;
  };
  const format = take();
  if (format < SHARE_FORMAT) throw new BadShareCode('this code was made with an older version of the game');
  if (format !== SHARE_FORMAT) throw new BadShareCode(`unknown code format ${format}`);
  const idLen = take();
  let rules = '';
  for (let k = 0; k < idLen; k++) rules += String.fromCharCode(take());
  const version = take();
  const seed = ((take() << 24) | (take() << 16) | (take() << 8) | take()) >>> 0;
  let count = 0;
  let shift = 0;
  for (;;) {
    const b = take();
    count += (b & 0x7f) * 2 ** shift;
    if (b < 0x80) break;
    shift += 7;
    if (shift > 21) throw new BadShareCode('input count is too large');
  }
  if (body.length - i < count) throw new BadShareCode('input count does not match the code length');
  const inputs: I[] = [];
  for (let k = 0; k < count; k++) inputs.push(codec.decode(take(), take));
  if (i !== body.length) throw new BadShareCode('input count does not match the code length');
  return { rules, version, seed, inputs };
}

/** Accepts lower case, spaces, dashes, and the look-alikes O, I and L, as Crockford base32 does. */
export function normalise(code: string): string {
  return code
    .toUpperCase()
    .replace(/[\s-]/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1');
}

function group(code: string): string {
  return code.match(/.{1,4}/g)?.join('-') ?? '';
}

function pushVarint(out: number[], n: number): void {
  if (!Number.isInteger(n) || n < 0 || n > 0x1fffff) throw new Error(`too many inputs: ${n}`);
  let v = n;
  while (v >= 0x80) {
    out.push((v & 0x7f) | 0x80);
    v = Math.floor(v / 128);
  }
  out.push(v);
}

function toBase32(bytes: number[]): string {
  let out = '';
  let buffer = 0;
  let bits = 0;
  for (const b of bytes) {
    buffer = ((buffer << 8) | b) & 0xffff;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(buffer >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += ALPHABET[(buffer << (5 - bits)) & 31];
  return out;
}

function fromBase32(text: string): number[] {
  const out: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (const ch of text) {
    const v = ALPHABET.indexOf(ch);
    if (v < 0) throw new BadShareCode(`"${ch}" is not a valid code character`);
    buffer = ((buffer << 5) | v) & 0xffff;
    bits += 5;
    if (bits >= 8) {
      out.push((buffer >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  // The last character's spare bits are always zero when written; anything else is a typo the checksum cannot see.
  if (bits >= 5 || (buffer & ((1 << bits) - 1)) !== 0) throw new BadShareCode('code has a typo (stray last character)');
  return out;
}

/** CRC-16/CCITT-FALSE. */
function crc16(bytes: number[]): number {
  let crc = 0xffff;
  for (const b of bytes) {
    crc ^= b << 8;
    for (let k = 0; k < 8; k++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc;
}
