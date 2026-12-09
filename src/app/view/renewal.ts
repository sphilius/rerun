import { GREYLINGS, type SaveData } from '../../save/save';
import { SIGHTINGS, type SightingDef } from '../../sim/episode';
import { SEASON, hasAired } from '../../story';
import { sightingRecord } from './sightingRecord';

/**
 * R44: Evermore's Renewal meter, the season's slow clock (XCOM 2's Avatar
 * bar, turned round: it fills instead of running out). Evermore is testing
 * whether the show earns a second season. Won episodes push it up, more for
 * ratings at or over par; answered sightings push it up a little; a sighting
 * left behind once a later episode is won lets it slip, and so does every
 * squad of Greylings destroyed. Read from the save only, so it changes no fight
 * and no replay. Pure, so it is tested without a browser.
 */
export const RENEWAL_START = 40;
/** An episode won at or over its par. */
export const RENEWAL_HIT = 10;
/** An episode won at three quarters of par or more. */
export const RENEWAL_FAIR = 6;
/** An episode won under three quarters of par. */
export const RENEWAL_WEAK = 2;
/** A sighting answered. */
export const RENEWAL_ANSWERED = 3;
/** A sighting still open after the crew has won a later episode. */
export const RENEWAL_SLIP = 4;
/** Greylings destroyed per point lost (a squad is three). */
export const RENEWAL_PER_LOST = 3;

export type RenewalTier = 'watch' | 'bubble' | 'trending' | 'likely';

export const RENEWAL_TIERS: Record<RenewalTier, string> = {
  watch: 'Cancellation watch',
  bubble: 'On the bubble',
  trending: 'Trending',
  likely: 'Renewal likely',
};

export interface RenewalReason {
  label: string;
  delta: number;
}

export interface Renewal {
  /** 0 to 100. */
  value: number;
  tier: RenewalTier;
  name: string;
  /** Every push and slip, biggest first. */
  reasons: RenewalReason[];
  /** Sighting ids slipping now: open, with a later episode already won. */
  slipping: string[];
}

export const tierOf = (value: number): RenewalTier => (value < 25 ? 'watch' : value < 50 ? 'bubble' : value < 75 ? 'trending' : 'likely');

/** Whether a sighting is open but left behind: its episode won, it unanswered, and a later episode won too. */
export function isSlipping(save: SaveData, def: SightingDef): boolean {
  const won = (id: string) => save.episodes[id] !== undefined;
  if (!won(def.after) || sightingRecord(save, def)) return false;
  const i = SEASON.findIndex((e) => e.id === def.after);
  return SEASON.slice(i + 1).some((e) => won(e.id));
}

export function renewalFor(save: SaveData): Renewal {
  const reasons: RenewalReason[] = [];
  for (const ep of SEASON) {
    const rec = save.episodes[ep.id];
    if (!rec || !hasAired(ep.id)) continue;
    const ratings = rec.lastRatings ?? rec.bestScore;
    const delta = ratings >= ep.par ? RENEWAL_HIT : ratings >= ep.par * 0.75 ? RENEWAL_FAIR : RENEWAL_WEAK;
    reasons.push({ label: `Episode ${ep.number}, ${ratings >= ep.par ? 'a hit' : ratings >= ep.par * 0.75 ? 'solid ratings' : 'soft ratings'}`, delta });
  }
  const answered = SIGHTINGS.filter((s) => sightingRecord(save, s)).length;
  if (answered) reasons.push({ label: `${answered} sighting${answered === 1 ? '' : 's'} answered`, delta: answered * RENEWAL_ANSWERED });
  const slipping = SIGHTINGS.filter((s) => isSlipping(save, s)).map((s) => s.id);
  if (slipping.length) reasons.push({ label: `${slipping.length} sighting${slipping.length === 1 ? '' : 's'} left behind`, delta: -slipping.length * RENEWAL_SLIP });
  const lost = new Set([...SEASON.flatMap((e) => save.episodes[e.id]?.lost ?? []), ...SIGHTINGS.flatMap((s) => sightingRecord(save, s)?.lost ?? [])]).size;
  const lostDelta = Math.floor(Math.min(lost, GREYLINGS) / RENEWAL_PER_LOST);
  if (lostDelta) reasons.push({ label: `${lost} Greyling${lost === 1 ? '' : 's'} destroyed on air`, delta: -lostDelta });
  const value = Math.max(0, Math.min(100, reasons.reduce((n, r) => n + r.delta, RENEWAL_START)));
  reasons.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
  const tier = tierOf(value);
  return { value, tier, name: RENEWAL_TIERS[tier], reasons, slipping };
}

/** One line for under the meter: the two biggest reasons, or what moves it on a fresh save. */
export function renewalLine(r: Renewal): string {
  if (!r.reasons.length) return 'Evermore is watching the numbers. Win episodes and answer sightings to get the show renewed.';
  return r.reasons
    .slice(0, 2)
    .map((x) => `${x.label} ${x.delta > 0 ? '+' : '−'}${Math.abs(x.delta)}`)
    .join(' · ');
}
