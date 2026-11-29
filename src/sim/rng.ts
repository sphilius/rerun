/**
 * Seeded random numbers for the simulation: sfc32, a small fast generator with a
 * 128-bit state. The state is four uint32s, so it serialises into saves and
 * replays as-is. Integer-only, so results match on every browser and CPU.
 */
export type RngState = readonly [number, number, number, number];

/** Spreads a 32-bit seed across the four state words (splitmix32), then warms up. */
export function seedRng(seed: number): RngState {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x9e3779b9) >>> 0;
    let z = s;
    z = Math.imul(z ^ (z >>> 16), 0x85ebca6b) >>> 0;
    z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35) >>> 0;
    return (z ^ (z >>> 16)) >>> 0;
  };
  let state: RngState = [next(), next(), next(), next()];
  for (let i = 0; i < 12; i++) state = nextU32(state)[1];
  return state;
}

/** Returns [value, nextState]. Never mutates its input. */
export function nextU32(state: RngState): [number, RngState] {
  let [a, b, c, d] = state;
  const t = (((a + b) >>> 0) + d) >>> 0;
  d = (d + 1) >>> 0;
  a = (b ^ (b >>> 9)) >>> 0;
  b = (c + (c << 3)) >>> 0;
  c = ((c << 21) | (c >>> 11)) >>> 0;
  c = (c + t) >>> 0;
  return [t, [a, b, c, d]];
}

/** A uniform integer in [0, n). Rejection sampling, so there is no modulo bias. */
export function nextInt(state: RngState, n: number): [number, RngState] {
  if (!Number.isInteger(n) || n <= 0 || n > 0x100000000) {
    throw new RangeError(`nextInt: n must be an integer in 1..2^32, got ${n}`);
  }
  const limit = 0x100000000 - (0x100000000 % n);
  let s = state;
  for (;;) {
    const [v, s2] = nextU32(s);
    s = s2;
    if (v < limit) return [v % n, s];
  }
}
