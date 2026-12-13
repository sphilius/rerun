import { describe, expect, it } from 'vitest';
import { FIGHTS, TUNING, battleRules, initBattle, laughTrack, legalInputs, type BattleState, type FightDef } from '../src/sim/battle';
import { EPISODES, awaitingNext, awaitingRetry, episodeInputs, episodeRules, isNext, type EpisodeDef, type EpisodeInput, type EpisodeState } from '../src/sim/episode';
import { EPISODE_BOTS, runEpisodeBot } from '../src/bots/episodeBots';

/**
 * R33 (the owner's playtest, 5 Dec): Red morphed against the Greylings and was back in street clothes when the
 * Solvent fight began. A suit stays on from one fight of an episode to the next; only the fight itself takes it
 * off (a suit break, a monster's move, a hazard).
 */
const tiny = (id: string, hp: number): FightDef => ({ ...FIGHTS.duo!, id, monster: laughTrack(hp, 1) });
const twoFights: EpisodeDef = {
  id: 'carry-two',
  phases: [
    { kind: 'battle', fight: tiny('carry-one', 10) },
    { kind: 'battle', fight: tiny('carry-two', 10) },
  ],
  retries: 1,
};
/** A first fight to win, then one nobody wins in time, to reach a retry. */
const thenAWall: EpisodeDef = {
  id: 'carry-wall',
  phases: [
    { kind: 'battle', fight: tiny('carry-first', 10) },
    { kind: 'battle', fight: { ...tiny('carry-wall', 999), maxRounds: 2 } },
  ],
  retries: 1,
};

const isAct = (i: EpisodeInput, act: string, hero?: number): boolean => 'act' in i && i.act === act && (hero === undefined || i.hero === hero);

/** Plays until `stop` says so. Red morphs when `redMorphs`; nobody else ever does. */
function play(ep: EpisodeDef, seed: number, redMorphs: boolean, stop: (s: EpisodeState) => boolean): EpisodeState {
  const rules = episodeRules(ep);
  let state = rules.init(seed);
  for (let n = 0; n < 400 && !stop(state) && !rules.isOver(state); n++) {
    const legal = episodeInputs(ep, state);
    const pick =
      (redMorphs ? legal.find((i) => isAct(i, 'morph', 0)) : undefined) ??
      legal.find((i) => isAct(i, 'strike')) ??
      legal.find((i) => !isAct(i, 'morph')) ??
      legal[0]!;
    state = rules.step(state, pick);
  }
  return state;
}

const hero = (s: EpisodeState, colour: string) => s.battle!.heroes.find((h) => h.colour === colour)!;

describe('suits carry from one fight to the next (R33)', () => {
  it('a hero who ends a won fight in the suit starts the next fight in it, and is not offered the morph again', () => {
    const rules = episodeRules(twoFights);
    const won = play(twoFights, 3, true, (s) => awaitingNext(s));
    expect(awaitingNext(won)).toBe(true);
    expect(hero(won, 'red').morphed).toBe(true);
    const next = rules.step(won, { next: true });
    expect(next.phase).toBe(1);
    expect(next.suited).toEqual(['red']);
    expect(hero(next, 'red').morphed).toBe(true);
    expect(hero(next, 'blue').morphed).toBe(false);
    const legal = episodeInputs(twoFights, next);
    expect(legal.some((i) => isAct(i, 'morph', 0))).toBe(false);
    expect(legal.some((i) => isAct(i, 'morph', 1))).toBe(true);
    // The new fight is new in every other way but health: the starting meter, round 1.
    // R49 (owner, 9 Dec): health carries over from the first bout, never below the suit-break floor.
    expect(next.battle!.meter).toBe(TUNING.meterStart);
    expect(next.battle!.round).toBe(1);
    expect(hero(next, 'red').hp).toBe(Math.max(TUNING.suitBreakHp, hero(won, 'red').hp));
  });

  it('a hero who never morphed starts the next fight in street clothes', () => {
    const rules = episodeRules(twoFights);
    const won = play(twoFights, 3, false, (s) => awaitingNext(s));
    expect(awaitingNext(won)).toBe(true);
    const next = rules.step(won, { next: true });
    expect(next.suited).toEqual([]);
    expect(next.battle!.heroes.every((h) => !h.morphed)).toBe(true);
  });

  it('a suit the fight took off stays off: only a hero suited at the win carries it', () => {
    const rules = episodeRules(twoFights);
    const won = play(twoFights, 3, true, (s) => awaitingNext(s));
    const broken: EpisodeState = { ...won, battle: { ...won.battle!, heroes: won.battle!.heroes.map((h) => (h.colour === 'red' ? { ...h, morphed: false } : h)) } };
    const next = rules.step(broken, { next: true });
    expect(next.suited).toEqual([]);
    expect(hero(next, 'red').morphed).toBe(false);
  });

  it('a retry of the next fight starts as its first try did', () => {
    const rules = episodeRules(thenAWall);
    const lost = play(thenAWall, 5, true, (s) => s.phase === 1 && awaitingRetry(thenAWall, s));
    expect(awaitingRetry(thenAWall, lost)).toBe(true);
    const again = rules.step(lost, { retry: true });
    expect(again.attempt).toBe(1);
    expect(again.suited).toEqual(['red']);
    expect(hero(again, 'red').morphed).toBe(true);
    expect(hero(again, 'blue').morphed).toBe(false);
  });

  it('a hero who runs in later arrives in the suit they kept, and a fight with nobody carried is the fight it always was', () => {
    const fight = FIGHTS.pilot!; // R50: Red and Pink start, Blue runs in at round 2.
    expect('arriveSuited' in initBattle(fight, 7)).toBe(false);
    expect(initBattle(fight, 7).heroes.every((h) => !h.morphed)).toBe(true);
    let s: BattleState = initBattle(fight, 7, ['blue']);
    expect(s.arriveSuited).toEqual(['blue']);
    expect(s.heroes.map((h) => h.colour)).toEqual(['red', 'pink']);
    for (let n = 0; n < 60 && s.outcome === 'ongoing' && !s.heroes.some((h) => h.colour === 'blue'); n++) {
      const legal = legalInputs(s);
      s = battleRules(fight).step(s, legal.find((i) => i.act === 'play') ?? legal[0]!);
    }
    const blue = s.heroes.find((h) => h.colour === 'blue');
    expect(blue?.morphed).toBe(true);
  });

  it('holds in every episode as the bots play it: each fight opens with the suits the last one ended in', () => {
    let carried = 0;
    let pilotRedKept = false;
    for (const ep of Object.values(EPISODES)) {
      const rules = episodeRules(ep);
      for (const bot of EPISODE_BOTS) {
        for (const seed of [1, 2, 3]) {
          const run = runEpisodeBot(ep, bot, seed);
          let state = rules.init(seed);
          for (const input of run.inputs) {
            const before = state;
            state = rules.step(state, input);
            if (!isNext(input) || !before.battle || !state.battle) continue;
            for (const h of state.battle.heroes) {
              const was = before.battle.heroes.find((x) => x.colour === h.colour);
              expect(h.morphed, `${ep.id} ${bot.name} seed ${seed}: ${h.colour}`).toBe(!!was && was.morphed && !was.down);
              if (h.morphed) carried += 1;
              if (h.morphed && ep.id === 'pilot' && h.colour === 'red') pilotRedKept = true;
            }
          }
        }
      }
    }
    expect(carried).toBeGreaterThan(0);
    // The owner's case: Red, suited against the Greylings, is still suited when Solvent's fight begins.
    expect(pilotRedKept).toBe(true);
  });
});
