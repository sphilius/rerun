import { describe, expect, it } from 'vitest';
import { emptySave, noteLost, recordRun, GREYLINGS, type SaveData } from '../src/save/save';
import { garageBooks, sightingRatings, canBuy } from '../src/app/view/garage';
import { seasonSummary } from '../src/app/view/season';
import { SIGHTINGS } from '../src/sim/episode';
import { EPISODE_BOTS, runEpisodeBot } from '../src/bots/episodeBots';
import { partById } from '../src/sim/garage';

const won = (save: SaveData, id: string, score: number, lost: number[] = []): SaveData => noteLost(recordRun(save, id, score, 'CODE'), id, lost);

/** R11.2: a sighting's ratings fund the Garage only; its destroyed Greylings do not come home. */
describe('sightings in the books (R11.2)', () => {
  const [a, b] = SIGHTINGS;

  it('add each sighting best to the Garage budget, not to the season score', () => {
    const s = won(won(won(emptySave(), 'pilot', 180), a!.id, 40), b!.id, 30);
    expect(seasonSummary(s).score).toBe(180);
    expect(sightingRatings(s)).toBe(70);
    expect(garageBooks(s)).toEqual({ season: 180, sightings: 70, spent: 0, budget: 250 });
  });

  it('count a replayed sighting once, at its best', () => {
    const s = won(emptySave(), a!.id, 40);
    expect(garageBooks(recordRun(s, a!.id, 20, 'X')).sightings).toBe(40);
    expect(garageBooks(recordRun(s, a!.id, 55, 'X')).sightings).toBe(55);
  });

  it('let a sighting pay for a part the season alone could not', () => {
    const part = partById('steel-frame')!;
    const short = won(emptySave(), 'pilot', part.cost - 10);
    expect(canBuy(short, part)).toBe(false);
    expect(canBuy(won(short, a!.id, 10), part)).toBe(true);
  });

  it('keep the Greylings destroyed in a sighting from coming home, once each', () => {
    const s = won(won(emptySave(), 'pilot', 180, [0, 1]), a!.id, 40, [1, 18, 19]);
    expect(seasonSummary(s).comingHome).toBe(GREYLINGS - 4);
  });

  it("only ever lose people from the sighting's own squads", () => {
    for (const sg of SIGHTINGS) {
      const fight = sg.ep.phases[0]!.kind === 'battle' ? sg.ep.phases[0]!.fight : null;
      const people = new Set((fight?.squads ?? []).flatMap((u) => [u * 3, u * 3 + 1, u * 3 + 2]));
      for (const bot of EPISODE_BOTS) {
        for (const seed of [1, 2, 3]) {
          const run = runEpisodeBot(sg.ep, bot, seed);
          for (const p of run.state.report.greylings?.lost ?? []) expect(people.has(p)).toBe(true);
        }
      }
    }
  });
});
