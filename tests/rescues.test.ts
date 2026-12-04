import { describe, expect, it } from 'vitest';
import { SIGHTINGS, ambushId, episodeRules, sightingById, sightingIds, episodeFromRulesId } from '../src/sim/episode';
import { battleRules, legalInputs, type BattleInput, type BattleState, type FightDef } from '../src/sim/battle';
import { EPISODE_BOTS, runEpisodeBot } from '../src/bots/episodeBots';
import { INVESTIGATIONS, callOutcome, playableScript } from '../src/story';
import { emptySave, noteLost, recordRun } from '../src/save/save';
import { sightingRecord } from '../src/app/view/sightingRecord';
import { cityModel } from '../src/app/view/cityMap';

const fightOf = (id: string): FightDef => {
  const p = sightingById(id)!.ep.phases[0]!;
  if (p.kind !== 'battle') throw new Error('not a battle');
  return p.fight;
};

/** R20.3: rescues. */
describe('rescues (R20.3)', () => {
  const rescue = SIGHTINGS.find((s) => s.kind === 'rescue')!;
  const fight = fightOf(rescue.id);

  it('puts the trapped people on free tiles, waiting', () => {
    const s = battleRules(fight).init(7);
    expect(s.trapped!.map((t) => t.fate)).toEqual(fight.trapped!.map(() => 'waiting'));
    const taken = new Set([...s.heroes.map((h) => h.tile), s.monster.tile, ...(s.squads ?? []).map((q) => q.tile)]);
    for (const t of fight.trapped!) expect(taken.has(t)).toBe(false);
  });

  it('brings out a trapped person when a hero walks onto them, for ratings', () => {
    const rules = battleRules(fight);
    let s: BattleState = rules.init(7);
    // Walk heroes toward the nearest trapped tile until one lands on it.
    for (let n = 0; n < 40 && !s.trapped!.some((t) => t.fate === 'saved') && s.outcome === 'ongoing'; n++) {
      const legal = legalInputs(s, fight);
      const onto = legal.find((i): i is Extract<BattleInput, { act: 'move' }> => i.act === 'move' && s.trapped!.some((t) => t.fate === 'waiting' && t.tile === i.to));
      const step = onto ?? legal.find((i) => i.act === 'guard') ?? legal[0]!;
      s = rules.step(s, step);
      if (onto) {
        expect(s.events.some((e) => e.e === 'rescue')).toBe(true);
        expect(s.events.some((e) => e.e === 'ratings' && e.why === 'rescue')).toBe(true);
      }
    }
    expect(s.trapped!.some((t) => t.fate === 'saved')).toBe(true);
  });

  it('greys anyone a standing squad gets next to first', () => {
    const rules = battleRules(fight);
    let s: BattleState = rules.init(3);
    // Nobody moves: the heroes only brace, so the squads walk the board.
    for (let n = 0; n < 60 && s.outcome === 'ongoing'; n++) {
      const legal = legalInputs(s, fight);
      s = rules.step(s, legal.find((i) => i.act === 'guard') ?? legal.find((i) => i.act !== 'move')!);
    }
    for (const t of s.trapped!) expect(t.fate).not.toBe('saved');
  });

  it('plays the same run from the same seed and inputs, and the bots rescue people', () => {
    const a = runEpisodeBot(rescue.ep, EPISODE_BOTS[2]!, 11);
    const b = runEpisodeBot(rescue.ep, EPISODE_BOTS[2]!, 11);
    expect(a.state).toEqual(b.state);
    const saved = Array.from({ length: 20 }, (_, i) => runEpisodeBot(rescue.ep, EPISODE_BOTS[2]!, i + 1)).filter((r) => r.won);
    expect(saved.length).toBeGreaterThan(10);
  });

  it('leaves fights without trapped people exactly as they were', () => {
    const plain = fightOf(SIGHTINGS[0]!.id);
    expect(battleRules(plain).init(5).trapped).toBeUndefined();
  });
});

/** R20.2: investigations. */
describe('investigations (R20.2)', () => {
  const inv = SIGHTINGS.find((s) => s.kind === 'investigation')!;

  it('has a lead for every investigation, three clues, a witness and one right call', () => {
    for (const s of SIGHTINGS.filter((x) => x.kind === 'investigation')) {
      const i = INVESTIGATIONS[s.id]!;
      expect(i.clues).toHaveLength(3);
      expect(i.witness.lines.length).toBeGreaterThan(0);
      expect(i.options[i.right]).toBeDefined();
      expect(callOutcome(i, i.right)).toBe('ambush');
      expect(callOutcome(i, (i.right + 1) % i.options.length)).toBe('plain');
    }
  });

  it('springs the ambush with the Greylings facing away, under its own id that replays and plays the sighting script', () => {
    const aid = ambushId(inv.id);
    expect(inv.ambush!.id).toBe(aid);
    expect(sightingById(aid)!.ep).toBe(inv.ambush);
    expect(sightingIds(inv)).toEqual([inv.id, aid]);
    expect(playableScript(aid)).toBe(playableScript(inv.id));
    const p = inv.ambush!.phases[0]!;
    if (p.kind !== 'battle') throw new Error('not a battle');
    const s = battleRules(p.fight).init(9);
    expect(s.monster.facing).toBe(0);
    for (const q of s.squads!) expect(q.facing).toBe(0);
    const rules = episodeRules(inv.ambush!);
    expect(episodeFromRulesId(rules.id)?.id).toBe(aid);
  });

  it('pays better from behind: the ambush beats the plain fight for the style bot', () => {
    const median = (ep: typeof inv.ep) => {
      const rules = episodeRules(ep);
      const xs = Array.from({ length: 30 }, (_, i) => runEpisodeBot(ep, EPISODE_BOTS[2]!, i + 1)).filter((r) => r.won).map((r) => rules.score(r.state)).sort((a, b) => a - b);
      return xs[xs.length >> 1]!;
    };
    expect(median(inv.ambush!)).toBeGreaterThanOrEqual(median(inv.ep));
  });

  it('keeps the better of the plain and ambush runs as the sighting record on the map', () => {
    let save = recordRun(recordRun(emptySave(), 'previously-on', 200, 'C'), 'pilot', 180, 'C');
    save = noteLost(recordRun(save, inv.id, 20, 'A'), inv.id, [66]);
    save = recordRun(save, inv.ambush!.id, 35, 'B');
    expect(sightingRecord(save, inv)!.bestScore).toBe(35);
    const pin = cityModel(save).districts.flatMap((d) => d.sightings).find((p) => p.def.id === inv.id)!;
    expect(pin).toMatchObject({ state: 'cleared', best: 35, lost: 0 });
  });
});
