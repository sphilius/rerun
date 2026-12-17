import type { EpisodeDef, PhaseDef } from './types';

/**
 * R62 (owner, 16 Dec): friendly fire, a difficulty setting in Settings, on by
 * default. Off, every ground fight of the episode spares the crew's own (heroes
 * and camera crews) from its shots. Like the dial and the ash, it is built into
 * the episode before it starts and named in the rules id (`-n` at the very end
 * when off), so a share code replays the same fight on anyone's machine.
 */
export function withFriendlyFire(ep: EpisodeDef, on: boolean): EpisodeDef {
  if (on) return ep;
  const phase = (p: PhaseDef): PhaseDef => (p.kind === 'battle' ? { kind: 'battle', fight: { ...p.fight, friendlyFire: false } } : p);
  return { ...ep, friendlyFire: false, phases: ep.phases.map(phase) };
}

/** Whether a rules id was built with friendly fire on (no `-n` at its end). */
export const friendlyFireOfRulesId = (rulesId: string): boolean => !/-n$/.test(rulesId);

/** The rules id with the friendly-fire mark taken off its end, so the other suffixes read as before. */
export const withoutFriendlyFire = (rulesId: string): string => rulesId.replace(/-n$/, '');
