import { describe, expect, it } from 'vitest';
import { cueSound } from '../src/app/view/sounds';
import { ASSET_INDEX } from '../src/app/assets/index.gen';
import type { Cue } from '../src/app/view/model';

const cues: Cue[] = [
  { kind: 'hero-strike', hero: 0, dmg: 3 },
  { kind: 'hero-morph', hero: 0 },
  { kind: 'hero-pose', hero: 0 },
  { kind: 'mix', hero: 0, partner: 1, hex: '#fff', dmg: 9 },
  { kind: 'finale', dmg: 60 },
  { kind: 'monster-hit', target: 0, dmg: 4 },
  { kind: 'monster-heal', amount: 5 },
  { kind: 'clip', hex: '#fff', booed: true },
  { kind: 'clip', hex: '#fff', booed: false },
  { kind: 'won' },
  { kind: 'lost' },
  { kind: 'titan-punch', dmg: 9, charged: false },
  { kind: 'titan-guard', dmg: 4 },
  { kind: 'titan-finisher', dmg: 25 },
  { kind: 'giant-hit', target: 'titan', dmg: 8 },
  { kind: 'building-falls' },
  { kind: 'shard-hit', hero: 0, shard: 0, left: 3 },
  { kind: 'shatter', shard: 0, colour: 1, tiles: [1], monster: 0 },
  { kind: 'throw', hero: 0, who: 1, from: 2, to: 3 },
];

describe('cue sounds (R7.4)', () => {
  it('every sounding cue names an effect that ships', () => {
    for (const c of cues) {
      const s = cueSound(c);
      expect(s, c.kind).not.toBeNull();
      expect(ASSET_INDEX[s!.use], s!.use).toBeDefined();
    }
  });

  it('a jammed clip clanks like a guard, an aired one hits like a mix; quiet cues stay quiet', () => {
    expect(cueSound({ kind: 'clip', hex: '#fff', booed: true })?.use).toBe('sfx:guard');
    expect(cueSound({ kind: 'clip', hex: '#fff', booed: false })?.use).toBe('sfx:mix');
    expect(cueSound({ kind: 'aim', target: 'titan' })).toBeNull();
  });
});
