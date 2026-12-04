import { describe, expect, it } from 'vitest';
import { EPISODE_BOTS, episodePlaytest } from '../src/bots/episodeBots';
const styleEpisodeBot = EPISODE_BOTS.find((b) => b.name === 'style')!;
import { EPISODES } from '../src/sim/episode';
import { SCRIPTS } from '../src/story';
import { CHOICE_SECONDS, LINE_SECONDS } from '../src/story/season';

/** R13.1: every story line read once, intros and arrivals included. */
const storySeconds = (id: string): number => {
  const sc = SCRIPTS[id]!;
  const lines =
    sc.scenes.flatMap((s) => s.lines).length +
    sc.order.flatMap((s) => ('intro' in s ? s.intro : 'prompt' in s ? s.prompt : [])).length +
    Object.values(sc.arrivals ?? {}).flat().length;
  const choice = sc.order.some((s) => 'choice' in s) ? CHOICE_SECONDS : 0;
  return lines * LINE_SECONDS + choice;
};

describe('episode length (R13.1)', () => {
  it.each(['finale-part-one', 'series-finale'])('%s runs under 8 minutes for the style bot, story included', (id) => {
    const r = episodePlaytest(EPISODES[id]!, styleEpisodeBot, 100);
    const minutes = r.playMinutes + storySeconds(id) / 60;
    expect(minutes).toBeLessThan(8);
  });
});
