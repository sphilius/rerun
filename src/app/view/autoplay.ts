import { hasAired, nextEpisode, type SeasonEpisode } from '../../story';

/** What the end card counts down to, streaming style. */
export type AfterEpisode = { kind: 'home' } | { kind: 'play'; id: string } | { kind: 'again' };

export interface AutoplayPlan {
  /** Where Enter (and the countdown, when it runs) goes. */
  primary: AfterEpisode;
  label: string;
  /** Seconds to count down, or null when nothing plays by itself. */
  countdown: number | null;
  /** The next episode when it has not aired yet: its teaser goes on the end card. */
  upcoming: SeasonEpisode | null;
}

export const AUTOPLAY_SECONDS = 10;

/**
 * After a won episode, autoplay counts down to the next one, or, until it has
 * aired, back to Evermore with its teaser. After the feed is cut it offers
 * another try and never counts down.
 */
export function autoplayPlan(episode: string, won: boolean, autoplay: boolean): AutoplayPlan {
  const next = nextEpisode(episode);
  const upcoming = next && !hasAired(next.id) ? next : null;
  if (!won) return { primary: { kind: 'again' }, label: 'Try again', countdown: null, upcoming };
  const primary: AfterEpisode = next && hasAired(next.id) ? { kind: 'play', id: next.id } : { kind: 'home' };
  const label = primary.kind === 'play' ? `Next episode: "${next!.title}"` : 'Back to Evermore';
  return { primary, label, countdown: autoplay ? AUTOPLAY_SECONDS : null, upcoming };
}
