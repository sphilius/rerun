import { ownPart, setFitted, type SaveData } from '../../save/save';
import { PARTS, SLOTS, isLoadout, partById, partsOf, type PartDef, type SlotId } from '../../sim/garage';
import { seasonSummary } from './season';
import { EPISODES } from '../../sim/episode';
import type { GiantDef } from '../../sim/giant';
import { SEASON } from '../../story';

/**
 * The Garage's books (R5): Evermore pays for parts out of the season's ratings.
 * The parts budget is the season score (the best ratings of each aired
 * episode) minus what has been spent; bought parts stay bought, with no
 * refunds. Pure, for the Garage screen, Evermore and the end card.
 */
export interface GarageBooks {
  season: number;
  spent: number;
  budget: number;
}

/** What the owned parts cost. Unknown ids (a part renamed since) cost nothing. */
export const spentOn = (owned: readonly string[]): number => owned.reduce((n, id) => n + (partById(id)?.cost ?? 0), 0);

export function garageBooks(save: SaveData): GarageBooks {
  const season = seasonSummary(save).score;
  const spent = spentOn(save.garage.owned);
  return { season, spent, budget: Math.max(0, season - spent) };
}

/** Whether a part is in hand: the foam prop's parts always are. */
export const owns = (save: SaveData, part: PartDef): boolean => part.cost === 0 || save.garage.owned.includes(part.id);

export const canBuy = (save: SaveData, part: PartDef): boolean => !owns(save, part) && part.cost <= garageBooks(save).budget;

/** Buys a part if the budget covers it; otherwise the save is unchanged. */
export function buyPart(save: SaveData, id: string): SaveData {
  const part = partById(id);
  if (!part || !canBuy(save, part)) return save;
  return ownPart(save, id);
}

/** Whether every part of a loadout is in hand, so it can be fitted. */
export const canFit = (save: SaveData, loadout: number): boolean => isLoadout(loadout) && partsOf(loadout).every((p) => owns(save, p));

/** Fits a loadout if every part is in hand; otherwise the save is unchanged. */
export const fitLoadout = (save: SaveData, loadout: number): SaveData => (canFit(save, loadout) ? setFitted(save, loadout) : save);

/** The loadout the Garage opens on: the one fitted last, if it can still be fitted, else the foam prop. */
export const openingLoadout = (save: SaveData): number => (canFit(save, save.garage.fitted) ? save.garage.fitted : 0);

/** The cheapest part not yet bought, for the end card's "enough for" line. Null when everything is bought. */
export function nextPart(save: SaveData): PartDef | null {
  const left = SLOTS.flatMap((s) => PARTS[s]).filter((p) => !owns(save, p));
  return left.sort((a, b) => a.cost - b.cost)[0] ?? null;
}

/** The part a loadout puts in a slot. */
export const partIn = (loadout: number, slot: SlotId): PartDef => partsOf(loadout)[SLOTS.indexOf(slot)]!;

/** One line on the Garage for Evermore and the end card (R5.7): what there is to spend and what it buys. */
export function budgetLine(save: SaveData): string {
  const { budget } = garageBooks(save);
  const next = nextPart(save);
  if (!next) return `Garage: every part bought. ${budget} ratings left over.`;
  return budget >= next.cost
    ? `Garage: ${budget} ratings to spend, enough for the ${next.name} (${next.cost}).`
    : `Garage: ${budget} ratings to spend. The cheapest part left, the ${next.name}, needs ${next.cost}.`;
}

/**
 * R8.15 (owner, 2 Dec commentary): the Garage is where the crew repairs the
 * Colossus at the end of an episode, not while a grown monster waits. After
 * an episode it opens for the next aired episode's Garage giant, if any.
 */
export function nextGarageGiant(episode: string): GiantDef | null {
  const i = SEASON.findIndex((e) => e.id === episode);
  if (i < 0) return null;
  for (const next of SEASON.slice(i + 1)) {
    const phase = EPISODES[next.id]?.phases.find((p) => p.kind === 'giant' && p.giant.garage === true);
    if (phase && phase.kind === 'giant') return phase.giant;
  }
  return null;
}

