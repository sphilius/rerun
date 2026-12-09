import oswald from '@fontsource-variable/oswald/files/oswald-latin-wght-normal.woff2?url';
import { DEV_TOOLS } from './devtools';
import { ensureMenuStyles } from './menu';

/**
 * R47: the interface palette. The owner ruled out the rainbow title and the
 * rainbow move buttons (they read as preschool TV). Every menu and the battle
 * HUD now take their colours from one set of tokens (`--ui-*` on the page
 * root), so a palette is one record here. The heroes keep their suit colours,
 * but only as identity marks (portrait rings, a thin edge), never as the
 * colour of the interface. One condensed broadcast face (Oswald, OFL, bundled
 * so nothing loads from the network) for titles, labels and buttons.
 */
export type PaletteId = 'primetime' | 'hangar' | 'brass' | 'signal';

export interface Palette {
  id: PaletteId;
  name: string;
  pitch: string;
  tokens: Record<string, string>;
}

const base = (t: Record<string, string>): Record<string, string> => ({
  '--ui-font': "'RR Oswald', 'Arial Narrow', system-ui, sans-serif",
  '--ui-body': "system-ui, 'Segoe UI', sans-serif",
  '--ui-radius': '4px',
  ...t,
  '--ui-line': t['--ui-edge']!,
  '--ui-ink': t['--ui-text']!,
  '--ui-focus': t['--ui-accent']!,
});

