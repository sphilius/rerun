import { describe, expect, it } from 'vitest';
import { FIGHTS, battleRules, legalInputs, inputKey, type BattleState } from '../src/sim/battle';
import { GIANTS, giantInputs, giantRules } from '../src/sim/giant';
import { battleCues, defaultHero, giantActions, giantCues, heroActions, heroCards, heroMoves, heroThrows, laughLine, nextCursor } from '../src/app/view/model';
import { tileAt, walksFor } from '../src/sim/battle';

const full = FIGHTS.full!;
const rules = battleRules(full);
/** Morphs heroes in colour order until all five are suited. */
function allMorphed(seed: number): BattleState {
  let s = rules.init(seed);
  for (let i = 0; i < 200 && s.heroes.some((h) => !h.morphed) && s.outcome === 'ongoing'; i++) {
    const legal = legalInputs(s);
    s = rules.step(s, legal.find((x) => x.act === 'morph') ?? legal.find((x) => x.act === 'play')!);
  }
  return s;
}

describe('battle screen model', () => {
  it('shows every hero of the fight, marking who has not run in yet', () => {
    const pilot = battleRules(FIGHTS.pilot!).init(1);
    const cards = heroCards(FIGHTS.pilot!, pilot);
    expect(cards.map((c) => [c.name, c.present, c.ready])).toEqual([
      // R50: the Pilot is all five; Marco and Keisha start, the other three run in on rounds 2 to 4.
      ['Marco', true, true],
      ['Ingrid', false, false],
      ['Dolly', false, false],
      ['Leon', false, false],
      ['Keisha', true, true],
    ]);
    expect(defaultHero(pilot)).toBe(0);
  });

  it('offers every legal input of a hero, once, in at most six entries even with all five suited', () => {
    for (const seed of [1, 2, 3]) {
      const s = allMorphed(seed);
      for (const card of heroCards(full, s).filter((c) => c.ready)) {
        const menu = heroActions(s, card.colour, full);
        expect(menu.length).toBeLessThanOrEqual(6);
        const moves = heroMoves(full, s, card.colour).map((to) => ({ hero: card.colour, act: 'move' as const, to }));
        const throws = heroThrows(full, s, card.colour).flatMap((p) => p.tiles.map((to) => ({ hero: card.colour, act: 'throw' as const, who: p.who, to })));
        const offered = [...menu.flatMap((o) => (o.targets ? o.targets.map((t) => t.input) : [o.input!])), ...moves, ...throws];
        const legal = legalInputs(s).filter((i) => i.hero === card.colour);
        expect(offered.map((i) => inputKey(i as never)).sort()).toEqual(legal.map(inputKey).sort());
      }
    }
  });

  it('numbers the entries from 1 and keeps F for the finale', () => {
    const menu = heroActions(rules.init(1), 0);
    expect(menu.map((o) => o.key)).toEqual(menu.map((_, i) => String(i + 1)));
  });

  it('tells the player how many ratings the round needs to keep Solvent from healing', () => {
    const s = rules.init(1);
    expect(laughLine(s)).toEqual({ earned: 0, needed: 15 });
  });

  it('turns events into cues for the stage', () => {
    let s = rules.init(1);
    s = rules.step(s, { hero: 0, act: 'morph' });
    expect(battleCues(s.events)).toContainEqual({ kind: 'hero-morph', hero: 0 });
  });

  it("lists the Colossus's hand, each card on its own fixed key, and cues the aim", () => {
    const def = GIANTS.pilot!;
    const g = giantRules(def).init(1);
    const menu = giantActions(def, g);
    expect(menu.map((o) => o.input)).toEqual(giantInputs(def, g));
    expect(menu.map((o) => o.key)).toEqual(['3', '7', '4', '8']);
    expect(menu.map((o) => o.label)).toHaveLength(4);
    expect(giantCues(g.events)).toContainEqual({ kind: 'aim', target: g.aim });
  });
});

describe('the board on the HUD (R8.9)', () => {
  it('walks the keyboard cursor to the nearest tile that way, straightest first', () => {
    const tiles = [tileAt(2, 4), tileAt(1, 5), tileAt(3, 5), tileAt(2, 2), tileAt(4, 4)];
    const at = tileAt(2, 5);
    expect(nextCursor(tiles, at, 0)).toBe(tileAt(2, 4));
    expect(nextCursor(tiles, at, 1)).toBe(tileAt(3, 5));
    expect(nextCursor(tiles, at, 3)).toBe(tileAt(1, 5));
    expect(nextCursor(tiles, at, 2)).toBe(at);
    expect(nextCursor(tiles, tileAt(2, 4), 0)).toBe(tileAt(2, 2));
  });

  it('shows the chance to hit and puts a strike with several targets behind a pick', () => {
    const recap = FIGHTS.recap!;
    let s = battleRules(recap).init(2);
    s = { ...s, heroes: s.heroes.map((h) => ({ ...h, morphed: true })) };
    const squad = s.squads![0]!;
    const monster = s.monster.tile!;
    const free = [monster + 6, monster - 1, monster + 1].find((t) => t >= 0 && t < 36 && !s.heroes.some((h) => h.tile === t) && t !== squad.tile)!;
    s.heroes[0]!.tile = free;
    squad.tile = [free - 1, free + 1, free + 6].find((t) => t !== monster && !s.heroes.some((h) => h.tile === t))!;
    const menu = heroActions(s, 0, recap);
    const strike = menu.find((o) => o.label.startsWith('Strike'))!;
    expect(strike.targets?.map((t) => t.key)).toEqual(['1', '2']);
    expect(strike.targets![0]!.detail).toMatch(/^\d+ % to hit, /);
    // R40.4: Guard sits under Hold with Overwatch and Distract.
    expect(menu.find((o) => o.label === 'Hold...')?.targets?.map((t) => t.label)).toEqual(['Distract', 'Guard', 'Overwatch']);
    expect(menu.length).toBeLessThanOrEqual(6);
  });

  it('lets only the hero who started their turn act until they finish it (R40.1: two actions, so they may walk again)', () => {
    const r = battleRules(full);
    let s = r.init(4);
    // A one-action walk (a dash would end the turn).
    const walk = walksFor(full, s, s.heroes.find((h) => h.colour === 'yellow')!).walk[0]!;
    const move = { hero: 2, act: 'move' as const, to: walk };
    s = r.step(s, move);
    expect(defaultHero(s)).toBe(2);
    expect(heroCards(full, s).filter((c) => c.ready).map((c) => c.colour)).toEqual([2]);
    expect(heroMoves(full, s, 2).length).toBeGreaterThan(0);
    s = r.step(s, { hero: 2, act: 'play' });
    expect(heroMoves(full, s, 2)).toEqual([]);
    expect(heroCards(full, s).filter((c) => c.ready).length).toBe(4);
  });
});

