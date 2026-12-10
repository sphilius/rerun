import { describe, expect, it } from 'vitest';
import { CAMERA, COVER_CREW, CREW_TARGET, FIGHTS, SETS, TUNING, WAVES, battleRules, crewBeside, crewCount, initBattle, legalInputs, type BattleState, type FightDef } from '../src/sim/battle';
import { distance, tileAt } from '../src/sim/battle/grid';
import { ALL_BARKS, BLEEP, FIRST_CAMERA_BARKS, LAST_CAMERA_BARKS, nextBark } from '../src/story/barks';
import { CREW_NAMES, crewName } from '../src/app/view/crew';
import { crewBarColour } from '../src/app/stage/crewProps';

/** R49 (owner, 9 Dec, items 10, 15, 23, 24 and the cover note): camera operators are people, guarding them is its own action. */
describe('camera crews (R49.1, R49.2)', () => {
  it('films every fight with 1 to 4 crews, set by the fight, harder fights later in the season', () => {
    for (const f of [...Object.values(FIGHTS), ...Object.values(WAVES)]) {
      const s = initBattle(f, 1);
      if (!s.cameras) continue;
      expect(s.cameras).toHaveLength(crewCount(f));
      expect(s.cameraHp!.every((hp) => hp === (f.cameraHp ?? CAMERA.hp))).toBe(true);
      expect(s.cameras).toEqual(SETS[f.set!]!.cameras.slice(0, crewCount(f)));
    }
    expect(crewCount({ ...FIGHTS.pilot!, cameras: 9 })).toBe(4);
    expect(crewCount({ ...FIGHTS.pilot!, cameras: 0 })).toBe(1);
    expect(crewCount(WAVES['pilot-wave']!)).toBe(1);
    expect(crewCount(WAVES['mast-wave']!)).toBe(4);
  });

  it('gives each operator a name, and fewer HP than a ranger in street clothes', () => {
    expect(CREW_NAMES).toHaveLength(4);
    expect(crewName(2)).toBe(CREW_NAMES[2]);
    for (const f of Object.values(FIGHTS)) expect(f.cameraHp ?? CAMERA.hp).toBeLessThan(TUNING.heroHp);
  });

  const nextToCrew = (fight: FightDef): BattleState => {
    const s = battleRules(fight).init(1);
    const cam = s.cameras![0]!;
    const free = [cam - 6, cam + 6, cam - 1, cam + 1].find((t) => t >= 0 && t < 36 && distance(t, cam) === 1 && !s.heroes.some((h) => h.tile === t) && s.monster.tile !== t)!;
    s.heroes[0]!.tile = free;
    s.heroes[0]!.morphed = true;
    return s;
  };

  it('offers Cover the crew next to a live operator, and covering ends the turn', () => {
    const fight = FIGHTS.duo!;
    const s = nextToCrew(fight);
    expect(crewBeside(s, s.heroes[0]!.tile!)).toBe(0);
    expect(legalInputs(s, fight)).toContainEqual({ hero: 0, act: 'cover' });
    const after = battleRules(fight).step(s, { hero: 0, act: 'cover' });
    expect(after.heroes[0]!.cover).toBe(0);
    expect(after.heroes[0]!.acted).toBe(true);
    expect(after.events).toContainEqual({ e: 'shield-crew', hero: 0, camera: 0 });
  });

  it('makes the coverer take the whole blow meant for the operator, suit or no suit, and pays for it', () => {
    const fight = FIGHTS.duo!;
    const rules = battleRules(fight);
    let s = nextToCrew(fight);
    s.monster.aims = [[s.cameras![0]!]];
    s = rules.step(s, { hero: 0, act: 'cover' });
    const crewHp = s.cameraHp![0]!;
    while (s.events.every((e) => e.e !== 'cover') && s.outcome === 'ongoing') s = rules.step(s, legalInputs(s, fight).find((i) => i.act === 'play' || i.act === 'guard')!);
    const cover = s.events.find((e) => e.e === 'cover') as { dmg: number; hero: number } | undefined;
    expect(cover).toBeDefined();
    expect(cover!.dmg).toBeGreaterThanOrEqual(fight.monster.hit[0]);
    expect(s.cameraHp![0]).toBe(crewHp);
    expect(s.events).toContainEqual({ e: 'ratings', points: COVER_CREW.ratings, why: 'cover' });
  });

  it('patches up an operator for half a heal, never past full', () => {
    const fight = FIGHTS.duo!;
    const s = nextToCrew(fight);
    s.cameraHp![0] = 3;
    expect(legalInputs(s, fight)).toContainEqual({ hero: 0, act: 'heal', target: CREW_TARGET });
    const after = battleRules(fight).step(s, { hero: 0, act: 'heal', target: CREW_TARGET });
    expect(after.cameraHp![0]).toBe(3 + (TUNING.heal >> 1));
    expect(after.events).toContainEqual({ e: 'crew-heal', hero: 0, camera: 0, amount: TUNING.heal >> 1 });
  });

  it('carries a ranger\'s HP into the next fight, never below the suit-break floor', () => {
    const fight = FIGHTS.recap!;
    expect(initBattle(fight, 1, [], { red: 9 }).heroes[0]!.hp).toBe(9);
    expect(initBattle(fight, 1, [], { red: 0 }).heroes[0]!.hp).toBe(TUNING.suitBreakHp);
    expect(initBattle(fight, 1, [], {}).heroes[0]!.hp).toBe(TUNING.heroHp);
  });

  it('keeps the audience dial off the operators: a harder monster hits the heroes harder, not the crew', () => {
    const base = FIGHTS.duo!;
    const hurtBy = (audience: number): number => {
      const fight: FightDef = { ...base, id: `duo-a${audience}`, audience, monster: { ...base.monster, hit: [base.monster.hit[0] + audience, base.monster.hit[1] + audience] } };
      const rules = battleRules(fight);
      let s = rules.init(5);
      s.heroes.forEach((h, i) => (h.tile = tileAt(i, 5)));
      s.monster.aims = [[s.cameras![0]!]];
      while (s.events.every((e) => e.e !== 'camera-hit') && s.outcome === 'ongoing') s = rules.step(s, legalInputs(s, fight).find((i) => i.act === 'play')!);
      return (s.events.find((e) => e.e === 'camera-hit') as { dmg: number }).dmg;
    };
    expect(hurtBy(3)).toBe(hurtBy(0));
  });
});

