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
export type PaletteId = 'primetime' | 'hangar' | 'brass' | 'signal' | 'primehangar' | 'primebrass' | 'primesignal';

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
  primehangar: {
    id: 'primehangar',
    name: 'A×B · Prime Hangar',
    pitch: "Prime Time's ink black and on-air red, with Hangar's brushed-chrome title and hazard amber as the second accent. Drama first, hardware underneath.",
    tokens: base({
      '--ui-bg': '#0c0d10', '--ui-bg-2': '#14161a', '--ui-panel': '#121418eb', '--ui-panel-hi': '#1e2127eb', '--ui-edge': '#d4dde424', '--ui-gloss': '#ffffff17',
      '--ui-text': '#eff0ee', '--ui-dim': '#a2a5a6', '--ui-accent': '#e4302b', '--ui-accent-ink': '#ffffff', '--ui-accent-2': '#ffb21a', '--ui-accent-2-ink': '#1a1200',
      '--ui-danger': '#ff4a3d', '--ui-ok': '#7fd49a', '--ui-warn': '#ffb21a', '--ui-shadow': '#000000',
      '--ui-act': '#23262c', '--ui-act-hi': '#363a42', '--ui-act-lo': '#0f1013', '--ui-act-ink': '#eff0ee',
      '--ui-logo-fill': 'linear-gradient(180deg, #ffffff 0%, #d9dfe3 45%, #8f9aa3 55%, #e6eaed 100%)', '--ui-logo-ink': '#eff0ee', '--ui-logo-bar': '#e4302b', '--ui-logo-glow': 'none',
      '--ui-gauge-0': '#e4302b', '--ui-gauge-1': '#5d6166', '--ui-gauge-2': '#ffb21a', '--ui-gauge-3': '#ffffff',
    }),
  },
  primebrass: {
    id: 'primebrass',
    name: 'A×C · Prime Brass',
    pitch: "Prime Time's black and red with a brass title and brass highlights; Achrom's violet only as a faint warmth in the panels. Prestige drama with a trophy shine.",
    tokens: base({
      '--ui-bg': '#0d0b10', '--ui-bg-2': '#16121a', '--ui-panel': '#141118eb', '--ui-panel-hi': '#211b27eb', '--ui-edge': '#f0dcc226', '--ui-gloss': '#ffffff14',
      '--ui-text': '#f3eee6', '--ui-dim': '#aba29a', '--ui-accent': '#e4302b', '--ui-accent-ink': '#ffffff', '--ui-accent-2': '#d8a446', '--ui-accent-2-ink': '#1c1204',
      '--ui-danger': '#ff4a3d', '--ui-ok': '#8fe0b0', '--ui-warn': '#d8a446', '--ui-shadow': '#050307',
      '--ui-act': '#251f2b', '--ui-act-hi': '#372e40', '--ui-act-lo': '#0f0c12', '--ui-act-ink': '#f3eee6',
      '--ui-logo-fill': 'linear-gradient(180deg, #fff1c9 0%, #e8bf6a 50%, #a8741f 100%)', '--ui-logo-ink': '#f3eee6', '--ui-logo-bar': '#e4302b', '--ui-logo-glow': 'none',
      '--ui-gauge-0': '#e4302b', '--ui-gauge-1': '#66595f', '--ui-gauge-2': '#d8a446', '--ui-gauge-3': '#fff1c9',
    }),
  },
  primesignal: {
    id: 'primesignal',
    name: 'A×D · Prime Signal',
    pitch: "Prime Time's black and on-air red, with Signal's split-light title (a thin cyan and magenta offset) and cyan as the second accent. Network drama shot on 2006 tape.",
    tokens: base({
      '--ui-bg': '#0b0c11', '--ui-bg-2': '#13151c', '--ui-panel': '#111319eb', '--ui-panel-hi': '#1c1f28eb', '--ui-edge': '#cfdcff24', '--ui-gloss': '#ffffff14',
      '--ui-text': '#f1f1f0', '--ui-dim': '#a3a5ab', '--ui-accent': '#e4302b', '--ui-accent-ink': '#ffffff', '--ui-accent-2': '#38d1ff', '--ui-accent-2-ink': '#03131c',
      '--ui-danger': '#ff4a3d', '--ui-ok': '#6ee0b0', '--ui-warn': '#ffc861', '--ui-shadow': '#000000',
      '--ui-act': '#22252e', '--ui-act-hi': '#333744', '--ui-act-lo': '#0e0f14', '--ui-act-ink': '#f1f1f0',
      '--ui-logo-fill': 'linear-gradient(180deg, #ffffff, #ebebea)', '--ui-logo-ink': '#f1f1f0', '--ui-logo-bar': '#e4302b', '--ui-logo-glow': '-0.028em 0 0 #38d1ffb0, 0.028em 0 0 #ff4d8db0',
      '--ui-gauge-0': '#e4302b', '--ui-gauge-1': '#5a5e68', '--ui-gauge-2': '#38d1ff', '--ui-gauge-3': '#ffffff',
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