export const PALETTES: Record<PaletteId, Palette> = {
  primetime: {
    id: 'primetime',
    name: 'A · Prime Time',
    pitch: 'Prestige-drama black, warm white type, one on-air red and a little gold. Reads like a network drama, not a kids show.',
    tokens: base({
      '--ui-bg': '#0c0c10', '--ui-bg-2': '#14141a', '--ui-panel': '#121217eb', '--ui-panel-hi': '#1e1e26eb', '--ui-edge': '#ffffff24', '--ui-gloss': '#ffffff14',
      '--ui-text': '#f2efe9', '--ui-dim': '#a7a39c', '--ui-accent': '#e4302b', '--ui-accent-ink': '#ffffff', '--ui-accent-2': '#e7b450', '--ui-accent-2-ink': '#1a1206',
      '--ui-danger': '#ff4a3d', '--ui-ok': '#7fd49a', '--ui-warn': '#e7b450', '--ui-shadow': '#000000',
      '--ui-act': '#24242c', '--ui-act-hi': '#34343f', '--ui-act-lo': '#101014', '--ui-act-ink': '#f2efe9',
      '--ui-logo-fill': 'linear-gradient(180deg, #ffffff 0%, #ece6dc 100%)', '--ui-logo-ink': '#f2efe9', '--ui-logo-bar': '#e4302b', '--ui-logo-glow': 'none',
      '--ui-gauge-0': '#e4302b', '--ui-gauge-1': '#6f6b66', '--ui-gauge-2': '#e7b450', '--ui-gauge-3': '#ffffff',
    }),
  },
  hangar: {
    id: 'hangar',
    name: 'B · Hangar Steel',
    pitch: 'Gunmetal and brushed chrome with hazard amber, like the Mecha Garage floor. The most "tokusatsu hardware" of the four.',
    tokens: base({
      '--ui-bg': '#0e1317', '--ui-bg-2': '#151c22', '--ui-panel': '#141b21eb', '--ui-panel-hi': '#212b33eb', '--ui-edge': '#c8d6e033', '--ui-gloss': '#ffffff1f',
      '--ui-text': '#e4ebf0', '--ui-dim': '#93a1ac', '--ui-accent': '#ffb21a', '--ui-accent-ink': '#1a1200', '--ui-accent-2': '#5cc4e0', '--ui-accent-2-ink': '#04161c',
      '--ui-danger': '#ff5a4a', '--ui-ok': '#7fe0a8', '--ui-warn': '#ffb21a', '--ui-shadow': '#000000',
      '--ui-act': '#26313a', '--ui-act-hi': '#3a4955', '--ui-act-lo': '#0d1216', '--ui-act-ink': '#e4ebf0',
      '--ui-logo-fill': 'linear-gradient(180deg, #ffffff 0%, #d5dde3 45%, #8c99a4 55%, #e3e9ee 100%)', '--ui-logo-ink': '#e4ebf0', '--ui-logo-bar': '#ffb21a', '--ui-logo-glow': 'none',
      '--ui-gauge-0': '#ff5a4a', '--ui-gauge-1': '#56636d', '--ui-gauge-2': '#5cc4e0', '--ui-gauge-3': '#ffb21a',
    }),
  },
  brass: {
    id: 'brass',
    name: 'C · Achrom Brass',
    pitch: "Keeps tonight's plum (the villain's colour) but drops the candy: deep aubergine, brass, a cool violet. Closest to what ships now.",
    tokens: base({
      '--ui-bg': '#120b1a', '--ui-bg-2': '#1b1226', '--ui-panel': '#1a1025eb', '--ui-panel-hi': '#2a1b3aeb', '--ui-edge': '#e8d3ff26', '--ui-gloss': '#ffffff17',
      '--ui-text': '#f3ecfb', '--ui-dim': '#ab9fbd', '--ui-accent': '#d8a446', '--ui-accent-ink': '#1c1204', '--ui-accent-2': '#a184ff', '--ui-accent-2-ink': '#120a24',
      '--ui-danger': '#ff5468', '--ui-ok': '#8fe0b0', '--ui-warn': '#d8a446', '--ui-shadow': '#07030c',
      '--ui-act': '#2b1d3b', '--ui-act-hi': '#3e2b54', '--ui-act-lo': '#120b1a', '--ui-act-ink': '#f3ecfb',
      '--ui-logo-fill': 'linear-gradient(180deg, #fff1c9 0%, #e8bf6a 50%, #a8741f 100%)', '--ui-logo-ink': '#f3ecfb', '--ui-logo-bar': '#a184ff', '--ui-logo-glow': 'none',
      '--ui-gauge-0': '#ff5468', '--ui-gauge-1': '#6c5c80', '--ui-gauge-2': '#a184ff', '--ui-gauge-3': '#d8a446',
    }),
  },
  signal: {
    id: 'signal',
    name: 'D · Signal Split',
    pitch: 'Night-blue broadcast with the spectrum as split light: white type with a thin cyan and magenta offset, like a 2006 tape. Keeps the show’s name in the look without the rainbow.',
    tokens: base({
      '--ui-bg': '#08101c', '--ui-bg-2': '#0f1828', '--ui-panel': '#0f1829eb', '--ui-panel-hi': '#18243aeb', '--ui-edge': '#bcd4ff2b', '--ui-gloss': '#ffffff17',
      '--ui-text': '#edf3ff', '--ui-dim': '#93a3bd', '--ui-accent': '#38d1ff', '--ui-accent-ink': '#03131c', '--ui-accent-2': '#ff4d8d', '--ui-accent-2-ink': '#24030f',
      '--ui-danger': '#ff4d6a', '--ui-ok': '#6ee0b0', '--ui-warn': '#ffc861', '--ui-shadow': '#02060c',
      '--ui-act': '#16233a', '--ui-act-hi': '#223453', '--ui-act-lo': '#070d18', '--ui-act-ink': '#edf3ff',
      '--ui-logo-fill': 'linear-gradient(180deg, #ffffff, #e6eeff)', '--ui-logo-ink': '#edf3ff', '--ui-logo-bar': '#38d1ff', '--ui-logo-glow': '-0.028em 0 0 #38d1ffb0, 0.028em 0 0 #ff4d8db0',
      '--ui-gauge-0': '#ff4d6a', '--ui-gauge-1': '#4f5f78', '--ui-gauge-2': '#ff4d8d', '--ui-gauge-3': '#38d1ff',
    }),
  },
};

/** The palette the game ships with until the owner picks one. */
export const DEFAULT_PALETTE: PaletteId = 'primetime';

let applied: PaletteId | null = null;

/** Puts a palette's tokens and the display face on the page root. A dev switch, `?palette=<id>`, overrides the default for comparing them. */
export function applyPalette(id: PaletteId = pickedPalette()): PaletteId {
  if (applied === id || typeof document === 'undefined') return id;
  applied = id;
  let s = document.getElementById('rr-palette') as HTMLStyleElement | null;
  if (!s) {
    s = document.createElement('style');
    s.id = 'rr-palette';
    document.head.appendChild(s);
  }
  const p = PALETTES[id];
  s.textContent = `@font-face { font-family: 'RR Oswald'; src: url(${oswald}) format('woff2'); font-weight: 200 700; font-display: swap; }
:root { ${Object.entries(p.tokens)
    .map(([k, v]) => `${k}: ${v};`)
    .join(' ')} }`;
  document.documentElement.dataset.palette = id;
  ensureMenuStyles();
  return id;
}

function pickedPalette(): PaletteId {
  if (DEV_TOOLS && typeof location !== 'undefined') {
    const q = new URLSearchParams(location.search).get('palette');
    if (q && q in PALETTES) return q as PaletteId;
  }
  return DEFAULT_PALETTE;
}
