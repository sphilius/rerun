import { describe, expect, it } from 'vitest';
import {
  FIGHTS,
  BLASTER,
  SQUAD_THROW,
  battleRules,
  boltPath,
  distance,
  inCover,
  legalInputs,
  shotsFor,
  tileAt,
  walksFor,
  type BattleEvent,
  type BattleState,
  type FightDef,
} from '../src/sim/battle';

/**
 * R40.3 to R40.5 (owner, 8 Dec: "push more into the X-Com and FF Tactics
 * gameplay", "Add overwatch and the Into the Breach mechanics", "long range
 * weaponry" for heroes and enemies): dash, blasters, overwatch, cover, the
 * monster's shots and the Greylings' throws, on Stage 4 (crates at (0,2),
 * (5,2), (1,4) and (4,4); cameras at (0,3) and (5,3)).
 */
const duo: FightDef = { ...FIGHTS.duo!, id: 'tactics-duo', set: 'stage4' };
const r = battleRules(duo);

/** Duo state with the heroes and monster placed, the monster's aims cleared, and the cameras kept. */
function placed(seed: number, red: number, blue: number, monster: number, facing = 2): BattleState {
  const s = r.init(seed);
  return {
    ...s,
    heroes: s.heroes.map((h, i) => ({ ...h, morphed: true, tile: i === 0 ? red : blue })),
    monster: { ...s.monster, tile: monster, facing, aims: [] },
  };
}

/** Ends the round: every hero still to act plays to the cameras. */
function endRound(s: BattleState): BattleState {
  let st = s;
  while (st.round === s.round && st.outcome === 'ongoing') {
    const hero = legalInputs(st, duo).find((i) => i.act === 'play')!;
    st = r.step(st, hero);
  }
  return st;
}

const events = (s: BattleState, e: BattleEvent['e']) => s.events.filter((x) => x.e === e);

describe('dash (R40.3)', () => {
  it('lets a hero with both actions walk twice as far in one go, for the whole turn', () => {
    const s = placed(1, tileAt(0, 5), tileAt(5, 5), tileAt(3, 0));
    const red = s.heroes[0]!;
    const { walk, dash } = walksFor(duo, s, red);
    expect(dash.length).toBeGreaterThan(0);
    expect(dash.every((t) => !walk.includes(t))).toBe(true);
    const far = dash.reduce((a, t) => (distance(t, red.tile!) > distance(a, red.tile!) ? t : a));
    expect(distance(far, red.tile!)).toBeGreaterThan(3);
    const after = r.step(s, { hero: 0, act: 'move', to: far });
    expect(after.heroes[0]!.acted).toBe(true);
    expect(events(after, 'move')).toEqual([{ e: 'move', hero: 0, from: red.tile, to: far, dash: true }]);
    // Halfway through a turn there is no dash.
    const half = r.step(s, { hero: 0, act: 'play' });
    expect(walksFor(duo, half, half.heroes[0]!).dash).toEqual([]);
  });
});

describe('blasters (R40.3)', () => {
  it('fire down a clear row or column at the first thing, 2 to 4 tiles off, and shove the monster along the line', () => {
    let checked = 0;
    for (let seed = 1; seed <= 40 && checked < 3; seed++) {
      // Red at (2,5), the monster three tiles north at (2,2): a clear column.
      const s = placed(seed, tileAt(2, 5), tileAt(5, 5), tileAt(2, 2));
      const shots = shotsFor(duo, s, s.heroes[0]!);
      expect(shots).toEqual([{ hero: 0, act: 'shoot', dir: 0 }]);
      const after = r.step(s, shots[0]!);
      const shot = events(after, 'shoot')[0] as Extract<BattleEvent, { e: 'shoot' }>;
      expect(shot).toMatchObject({ hero: 0, at: tileAt(2, 2), what: 'monster' });
      if (shot.dmg === 0) continue;
      expect(shot.dmg).toBeGreaterThanOrEqual(BLASTER.morphed[0]);
      expect(after.monster.tile).toBe(tileAt(2, 1));
      checked += 1;
    }
    expect(checked).toBeGreaterThan(0);
  });

  it('are blocked by an ally in the way, and next to the monster a hero strikes instead', () => {
    const blocked = placed(1, tileAt(2, 5), tileAt(2, 4), tileAt(2, 2));
    expect(shotsFor(duo, blocked, blocked.heroes[0]!)).toEqual([]);
    expect(boltPath(duo, blocked, tileAt(2, 5), 0, BLASTER.range)).toMatchObject({ what: 'hero', k: 1 });
    const close = placed(1, tileAt(2, 3), tileAt(5, 5), tileAt(2, 2));
    expect(shotsFor(duo, close, close.heroes[0]!)).toEqual([]);
  });
});

describe('overwatch (R40.4)', () => {
  it('ends the turn, then shoots the monster on the first step it takes into reach', () => {
    let fired = 0;
    for (let seed = 1; seed <= 20; seed++) {
      // Red is nearest, so the monster walks at Red; Blue is far off.
      const s = placed(seed, tileAt(2, 4), tileAt(5, 5), tileAt(2, 1));
      const watching = r.step(s, { hero: 0, act: 'watch' });
      expect(watching.heroes[0]!.acted).toBe(true);
      expect(watching.heroes[0]!.watch).toBe(true);
      const next = endRound(watching);
      const shots = events(next, 'overwatch');
      expect(shots.length).toBeLessThanOrEqual(1);
      if (shots.length) fired += 1;
      expect(next.heroes[0]!.watch).toBeFalsy();
    }
    expect(fired).toBeGreaterThan(10);
  });
});

