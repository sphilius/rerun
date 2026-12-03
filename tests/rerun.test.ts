import { describe, expect, it } from 'vitest';
import { OFF_BOARD as FIGHTS, RATINGS, RERUN, battleRules, isRerun, roundsToGimmick, theRerun, type BattleInput, type BattleState, type FightDef } from '../src/sim/battle';

/** R6: Loopwyrm's gimmick. A trio fight against a monster that barely hits, so the clips are what we watch. */
const def = (reel: FightDef['reel']): FightDef => ({ ...FIGHTS.trio!, id: 'rerun-test', monster: { ...theRerun(500, 1), hit: [1, 1] }, ...(reel ? { reel } : {}) });
const rulesFor = (d: FightDef) => battleRules(d);

const round = (d: FightDef, s: BattleState, acts: BattleInput[]): BattleState => acts.reduce((x, i) => rulesFor(d).step(x, i), s);
const all = (act: 'play' | 'strike' | 'distract') => [0, 1, 2].map((hero) => ({ hero, act }) as BattleInput);
const suited = (s: BattleState): BattleState => {
  s.meter = 100;
  for (const h of s.heroes) h.morphed = true;
  return s;
};

describe('Loopwyrm (R6)', () => {
  it('starts with its reel from the fight, and counts down to every third round', () => {
    const d = def(['violet', 'sunburst']);
    expect(rulesFor(d).init(1).reel).toEqual(['violet', 'sunburst']);
    expect([1, 2, 3, 4, 5, 6].map((r) => roundsToGimmick(d, r))).toEqual([3, 2, 1, 3, 2, 1]);
  });

  it('pays half for a mix on its reel, with no first-use bonus', () => {
    const onReel = def(['violet']);
    const fresh = def([]);
    const mixOnce = (d: FightDef) => {
      const before = suited(rulesFor(d).init(3));
      const after = rulesFor(d).step(before, { hero: 0, act: 'mix', partner: 1 });
      return after.ratings - before.ratings;
    };
    expect(isRerun(suited(rulesFor(onReel).init(3)), 'violet')).toBe(true);
    expect(mixOnce(onReel)).toBe(RATINGS.mix >> 1);
    expect(mixOnce(fresh)).toBe(RATINGS.mix + RATINGS.newMix);
  });

  it('a reel mix as the final blow earns no flair', () => {
    const finish = (d: FightDef) => {
      const s = suited(rulesFor(d).init(3));
      s.monster.hp = 1;
      return rulesFor(d).step(s, { hero: 0, act: 'mix', partner: 1 });
    };
    expect(finish(def(['violet'])).events.some((e) => e.e === 'ratings' && e.why === 'flair')).toBe(false);
    expect(finish(def([])).events.some((e) => e.e === 'ratings' && e.why === 'flair')).toBe(true);
  });

  it('airs a clip from its reel at the end of round 3, hitting every standing hero', () => {
    const d = def(['violet', 'sunburst']);
    let s = rulesFor(d).init(5);
    s = round(d, s, all('play'));
    s = round(d, s, all('play'));
    expect(s.events.some((e) => e.e === 'clip')).toBe(false);
    const hp = s.heroes.map((h) => h.hp);
    s = round(d, s, all('play'));
    expect(s.events).toContainEqual({ e: 'clip', mix: 'violet', booed: false, learned: [] });
    const clipHits = s.events.filter((e) => e.e === 'monster-hit').length;
    expect(clipHits).toBe(3 + 1);
    s.heroes.forEach((h, i) => expect(h.hp).toBeLessThan(hp[i]!));
    for (let k = 0; k < 3; k++) s = round(d, s, all('play'));
    expect(s.events).toContainEqual({ e: 'clip', mix: 'sunburst', booed: false, learned: [] });
  });

  it('a clip is halved on a hero in a suit', () => {
    const d = { ...def(['violet']), monster: { ...theRerun(500, 0) } };
    let s = suited(rulesFor(d).init(2));
    for (let k = 0; k < 3; k++) s = round(d, s, all('strike'));
    const hits = s.events.filter((e) => e.e === 'monster-hit').map((e) => (e.e === 'monster-hit' ? e.dmg : 0));
    expect(hits).toHaveLength(3);
    for (const h of hits) expect(h).toBeLessThanOrEqual(RERUN.hit[1] >> 1);
  });

  it('a fresh mix since the last clip boos it off: no hits, the crowd pays, and the reel learns it', () => {
    const d = { ...def(['violet']), monster: { ...theRerun(500, 0) } };
    let s = suited(rulesFor(d).init(7));
    s = round(d, s, [{ hero: 1, act: 'mix', partner: 2 }, { hero: 0, act: 'play' }]);
    expect(s.freshMixes).toEqual(['seafoam']);
    s = round(d, s, all('play'));
    const before = s.ratings;
    s = round(d, s, all('play'));
    expect(s.events).toContainEqual({ e: 'clip', mix: 'violet', booed: true, learned: ['seafoam'] });
    expect(s.events.some((e) => e.e === 'monster-hit')).toBe(false);
    expect(s.events).toContainEqual({ e: 'ratings', points: RERUN.booRatings, why: 'booed' });
    expect(s.ratings).toBeGreaterThan(before);
    expect(s.reel).toEqual(['violet', 'seafoam']);
    expect(s.freshMixes).toEqual([]);
    expect(isRerun(s, 'seafoam')).toBe(true);
  });

  it('with an empty reel airs nothing until it has seen a mix, then learns it', () => {
    const d = { ...def([]), monster: { ...theRerun(500, 0) } };
    let s = rulesFor(d).init(4);
    for (let k = 0; k < 3; k++) s = round(d, s, all('play'));
    expect(s.events.some((e) => e.e === 'clip')).toBe(false);
    s = suited(s);
    s = round(d, s, [{ hero: 0, act: 'mix', partner: 2 }, { hero: 1, act: 'play' }]);
    s = round(d, s, all('play'));
    s = round(d, s, all('play'));
    expect(s.events).toContainEqual({ e: 'clip', mix: 'sunburst', booed: true, learned: ['sunburst'] });
    expect(s.reel).toEqual(['sunburst']);
  });

  it('a clip that downs the whole team loses the fight', () => {
    const d = { ...def(['violet']), monster: { ...theRerun(500, 0) } };
    let s = rulesFor(d).init(4);
    s = round(d, s, all('play'));
    s = round(d, s, all('play'));
    for (const h of s.heroes) h.hp = 1;
    s = round(d, s, all('play'));
    expect(s.outcome).toBe('lost');
    expect(s.events).toContainEqual({ e: 'lost', why: 'wiped' });
  });

  it('leaves fights without it as they were: no reel in the state', () => {
    const s = battleRules(FIGHTS.trio!).init(1);
    expect('reel' in s).toBe(false);
    expect('freshMixes' in s).toBe(false);
  });
});
