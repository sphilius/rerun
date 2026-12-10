/** How many lines the battle log shows. */
export const LOG_LINES = 4;

/**
 * R55.1: which log lines stay once a new line is added. The oldest lines go first, but a
 * pinned line (what the player's own click did) outlasts the rest of its batch, so the
 * round's end (monster blows, Greylings, aims) can never push a colour mix out unread.
 */
export function keptLines<T extends { pin: boolean }>(lines: readonly T[], max = LOG_LINES): T[] {
  const out = [...lines];
  while (out.length > max) {
    const i = out.findIndex((l) => !l.pin);
    if (i < 0) break;
    out.splice(i, 1);
  }
  return out;
}
