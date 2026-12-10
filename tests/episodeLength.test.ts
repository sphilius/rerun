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

describe('episode length at the owner\'s measured pace (R29)', () => {
  // R49 restated the ceiling on the owner's word: episodes can run about 8 minutes (1 Dec), and every fight
  // is longer for the new mechanics (9 Dec, item 11). It matches the R13.1 ceiling below.
  it.each(Object.keys(EPISODES).filter((id) => SCRIPTS[id]))('%s runs 2.5 to 8 minutes for the style bot, story included (owner: episodes can run about 8)', (id) => {
    const r = episodePlaytest(EPISODES[id]!, styleEpisodeBot, 100);
    const minutes = r.playMinutes + storySeconds(id) / 60;
    expect(minutes).toBeGreaterThanOrEqual(2.5);
    expect(minutes).toBeLessThanOrEqual(8);
  });
});

describe('episode length (R13.1)', () => {
  it.each(['finale-part-one', 'series-finale'])('%s runs under 8 minutes for the style bot, story included', (id) => {
    const r = episodePlaytest(EPISODES[id]!, styleEpisodeBot, 100);
    const minutes = r.playMinutes + storySeconds(id) / 60;
    expect(minutes).toBeLessThan(8);
  });
});
