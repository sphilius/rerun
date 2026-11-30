import { normalise } from '../save/shareCode';

/**
 * Share links (R6.7): the game's own address with the share code after a `#`,
 * so a link or a QR code opens the Director's Room on that run with no server
 * and nothing sent anywhere (the part after `#` never leaves the browser).
 */
export const WATCH_KEY = 'watch';

/** The link for a code: the page's address without its query or hash, then `#watch=` and the code without its dashes. */
export function shareLink(base: string, code: string): string {
  const page = base.split('#')[0]!.split('?')[0]!;
  return `${page}#${WATCH_KEY}=${normalise(code)}`;
}

/** The code a link's hash carries (`#watch=...`), grouped in fours as the end card shows codes, or null when it carries none. */
export function codeFromHash(hash: string): string | null {
  const m = new RegExp(`^#?${WATCH_KEY}=([0-9A-Za-z-]+)$`).exec(hash.trim());
  if (!m) return null;
  const code = normalise(m[1]!);
  return code.length ? (code.match(/.{1,4}/g) ?? []).join('-') : null;
}
