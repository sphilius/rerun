import type { Cue } from './model';

/**
 * R7.4: the effect each stage cue plays, with the delay that lands it on the
 * animation's hit. Pure, so the mapping is tested; the stage only plays it.
 */
export function cueSound(cue: Cue): { use: string; delayMs: number } | null {
  const s = (name: string, delayMs = 0) => ({ use: `sfx:${name}`, delayMs });
  switch (cue.kind) {
    case 'hero-strike':
    case 'squad-hit':
    case 'shard-hit':
      return s('strike', 220);
    case 'shatter':
      return s('mix');
    case 'rescue':
      return s('pose');
    case 'greyed':
      return s('monster-hit');
    case 'throw':
      return s('strike', 640);
    case 'team':
      return s('strike', 120);
    case 'squad-attack':
      return s('monster-hit', 200);
    // R40: the board's new moves reuse the existing sounds.
    case 'shoot':
    case 'splash':
    case 'overwatch':
      return s('strike', 120);
    case 'push':
      return s('strike');
    case 'camera-hit':
    case 'caught':
    case 'squad-throw':
      return s('monster-hit');
    case 'bolt':
      return s('monster-hit', 300);
    case 'watch':
    case 'cover-camera':
      return s('guard');
    case 'guard':
      return s('guard');
    case 'hero-morph':
      return s('morph');
    case 'hero-pose':
      return s('pose');
    case 'mix':
    case 'finale':
      return s('mix');
    case 'monster-hit':
    case 'giant-hit':
      return s('monster-hit', 200);
    case 'monster-heal':
      return s('guard');
    case 'clip':
      return cue.booed ? s('guard') : s('mix');
    case 'won':
      return s('cheer');
    case 'lost':
    case 'hero-down':
      return s('ko');
    case 'titan-punch':
    case 'knock-through':
      return s('titan-punch', 250);
    case 'titan-guard':
      return s('guard', 150);
    case 'domes':
      return s('guard');
    case 'titan-finisher':
      return s('finisher');
    case 'building-falls':
      return s('collapse');
    default:
      return null;
  }
}