describe('cover (R40.2)', () => {
  it('counts a crate between the hero and the monster, and halves the aim that lands there', () => {
    // Blue at (5,3) is behind the crate at (5,2) from a monster to the north.
    const s = placed(1, tileAt(0, 5), tileAt(5, 3), tileAt(5, 0));
    expect(inCover(duo, s, s.heroes[1]!)).toBe(true);
    expect(inCover(duo, s, s.heroes[0]!)).toBe(false);
    const aimed: BattleState = { ...s, monster: { ...s.monster, aims: [[tileAt(5, 3)]] } };
    const after = endRound(aimed);
    expect(events(after, 'in-cover')).toEqual([{ e: 'in-cover', hero: 1, aim: 0 }]);
  });
});

describe('monster shots and Greyling throws (R40.5)', () => {
  const shooter: FightDef = { ...duo, id: 'tactics-shooter', monster: { ...duo.monster, attacks: 1, shots: 1 } };
  const rs = battleRules(shooter);

  it('hit the first hero in line, so a hero can body-block for an ally', () => {
    const base = rs.init(2);
    // The monster at (2,0) fires south down column 2: Red at (2,2) stands in front of Blue at (2,4).
    const s: BattleState = {
      ...base,
      heroes: base.heroes.map((h, i) => ({ ...h, morphed: true, tile: i === 0 ? tileAt(2, 2) : tileAt(2, 4) })),
      monster: { ...base.monster, tile: tileAt(2, 0), facing: 2, aims: [[tileAt(2, 1), tileAt(2, 2), tileAt(2, 3), tileAt(2, 4), tileAt(2, 5)]], shots: [0] },
    };
    let st = s;
    while (st.round === s.round) st = rs.step(st, legalInputs(st, shooter).find((i) => i.act === 'play')!);
    expect(events(st, 'bolt')).toEqual([{ e: 'bolt', aim: 0, at: tileAt(2, 2) }]);
    const hits = events(st, 'monster-hit') as Extract<BattleEvent, { e: 'monster-hit' }>[];
    expect(hits.map((h) => h.target)).toEqual([0]);
  });

  it('aim a shot only down a line with a hero first in it', () => {
    for (let seed = 1; seed <= 10; seed++) {
      let s = rs.init(seed);
      s = { ...s, round: 2 };
      let st = s;
      while (st.round === s.round && st.outcome === 'ongoing') st = rs.step(st, legalInputs(st, shooter).find((i) => i.act === 'play')!);
      if (!st.monster.shots?.length) continue;
      const line = st.monster.aims![st.monster.shots[0]!]!;
      const first = line.find((t) => st.heroes.some((h) => !h.down && h.tile === t) || st.cameras?.includes(t));
      expect(first).toBeDefined();
    }
  });

  it('let a squad with a hero 2 or 3 tiles off down a clear line throw debris instead of walking', () => {
    const squads: FightDef = { ...duo, id: 'tactics-squad', squads: [4] };
    const rq = battleRules(squads);
    const base = rq.init(1);
    const s: BattleState = {
      ...base,
      heroes: base.heroes.map((h, i) => ({ ...h, tile: i === 0 ? tileAt(2, 5) : tileAt(5, 5) })),
      monster: { ...base.monster, tile: tileAt(5, 0), aims: [] },
      squads: base.squads!.map((q) => ({ ...q, tile: tileAt(2, 3) })),
    };
    let st = s;
    while (st.round === s.round) st = rq.step(st, legalInputs(st, squads).find((i) => i.act === 'play')!);
    expect(events(st, 'squad-throw')).toEqual([{ e: 'squad-throw', squad: 0, target: 0, dmg: SQUAD_THROW.perBody }]); // R49: one Greyling throws
    expect(st.squads![0]!.tile).toBe(tileAt(2, 3));
  });

  it('mark a body the monster destroys with its cause, and a body a hero hits as touched', () => {
    const squads: FightDef = { ...duo, id: 'tactics-cause', squads: [4] };
    const rq = battleRules(squads);
    const base = rq.init(1);
    const s: BattleState = {
      ...base,
      heroes: base.heroes.map((h, i) => ({ ...h, tile: i === 0 ? tileAt(0, 5) : tileAt(5, 5) })),
      monster: { ...base.monster, tile: tileAt(5, 0), aims: [[tileAt(2, 2)]] },
      squads: base.squads!.map((q) => ({ ...q, tile: tileAt(2, 2), bodies: q.bodies.map((b) => ({ ...b, hp: 1 })) })),
    };
    let st = s;
    while (st.round === s.round) st = rq.step(st, legalInputs(st, squads).find((i) => i.act === 'play')!);
    expect(st.squads![0]!.bodies.every((b) => b.fate === 'destroyed' && b.cause === 'monster' && !b.touched)).toBe(true);
  });
});
