/** R21: the danger threshold: a standing hero (or the Colossus) at or under this share of their HP puts a red vignette round the fight. */
export const DANGER_SHARE = 0.3;

/** Whether any of these, still standing, is low enough for the vignette. */
export function dangerOf(bodies: readonly { hp: number; maxHp: number }[]): boolean {
  return bodies.some((b) => b.hp > 0 && b.maxHp > 0 && b.hp / b.maxHp <= DANGER_SHARE);
}
