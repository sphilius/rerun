import { describe, expect, it } from 'vitest';
import { EPISODES, episodeInputs, episodeRules, phaseOf, type EpisodeState } from '../src/sim/episode';
import { FIGHTS } from '../src/sim/battle';
import { TIPS, battleTip, giantTip, type TipId } from '../src/app/view/rehearsal';
import { parseSave } from '../src/save/save';
import { COLD_OPEN_FIGHT, coldOpenStart } from '../src/app/view/coldOpen';

const pilot = EPISODES.pilot!;

/** Walks a state with the first legal input until `stop` says so, collecting the tips shown on the way, each once. */
function walk(start: EpisodeState, stop: (s: EpisodeState) => boolean, max = 120): TipId[] {
  const rules = episodeRules(pilot);
  const seen = new Set<TipId>();
  const order: TipId[] = [];
  let s = start;
  for (let i = 0; i < max && !stop(s); i++) {
    const phase = phaseOf(pilot, s);
    const t = phase.kind === 'giant' ? giantTip(s.giant!, seen) : s.battle ? battleTip(phase.fight, s.battle, seen) : null;
    if (t) {
      seen.add(t.id);
      order.push(t.id);
    }
    const inputs = episodeInputs(pilot, s);
    if (!inputs.length) break;
    s = rules.step(s, inputs[0]!);
  }
  return order;
}

describe('R20.6 the Pilot rehearsal', () => {
  it('opens the first real fight on the marks tip, then the red tiles', () => {
    const s = episodeRules(pilot).init(1);
    const phase = phaseOf(pilot, s);
    expect(phase.kind).toBe('battle');
    const first = battleTip((phase as { fight: typeof COLD_OPEN_FIGHT }).fight, s.battle!, new Set());
    expect(first?.id).toBe('marks');
    const second = battleTip((phase as { fight: typeof COLD_OPEN_FIGHT }).fight, s.battle!, new Set<TipId>(['marks']));
    expect(second?.id).toBe('red-tiles');
  });

  it('shows each tip once, one at a time, and nothing once all are seen', () => {
    const all = new Set(Object.keys(TIPS) as TipId[]);
    expect(battleTip(FIGHTS.pilot!, coldOpenStart().battle!, all)).toBeNull();
    const order = walk(episodeRules(pilot).init(1), (s) => s.outcome !== 'ongoing');
    expect(new Set(order).size).toBe(order.length);
    expect(order.slice(0, 2)).toEqual(['marks', 'red-tiles']);
    expect(order.length).toBeGreaterThanOrEqual(3);
  });

  it('offers a mix tip when two suited heroes stand close', () => {
    const s = coldOpenStart();
    const seen = new Set<TipId>(['marks', 'red-tiles', 'morph', 'facing', 'height', 'throw', 'pair']);
    expect(battleTip(COLD_OPEN_FIGHT, s.battle!, seen)?.id).toBe('mix');
  });

  it('starts the giant fight on the Colossus tip', () => {
    expect(giantTip({ round: 1 } as never, new Set())?.id).toBe('colossus');
    expect(giantTip({ round: 1 } as never, new Set<TipId>(['colossus']))).toBeNull();
    expect(giantTip({ round: 2 } as never, new Set<TipId>(['colossus']))?.id).toBe('charge');
  });

  it('keeps the tips setting and the tips seen in the save', () => {
    const save = parseSave(JSON.stringify({ v: 2, settings: { tips: false, tipsSeen: ['marks', 'mix', 3, 'marks'] } }));
    expect(save.settings.tips).toBe(false);
    expect(save.settings.tipsSeen).toEqual(['marks', 'mix']);
    expect(parseSave(null).settings.tips).toBe(true);
  });

  it('has no em-dashes and names nothing off-brand', () => {
    for (const t of Object.values(TIPS)) {
      expect(t).not.toMatch(/—|Morphin|Zord|Power Rangers/);
      expect(t.length).toBeLessThan(140);
    }
  });
});
