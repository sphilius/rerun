import { ASSET_INDEX } from './index.gen';

/**
 * R7: the generated files the game uses, by use (`voice:dex-1a2b3c4d`,
 * `music:theme`, `model:laugh-track`, `card:pilot`). Everything is optional:
 * a use with no file, or a file that fails to load, leaves the code-drawn
 * fallback in place. Files are fetched from the build's own folder, after the
 * first frame, so the game stays offline and fast to open.
 */
export function assetFile(use: string, index: Record<string, string> = ASSET_INDEX): string | undefined {
  return index[use];
}

export function assetUrl(use: string, index: Record<string, string> = ASSET_INDEX): string | undefined {
  const f = assetFile(use, index);
  return f === undefined ? undefined : `./assets/${f}`;
}

export function hasAsset(use: string): boolean {
  return assetFile(use) !== undefined;
}

const bytes = new Map<string, Promise<ArrayBuffer | null>>();

/** The file's bytes, fetched once; null when the use has no file or the fetch fails. */
export function fetchAsset(use: string): Promise<ArrayBuffer | null> {
  const url = assetUrl(use);
  if (!url || typeof fetch === 'undefined') return Promise.resolve(null);
  let p = bytes.get(url);
  if (!p) {
    p = fetch(url)
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .catch(() => null);
    bytes.set(url, p);
  }
  return p;
}
