import type { SaveData } from '../../save/save';
import { episodeCodec } from '../../save/episodeCodec';
import { decodeShareCode } from '../../save/shareCode';
import { MIXES, RERUN, type MixId } from '../../sim/battle';
import { EPISODE_VERSION, cleanReel, episodeFromRulesId, episodeRules, takesReel, type EpisodeDef } from '../../sim/episode';
import { SEASON } from '../../story';

/**
 * The Rerun is built from your replays (R6): the saved best run of every
 * episode before the finale is re-run from its share code, and every colour
 * mix it used is counted. The most used, up to five, are its reel. Pure: it
 * reads the save and runs the deterministic sim, nothing else.
 */
export interface ReelUse {
  id: MixId;
  name: string;
  uses: number;
}

export interface ReelView {
  reel: MixId[];
  /** What it counted, most used first: the reel is the first five. */
  uses: ReelUse[];
  /** How many saved runs it re-ran. 0 means the 2006 show's own reel. */
  runs: number;
}

/** The mixes a share code's run used, by how often and in the order first used, or null for a code this build cannot replay. */
export function mixUses(code: string): Map<MixId, number> | null {
  try {
    const replay = decodeShareCode(code, episodeCodec);
    if (replay.version !== EPISODE_VERSION) return null;
    const ep = episodeFromRulesId(replay.rules);
    if (!ep) return null;
    const rules = episodeRules(ep);
    let state = rules.init(replay.seed >>> 0);
    const uses = new Map<MixId, number>();
    for (const input of replay.inputs) {
      state = rules.step(state, input);
      for (const e of state.battle?.events ?? []) if (e.e === 'mix') uses.set(e.mix, (uses.get(e.mix) ?? 0) + 1);
    }
    return uses;
  } catch {
    return null;
  }
}

/** The Rerun's reel for an episode from the save, or null for an episode without The Rerun. */
export function reelFor(ep: EpisodeDef, save: SaveData): ReelView | null {
  if (!takesReel(ep)) return null;
  const before = SEASON.slice(0, Math.max(0, SEASON.findIndex((e) => e.id === ep.id)));
  const total = new Map<MixId, number>();
  let runs = 0;
  for (const e of before) {
    const code = save.episodes[e.id]?.bestCode;
    const uses = code ? mixUses(code) : null;
    if (!uses) continue;
    runs += 1;
    for (const [id, n] of uses) total.set(id, (total.get(id) ?? 0) + n);
  }
  if (runs === 0) {
    const written = writtenReel(ep);
    return { reel: written, uses: written.map((id) => ({ id, name: nameOf(id), uses: 0 })), runs: 0 };
  }
  // Most used first; a tie goes to the mix listed first in the move list, so the reel never depends on map order.
  const uses = [...total.entries()]
    .sort((a, b) => b[1] - a[1] || MIXES.findIndex((m) => m.id === a[0]) - MIXES.findIndex((m) => m.id === b[0]))
    .map(([id, n]) => ({ id, name: nameOf(id), uses: n }));
  return { reel: cleanReel(uses.slice(0, RERUN.reelMax).map((u) => u.id)), uses, runs };
}

/** The reel the episode is written with: the 2006 show's best-known mixes. */
function writtenReel(ep: EpisodeDef): MixId[] {
  for (const p of ep.phases) if (p.kind === 'battle' && p.fight.monster.gimmick === 'rerun') return [...(p.fight.reel ?? [])];
  return [];
}

const nameOf = (id: MixId): string => MIXES.find((m) => m.id === id)?.name ?? id;

/** One line for the screen: what The Rerun has on its reel, and where it got it. */
export function reelLine(view: ReelView): string {
  if (view.runs === 0) return `The Rerun has the 2006 show's best-known mixes on its reel: ${view.uses.map((u) => u.name).join(', ')}. Watch episodes 1 to 3 and it learns yours instead.`;
  if (view.reel.length === 0) return 'The Rerun has watched your episodes and found no mixes to air. Nothing on its reel yet.';
  const shown = view.uses.slice(0, view.reel.length).map((u) => `${u.name} (${u.uses}x)`);
  return `The Rerun has watched your best runs and put your favourite mixes on its reel: ${shown.join(', ')}. Mixes on its reel pay half, and it airs them back at you.`;
}
