import { ownPart, setFitted, setForm, type SaveData } from '../../save/save';
import { FORMS, PARTS, SLOTS, isLoadout, partById, partsOf, type FormDef, type PartDef, type SlotId } from '../../sim/garage';
import { seasonSummary } from './season';
import { EPISODES, SIGHTINGS } from '../../sim/episode';
import { sightingRecord } from './sightingRecord';
import type { FitInput, GiantDef } from '../../sim/giant';
import { SEASON } from '../../story';

/**
 * The Garage's books (R5): Evermore pays for parts out of the season's ratings.
 * The parts budget is the season score (the best ratings of each aired
 * episode) minus what has been spent; bought parts stay bought, with no
 * refunds. Pure, for the Garage screen, Evermore and the end card.
 */
export interface GarageBooks {
  season: number;
  /** R11: the best ratings of each won Greyling sighting, which go to the Garage only. */
  sightings: number;
  spent: number;
  budget: number;
}

/** R10: a form's bay as the save keeps it among the owned parts. */
export const bayId = (form: FormDef): string => `bay:${form.id}`;
const bayCost = (id: string): number => (id.startsWith('bay:') ? (FORMS.find((f) => bayId(f) === id)?.cost ?? 0) : 0);

/** What the owned parts and bays cost. Unknown ids (a part renamed since) cost nothing. */
export const spentOn = (owned: readonly string[]): number => owned.reduce((n, id) => n + (partById(id)?.cost ?? bayCost(id)), 0);

/** R11: what the sightings have earned for the Garage, the sum of each sighting's best. */
export const sightingRatings = (save: SaveData): number => SIGHTINGS.reduce((n, s) => n + (sightingRecord(save, s)?.bestScore ?? 0), 0);

export function garageBooks(save: SaveData): GarageBooks {
  const season = seasonSummary(save).score;
  const sightings = sightingRatings(save);
  const spent = spentOn(save.garage.owned);
  return { season, sightings, spent, budget: Math.max(0, season + sightings - spent) };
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

/** R10: whether a form's bay is open: a default form always is. */
export const ownsForm = (save: SaveData, form: FormDef): boolean => form.cost === 0 || save.garage.owned.includes(bayId(form));

export const canBuyForm = (save: SaveData, form: FormDef): boolean => !ownsForm(save, form) && form.cost <= garageBooks(save).budget;

/** R10: opens a form's bay if the budget covers it, and picks the form; an open bay is just picked. Otherwise the save is unchanged. */
export function pickForm(save: SaveData, form: FormDef): SaveData {
  if (ownsForm(save, form)) return setForm(save, form.id);
  if (!canBuyForm(save, form)) return save;
  return setForm(ownPart(save, bayId(form)), form.id);
}

/** R10: the form a fight launches with: the one picked last if this fight offers it and its bay is open, else the fight's default. Undefined for a fight with no forms. */
export function openingForm(save: SaveData, def: GiantDef): number | undefined {
  if (!def.forms?.length) return undefined;
  const k = FORMS.findIndex((f) => f.id === save.garage.form);
  return k >= 0 && def.forms.includes(k) && ownsForm(save, FORMS[k]!) ? k : def.forms[0]!;
}

/** R10: the fit input a prepared crew launches with: the opening loadout, and the opening form where the fight has forms. */
export function preparedFit(save: SaveData, def: GiantDef): FitInput {
  const form = openingForm(save, def);
  return form === undefined ? { titan: 'fit', loadout: openingLoadout(save) } : { titan: 'fit', loadout: openingLoadout(save), form };
}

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

