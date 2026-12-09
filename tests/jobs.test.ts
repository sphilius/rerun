import { describe, expect, it } from 'vitest';
import {
  FIGHTS,
  JOBS,
  JOB_DEFS,
  JOB_TUNING,
  TUNING,
  BLASTER,
  battleRules,
  blasterChance,
  blasterRange,
  crewCode,
  crewOfCode,
  legalInputs,
  rankOf,
  shotsFor,
  skillsOf,
  tileAt,
  walksFor,
  type BattleState,
  type Crew,
  type FightDef,
} from '../src/sim/battle';
import { EPISODES, crewOfRulesId, episodeFromRulesId, episodeRulesId, withAudience, withCrew, withReel } from '../src/sim/episode';

/**
 * R42 (combat redesign phase 2, owner 8 Dec: toward FF Tactics and XCOM): jobs any
 * hero can take, a trait each, and a pick of two skills at each of three ranks.
 * Stage 4 duo, as in tests/tactics.test.ts: crates at (0,2), (5,2), (1,4) and (4,4).
 */
const base: FightDef = { ...FIGHTS.duo!, id: 'jobs-duo', set: 'stage4' };
const withJobs = (crew: Crew): FightDef => ({ ...base, crew });

function placed(fight: FightDef, seed: number, red: number, blue: number, monster: number, facing = 2): BattleState {
  const s = battleRules(fight).init(seed);
  return {
    ...s,
    heroes: s.heroes.map((h, i) => ({ ...h, morphed: true, tile: i === 0 ? red : blue })),
    monster: { ...s.monster, tile: monster, facing, aims: [] },
  };
}

describe('jobs and skills as data (R42)', () => {
  it('has four jobs, each with three ranks of two different skills', () => {
    expect(JOBS).toHaveLength(4);
    const ids = JOBS.flatMap((j) => JOB_DEFS[j].ranks.flatMap((r) => r.map((s) => s.id)));
    expect(ids).toHaveLength(24);
    expect(new Set(ids).size).toBe(24);
  });

  it('reaches ranks at 60, 160 and 320 job points', () => {
    expect([0, 59, 60, 159, 160, 319, 320, 9999].map(rankOf)).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
  });

  it('writes a crew as two characters a hero and reads it back, refusing a skipped rank', () => {
    const crew: Crew = { red: { job: 'brawler', picks: [1, 2, 0] }, pink: { job: 'medic', picks: [2, 2, 1] } };
    const code = crewCode(crew);
    expect(code).toHaveLength(10);
    expect(crewOfCode(code)).toEqual(crew);
    expect(crewCode({})).toBe('');
    expect(crewOfCode('1300000000')).toBeNull(); // picks [0, 1, 1]: rank 2 without rank 1
    expect(crewOfCode('5000000000')).toBeNull();
    expect(skillsOf(crew.red)).toEqual(['haymaker', 'tumble']);
  });

  it('puts the crew in the episode rules id, so a share code rebuilds the same crew', () => {
    const crew: Crew = { red: { job: 'gunner', picks: [1, 0, 0] } };
    const ep = withCrew(withReel(withAudience(EPISODES['finale-part-one']!, 2), ['violet']), crew);
    const id = episodeRulesId(ep);
    expect(id).toMatch(/-a2-ra-c[0-9a-q]{10}$/);
    expect(crewOfRulesId(id)).toEqual(crew);
    const back = episodeFromRulesId(id)!;
    expect(back).not.toBeNull();
    expect(episodeRulesId(back)).toBe(id);
    for (const p of back.phases) if (p.kind === 'battle') expect(p.fight.crew).toEqual(crew);
    // No crew: the id is as before.
    expect(episodeRulesId(withCrew(EPISODES.pilot!, {}))).toBe('ep-pilot');
  });
});

describe('traits (R42)', () => {
  it('gives a Bodyguard more HP and a Sharpshooter a longer blaster', () => {
    const f = withJobs({ red: { job: 'guardian', picks: [0, 0, 0] }, blue: { job: 'gunner', picks: [0, 0, 0] } });
    const s = battleRules(f).init(1);
    expect(s.heroes[0]!.maxHp).toBe(TUNING.heroHp + JOB_TUNING.guardianHp);
    expect(blasterRange(f, s.heroes[1]!)).toBe(BLASTER.range + 1);
    expect(blasterRange(base, s.heroes[1]!)).toBe(BLASTER.range);
  });

  it('lets a Sharpshooter shoot from five tiles off, where anyone else cannot', () => {
    const f = withJobs({ red: { job: 'gunner', picks: [0, 0, 0] } });
    const s = placed(f, 1, tileAt(3, 5), tileAt(0, 5), tileAt(3, 0));
    expect(shotsFor(f, s, s.heroes[0]!).some((i) => i.act === 'shoot' && i.dir === 0)).toBe(true);
    expect(shotsFor(base, s, s.heroes[0]!).some((i) => i.act === 'shoot' && i.dir === 0)).toBe(false);
  });
});