describe('end card', () => {
  it('lists ratings first, then the mission numbers', async () => {
    const { reportRows } = await import('../src/app/view/model');
    const { emptyReport } = await import('../src/sim/episode');
    const rows = reportRows({ ...emptyReport(), ratings: 120, mixesFound: ['violet'], buildingsSaved: 1 });
    expect(rows[0]).toEqual(['Ratings', '120']);
    expect(rows.find((r) => r[0] === 'Colour mixes found')![1]).toBe('1 (violet)');
    expect(rows.find((r) => r[0] === 'Buildings saved')![1]).toBe('1 saved, 0 lost');
  });
});

describe('Loopwyrm on the HUD (R6)', async () => {
  const { gimmickLine } = await import('../src/app/view/model');
  const { FIGHTS, battleRules } = await import('../src/sim/battle');
  const fight = { ...FIGHTS.rerun!, reel: ['violet', 'teal'] as const };
  it('names the next clip, the reel and how to jam it', () => {
    const s = battleRules(fight).init(1);
    expect(gimmickLine(fight, s)).toBe('Replays Violet Lance in 3 rounds. A mix it has not seen jams the tape. Reel (half ratings): Violet Lance, Teal Tide.');
    expect(gimmickLine(fight, { ...s, round: 3, freshMixes: ['amber'] })).toBe('Replays Violet Lance at the end of this round. Jammed: you showed it Amber Quake. Reel (half ratings): Violet Lance, Teal Tide.');
    expect(gimmickLine({ ...fight, reel: [] }, battleRules({ ...fight, reel: [] }).init(1))).toContain('Nothing on its reel yet');
  });
});

describe('the gimmick chip under the nameplate (R26)', async () => {
  const { gimmickChip, gimmickLine } = await import('../src/app/view/model');
  const { FIGHTS, battleRules } = await import('../src/sim/battle');
  const fight = { ...FIGHTS.rerun!, reel: ['violet', 'teal'] as const };
  it('says the gimmick in a few words, with the countdown, and keeps the full rule for its hover text', () => {
    const s = battleRules(fight).init(1);
    expect(gimmickChip(fight, s)).toBe('Replays Violet Lance in 3 · a new mix jams it');
    expect(gimmickChip(fight, { ...s, round: 3, freshMixes: ['amber'] })).toBe('Tape jammed · replays Violet Lance this round');
    expect(gimmickChip({ ...fight, reel: [] }, battleRules({ ...fight, reel: [] }).init(1))).toBe('Learns the first mix you show it');
    expect(gimmickLine(fight, s)!.length).toBeGreaterThan(gimmickChip(fight, s)!.length * 2);
  });
  it('stays short for every fight that has a gimmick, and is gone once the fight is over', () => {
    for (const f of Object.values(FIGHTS)) {
      const s = battleRules(f).init(1);
      const chip = gimmickChip(f, s);
      expect(chip === null).toBe(gimmickLine(f, s) === null);
      if (chip) expect(chip.length).toBeLessThanOrEqual(48);
      expect(gimmickChip(f, { ...s, outcome: 'won' })).toBeNull();
    }
  });
});

describe('the crew in the move menu (R42)', () => {
  it('shows a Brawler\'s strike and a Stage Medic\'s heal with their bonuses', () => {
    const fight = { ...FIGHTS.duo!, id: 'menu-crew', set: undefined, crew: { red: { job: 'brawler' as const, picks: [0, 0, 0] as const }, blue: { job: 'medic' as const, picks: [0, 0, 0] as const } } };
    const s = battleRules(fight).init(1);
    const hurt: BattleState = { ...s, heroes: s.heroes.map((h) => ({ ...h, hp: 10 })) };
    const red = heroActions(hurt, 0, fight).find((a) => a.label.startsWith('Strike'))!;
    expect(red.detail).toContain('3 to 5');
    const heal = heroActions(hurt, 1, fight).find((a) => a.label.startsWith('Patch'))!;
    expect(heal.detail).toContain('+15 HP');
  });
});