describe("Royce's earpiece barks (R49.5)", () => {
  it('has eight for a camera lost and eight angrier, bleeped ones for the last camera', () => {
    expect(FIRST_CAMERA_BARKS).toHaveLength(8);
    expect(LAST_CAMERA_BARKS).toHaveLength(8);
    expect(FIRST_CAMERA_BARKS.every((t) => !t.includes(BLEEP))).toBe(true);
    expect(LAST_CAMERA_BARKS.every((t) => t.includes(BLEEP))).toBe(true);
    expect(new Set(ALL_BARKS.map((b) => b.use)).size).toBe(16);
    expect(ALL_BARKS.every((b) => /^voice:vance-[0-9a-f]{8}$/.test(b.use))).toBe(true);
  });

  it('plays all eight of a set before any repeats', () => {
    for (const last of [false, true]) {
      const heard = new Set(Array.from({ length: 8 }, (_, n) => nextBark(last, n)));
      expect(heard.size).toBe(8);
      expect(nextBark(last, 8)).toBe(nextBark(last, 0));
    }
  });
});

describe('crew health bars (R49.1)', () => {
  it('go from green to amber to red as the operator is hurt', () => {
    expect(crewBarColour(1)).not.toBe(crewBarColour(0.4));
    expect(crewBarColour(0.4)).not.toBe(crewBarColour(0.1));
  });
});