describe('rank skills (R42)', () => {
  it('Tumble dashes a tile further, and walks no further', () => {
    const f = withJobs({ red: { job: 'brawler', picks: [1, 2, 0] } });
    const s = placed(f, 1, tileAt(2, 5), tileAt(5, 5), tileAt(3, 0));
    expect(walksFor(f, s, s.heroes[0]!).walk).toEqual(walksFor(base, s, s.heroes[0]!).walk);
    expect(walksFor(f, s, s.heroes[0]!).dash.length).toBeGreaterThan(walksFor(base, s, s.heroes[0]!).dash.length);
  });

  it('Steady Aim and Deadeye raise a far blaster shot\'s chance', () => {
    const f = withJobs({ red: { job: 'gunner', picks: [1, 1, 1] } });
    const s = placed(f, 1, tileAt(3, 5), tileAt(0, 5), tileAt(3, 1));
    expect(blasterChance(f, s, s.heroes[0]!, 4)).toBeGreaterThan(blasterChance(base, s, s.heroes[0]!, 4));
  });

  it('Second Wind keeps an unmorphed hero up on 1 HP, once', () => {
    const f = withJobs({ red: { job: 'brawler', picks: [1, 1, 2] } });
    const r = battleRules(f);
    let s = placed(f, 3, tileAt(2, 3), tileAt(5, 5), tileAt(2, 2));
    s = { ...s, heroes: s.heroes.map((h, i) => (i === 0 ? { ...h, morphed: false, hp: 1 } : h)), monster: { ...s.monster, aims: [[tileAt(2, 3)]] } };
    while (s.round === 1 && s.outcome === 'ongoing') s = r.step(s, legalInputs(s, f).find((i) => i.act === 'play')!);
    expect(s.events.some((e) => e.e === 'second-wind')).toBe(true);
    expect(s.heroes[0]!.down).toBe(false);
    expect(s.heroes[0]!.hp).toBe(1);
  });

  it('Revive lets a Stage Medic lift a downed hero in reach', () => {
    const f = withJobs({ blue: { job: 'medic', picks: [1, 1, 0] } });
    const r = battleRules(f);
    let s = placed(f, 1, tileAt(2, 5), tileAt(3, 5), tileAt(3, 0));
    s = { ...s, heroes: s.heroes.map((h, i) => (i === 0 ? { ...h, morphed: false, hp: 0, down: true } : h)) };
    const lift = legalInputs(s, f).find((i) => i.act === 'heal' && i.hero === 1 && i.target === 0);
    expect(lift).toBeDefined();
    expect(legalInputs(s, base).some((i) => i.act === 'heal' && i.target === 0)).toBe(false);
    s = r.step(s, lift!);
    expect(s.heroes[0]!.down).toBe(false);
    expect(s.heroes[0]!.hp).toBe(TUNING.heal + JOB_TUNING.medicHeal);
  });

  it('Stand Firm braces for free', () => {
    const f = withJobs({ red: { job: 'guardian', picks: [1, 1, 1] } });
    const s = battleRules(f).step(placed(f, 1, tileAt(2, 5), tileAt(5, 5), tileAt(3, 0)), { hero: 0, act: 'guard' });
    expect(s.heroes[0]!.spent ?? 0).toBe(0);
    expect(s.heroes[0]!.guard).toBe(true);
  });

  it('a fight with no crew plays exactly as before', () => {
    const a = battleRules(base);
    const b = battleRules(withJobs({}));
    let sa = a.init(9);
    let sb = b.init(9);
    for (let n = 0; n < 30 && sa.outcome === 'ongoing'; n++) {
      const i = legalInputs(sa, base)[n % legalInputs(sa, base).length]!;
      sa = a.step(sa, i);
      sb = b.step(sb, i);
    }
    expect(sb).toEqual(sa);
  });
});
