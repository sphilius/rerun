import { describe, expect, it } from 'vitest';
import { EPISODES, EPISODE_VERSION, SIGHTINGS, episodeRules, withAudience, withReel, type EpisodeDef, type EpisodeInput } from '../src/sim/episode';
import { EPISODE_BOTS, runEpisodeBot } from '../src/bots/episodeBots';
import { episodeCodec } from '../src/save/episodeCodec';
import { encodeShareCode } from '../src/save/shareCode';
import { emptySave, parseSave, recordRun } from '../src/save/save';
import { PROBLEMS, ROOM_MAX, checkCode, dropFromRoom, keepInRoom, roomShelves, runLine } from '../src/director/room';

/** R6.8: the Director's Room checks every code by re-running it. */
const codeFor = (ep: EpisodeDef, seed: number, bot = 2, edit = (i: EpisodeInput[]) => i, rules = episodeRules(ep).id, version = EPISODE_VERSION) => {
  const run = runEpisodeBot(ep, EPISODE_BOTS[bot]!, seed);
  return { run, code: encodeShareCode({ rules, version, seed, inputs: edit(run.inputs) }, episodeCodec) };
};
const finale = withAudience(withReel(EPISODES['finale-part-one']!, ['violet', 'lime']), 2);

describe('checking a code (R6.8)', () => {
  it('re-runs a good code and says what it proves', () => {
    const { run, code } = codeFor(finale, 3);
    const r = checkCode(code);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r).toMatchObject({ number: 4, title: 'Series Finale, Part 1', won: true, score: run.score, ending: null, audience: 'Must-see TV', reel: ['Violet Lance', 'Lime Spark'] });
    expect(r.inputs).toEqual(run.inputs);
    expect(runLine(r)).toContain(`Score ${run.score}`);
    expect(runLine(r)).toContain("Loopwyrm's reel: Violet Lance, Lime Spark");
    expect(checkCode(code.toLowerCase().replace(/-/g, ' '))).toMatchObject({ ok: true, code });
  });

  it('says why a code cannot replay, in plain words', () => {
    const { code } = codeFor(EPISODES.pilot!, 4);
    const typo = code.slice(0, 10) + (code[10] === 'A' ? 'B' : 'A') + code.slice(11);
    expect(checkCode(typo)).toEqual({ ok: false, problem: 'typo', message: PROBLEMS.typo });
    expect(checkCode('hello')).toMatchObject({ ok: false, problem: 'not-a-code' });
    expect(checkCode(codeFor(EPISODES.pilot!, 4, 2, (i) => i, 'ep-season-two').code)).toMatchObject({ problem: 'unknown-episode' });
    expect(checkCode(codeFor(EPISODES.pilot!, 4, 2, (i) => i, 'ep-pilot', EPISODE_VERSION + 1).code)).toMatchObject({ problem: 'other-build' });
    expect(checkCode(codeFor(EPISODES.pilot!, 4, 2, (i) => i.slice(0, 5)).code)).toMatchObject({ problem: 'unfinished' });
  });

  it('gives an R4 code for episode 2 (no Garage input) the older-build message, not a wrong result', () => {
    const { code } = codeFor(EPISODES['previously-on']!, 5, 2, (inputs) => inputs.filter((i) => !('titan' in i && i.titan === 'fit')));
    expect(checkCode(code)).toEqual({ ok: false, problem: 'old-build', message: PROBLEMS['old-build'] });
  });
});

describe('the room (R6.8)', () => {
  const p1 = codeFor(EPISODES.pilot!, 4);
  const p2 = codeFor(EPISODES.pilot!, 9);
  const f = codeFor(finale, 3);
  const save = keepInRoom(keepInRoom(recordRun(emptySave(), 'pilot', p1.run.score, p1.code), p2.code), f.code);

  it('keeps opened codes newest first, once each, and at most ROOM_MAX', () => {
    expect(save.room).toEqual([f.code, p2.code]);
    expect(keepInRoom(save, p2.code.toLowerCase()).room).toEqual([p2.code, f.code]);
    expect(dropFromRoom(save, f.code).room).toEqual([p2.code]);
    let big = emptySave();
    for (let i = 0; i < ROOM_MAX + 5; i++) big = keepInRoom(big, `CODE-${i}`);
    expect(big.room).toHaveLength(ROOM_MAX);
    expect(parseSave(JSON.stringify(save)).room).toEqual(save.room);
    expect(parseSave(JSON.stringify({ ...save, room: undefined })).room).toEqual([]);
  });

  it('ranks your best and the codes you opened per episode, best score first, in season order', () => {
    const shelves = roomShelves(save);
    expect(shelves.map((s) => s.title)).toEqual(['Pilot', 'Series Finale, Part 1']);
    const pilot = shelves[0]!.entries;
    expect(pilot).toHaveLength(2);
    expect(pilot[0]!.run.score).toBeGreaterThanOrEqual(pilot[1]!.run.score);
    expect(pilot.find((e) => e.yours)!.run.code).toBe(p1.code);
    expect(shelves[1]!.entries[0]).toMatchObject({ yours: false });
  });

  it('counts a code once even when it is both your best and opened, and leaves out codes that no longer replay', () => {
    const twice = keepInRoom(save, p1.code);
    expect(roomShelves(twice)[0]!.entries).toHaveLength(2);
    expect(roomShelves(twice)[0]!.entries.find((e) => e.run.code === p1.code)!.yours).toBe(true);
    expect(roomShelves(keepInRoom(emptySave(), 'ZZZZ'))).toEqual([]);
  });
});

describe("a sighting in the Director's Room (R11.4)", () => {
  it('checks its code, names it, and shelves it after the episodes', () => {
    const side = SIGHTINGS[0]!;
    const { run, code } = codeFor(side.ep, 2);
    const r = checkCode(code);
    expect(r).toMatchObject({ ok: true, number: 0, title: 'Sighting: The Old Arcade', won: true, score: run.score });
    const pilot = codeFor(EPISODES.pilot!, 1);
    const save = recordRun(recordRun(emptySave(), side.id, run.score, code), 'pilot', pilot.run.won ? 1 : 0, pilot.code);
    expect(roomShelves(save).map((s) => s.title)).toEqual(['Pilot', 'Sighting: The Old Arcade']);
  });
});
