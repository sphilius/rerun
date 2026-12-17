import { loadSave, resetProgress, setSetting, writeSave, type SaveData, type Settings } from '../save/save';
import { SHOW } from '../story';
import { audio } from './audio';
import { DEV_TOOLS } from './devtools';
import { clearTimings, loadTimings, summarise, timingsText } from './timings';

/**
 * Settings, from Evermore's top bar or the pause screen. Each change saves at
 * once. Text size applies to the whole page through a data attribute;
 * animation speed is read by the battle screen when a fight starts.
 */
export function applySettings(s: Settings = loadSave().settings): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.text = s.textSize;
  audio.apply(s);
  ensureStyles();
}

export function openSettings(root: HTMLElement): Promise<void> {
  ensureStyles();
  let save = loadSave();
  const shade = document.createElement('div');
  shade.className = 'st-shade';
  const card = document.createElement('div');
  card.className = 'st-card';
  shade.appendChild(card);
  root.appendChild(shade);
  const commit = (next: SaveData) => {
    save = next;
    writeSave(save);
    applySettings(save.settings);
  };
  return new Promise((resolve) => {
    const close = () => {
      window.removeEventListener('keydown', onKey, true);
      shade.remove();
      resolve();
    };
    const draw = () => {
      card.innerHTML = '';
      card.append(h('st-title', 'Settings'));
      const s = save.settings;
      card.append(
        toggle('Autoplay next episode', 'A 10 second countdown on the end card.', s.autoplay, (v) => commit(setSetting(save, 'autoplay', v))),
        toggle('Always skip intro', 'Go straight from Evermore to the cold open.', s.skipIntro, (v) => commit(setSetting(save, 'skipIntro', v))),
        choice('Animation speed', 'Hold Space in a fight to go faster still.', [['1', 'Normal'], ['2', 'Fast']], String(s.speed), (v) => commit(setSetting(save, 'speed', v === '2' ? 2 : 1))),
        toggle('Rehearsal tips', "Royce's tips the first time each move shows up in the Pilot. Off hides them; on again shows them all once more.", s.tips, (v) => {
          commit(setSetting(save, 'tips', v));
          if (v) commit(setSetting(save, 'tipsSeen', []));
        }),
        toggle('Reduce motion', 'No camera kicks, flashes or slow-motion finishers in fights, and fewer sparks.', s.reducedMotion, (v) => commit(setSetting(save, 'reducedMotion', v))),
        toggle('Stop-motion look', 'Fights drawn on held frames, like puppets set by hand. Off is smooth.', s.stopMotion, (v) => commit(setSetting(save, 'stopMotion', v))),
        toggle('Friendly fire', 'Difficulty. Shots that pass or land near your crew hurt them too: the Lens and the Mortar over allies, the Torch burn and the Sparkler arcs beside. Applies from the next fight you start.', s.friendlyFire, (v) => commit(setSetting(save, 'friendlyFire', v))),
        choice('Text size', '', [['normal', 'Normal'], ['large', 'Large']], s.textSize, (v) => commit(setSetting(save, 'textSize', v === 'large' ? 'large' : 'normal'))),
      );
      // R34: a mixer. Master and mute-all over everything, then each sound on its own, with its own mute.
      card.append(
        h('st-sub', 'Sound'),
        level('Master', 'Mute all: M outside a fight, or the sound button at the top.', 'Mute all', s.volume, s.muted, (v) => commit(setSetting(save, 'volume', v)), (m) => {
          commit(setSetting(save, 'muted', m));
          draw();
        }),
        level('Music', 'Sits under the voices and effects.', 'Mute', s.music, s.musicMuted, (v) => commit(setSetting(save, 'music', v)), (m) => commit(setSetting(save, 'musicMuted', m)), s.muted),
        level('Voices', '', 'Mute', s.voice, s.voiceMuted, (v) => commit(setSetting(save, 'voice', v)), (m) => commit(setSetting(save, 'voiceMuted', m)), s.muted),
        level('Sound effects', 'Plays a sample as you let go.', 'Mute', s.sfx, s.sfxMuted, (v) => {
          commit(setSetting(save, 'sfx', v));
          audio.sfx('sfx:strike');
        }, (m) => commit(setSetting(save, 'sfxMuted', m)), s.muted),
      );
      // R32: the playtest timings are a dev tool; the release build shows neither the switch nor the table.
      if (DEV_TOOLS) {
        card.append(toggle('Record playtest timings', 'How long each move and line takes you. Kept in this browser only.', s.timings, (v) => commit(setSetting(save, 'timings', v))));
        card.appendChild(timingsPanel(draw));
      }
      const reset = button('Erase saved progress', 'st-danger', () => {
        if (reset.dataset.armed) {
          commit(resetProgress(save));
          draw();
        } else {
          reset.dataset.armed = '1';
          reset.textContent = 'Press again to erase best scores and progress';
        }
      });
      card.append(reset, button('Done (Esc)', 'st-done', close));
      card.appendChild(h('st-foot', `${SHOW.name} keeps its save in this browser only. Nothing is sent anywhere.`));
      (card.querySelector('input, button') as HTMLElement | null)?.focus();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
      }
      // Keys stay with the settings screen while it is open.
      e.stopImmediatePropagation();
    };
    window.addEventListener('keydown', onKey, true);
    shade.onclick = (e) => {
      if (e.target === shade) close();
    };
    draw();
  });
}

/** The playtest timings so far: a median per kind of moment, with Copy for the thread and Clear. */
function timingsPanel(redraw: () => void): HTMLElement {
  const t = loadTimings();
  const box = document.createElement('div');
  box.className = 'st-timings';
  box.append(h('st-sub', 'Playtest timings'));
  const table = document.createElement('table');
  for (const r of summarise(t)) {
    const tr = document.createElement('tr');
    const a = document.createElement('td');
    a.textContent = r.label;
    const b = document.createElement('td');
    b.textContent = r.median === null ? '-' : `${r.median.toFixed(1)} ${r.kind === 'episode' ? 'min' : 's'}`;
    const c = document.createElement('td');
    c.textContent = String(r.count);
    tr.append(a, b, c);
    table.appendChild(tr);
  }
  const buttons = document.createElement('div');
  buttons.className = 'st-tbuttons';
  const copy = button('Copy timings', 'st-alt', () => {
    void navigator.clipboard?.writeText(timingsText(t)).then(
      () => (copy.textContent = 'Copied: paste it in the thread'),
      () => (copy.textContent = 'Copy failed: select the table instead'),
    );
  });
  buttons.append(copy, button('Clear', 'st-alt', () => {
    clearTimings();
    redraw();
  }));
  box.append(h('st-hint', 'Medians, with the number of samples. A sample over two minutes counts as away from the keyboard and is dropped.'), table, buttons);
  return box;
}

function h(cls: string, t: string): HTMLElement {
  const d = document.createElement('div');
  d.className = cls;
  d.textContent = t;
  return d;
}

function row(label: string, hint: string, control: HTMLElement): HTMLElement {
  const r = document.createElement('label');
  r.className = 'st-row';
  const text = document.createElement('div');
  text.append(h('st-label', label));
  if (hint) text.append(h('st-hint', hint));
  r.append(text, control);
  return r;
}

function toggle(label: string, hint: string, on: boolean, set: (v: boolean) => void): HTMLElement {
  const i = document.createElement('input');
  i.type = 'checkbox';
  i.checked = on;
  i.onchange = () => set(i.checked);
  return row(label, hint, i);
}

function choice(label: string, hint: string, options: [string, string][], value: string, set: (v: string) => void): HTMLElement {
  const sel = document.createElement('select');
  for (const [v, t] of options) {
    const o = document.createElement('option');
    o.value = v;
    o.textContent = t;
    o.selected = v === value;
    sel.appendChild(o);
  }
  sel.onchange = () => set(sel.value);
  return row(label, hint, sel);
}

/** A level slider that applies as it moves and saves when let go, with its mute beside it; greyed while everything is muted. */
function level(label: string, hint: string, muteLabel: string, value: number, muted: boolean, set: (v: number) => void, mute: (m: boolean) => void, allMuted = false): HTMLElement {
  const r = document.createElement('div');
  r.className = 'st-row st-level';
  r.classList.toggle('st-quiet', allMuted || (muted && muteLabel === 'Mute'));
  const text = document.createElement('div');
  text.append(h('st-label', label));
  if (hint) text.append(h('st-hint', hint));
  const controls = document.createElement('div');
  controls.className = 'st-mix';
  const i = document.createElement('input');
  i.type = 'range';
  i.min = '0';
  i.max = '1';
  i.step = '0.05';
  i.value = String(value);
  i.setAttribute('aria-label', `${label} volume`);
  const pct = document.createElement('span');
  pct.className = 'st-pct';
  const show = () => (pct.textContent = `${Math.round(Number(i.value) * 100)}%`);
  show();
  i.oninput = () => {
    show();
    audio.apply({ ...loadSave().settings, [KEYS[label]!]: Number(i.value) });
  };
  i.onchange = () => set(Number(i.value));
  const box = document.createElement('label');
  box.className = 'st-mute';
  const c = document.createElement('input');
  c.type = 'checkbox';
  c.checked = muted;
  c.onchange = () => {
    mute(c.checked);
    r.classList.toggle('st-quiet', allMuted || c.checked);
  };
  box.append(c, document.createTextNode(muteLabel));
  controls.append(i, pct, box);
  r.append(text, controls);
  return r;
}

const KEYS: Record<string, keyof Settings> = { Master: 'volume', Music: 'music', Voices: 'voice', 'Sound effects': 'sfx' };

function button(label: string, cls: string, f: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.className = cls;
  b.textContent = label;
  b.onclick = f;
  return b;
}

let styled = false;
function ensureStyles(): void {
  if (styled) return;
  styled = true;
  const s = document.createElement('style');
  s.textContent = `
html[data-text="large"] .rr-s-box, html[data-text="large"] .rr-speech, html[data-text="large"] .rr-bottom, html[data-text="large"] .rr-top, html[data-text="large"] .rr-foe, html[data-text="large"] .rr-side, html[data-text="large"] .hc-home, html[data-text="large"] .rr-end > * { zoom: 1.2; }
.st-shade { position: absolute; inset: 0; z-index: 60; background: #05050add; display: flex; align-items: center; justify-content: center; font-family: system-ui, sans-serif; color: #f1ede6; padding: 16px; }
.st-card { width: min(560px, 94vw); max-height: 92vh; overflow-y: auto; background: #16141d; border-radius: 14px; padding: 20px 22px; display: flex; flex-direction: column; gap: 10px; box-shadow: 0 20px 60px #000; }
.st-title { font-weight: 900; font-size: 26px; margin-bottom: 4px; }
.st-row { display: flex; justify-content: space-between; align-items: center; gap: 16px; padding: 8px 0; border-bottom: 1px solid #ffffff14; cursor: pointer; }
.st-label { font-weight: 700; font-size: 15px; }
.st-hint { font-size: 12px; opacity: 0.6; margin-top: 2px; }
.st-row input[type=checkbox] { width: 20px; height: 20px; accent-color: #ffd27a; }
.st-row select, .st-row input[type=range] { font: inherit; accent-color: #ffd27a; }
.st-card button { font: 700 14px system-ui, sans-serif; color: #f1ede6; padding: 9px 14px; border-radius: 8px; cursor: pointer; }
.st-danger { background: transparent; border: 1px solid #ff7b7b88; color: #ff9b9b !important; align-self: flex-start; margin-top: 6px; }
.st-done { background: #f1ede6; color: #0b0a10 !important; border: 0; align-self: flex-end; }
.st-card :focus-visible { outline: 3px solid #ffd27a; outline-offset: 2px; }
.st-foot { font-size: 11px; opacity: 0.45; }
.st-timings table { width: 100%; border-collapse: collapse; font-size: 13px; margin: 6px 0; user-select: text; }
.st-timings td { padding: 3px 0; border-bottom: 1px solid #ffffff10; }
.st-timings td:nth-child(2), .st-timings td:nth-child(3) { text-align: right; padding-left: 12px; }
.st-tbuttons { display: flex; gap: 8px; }
.st-alt { background: #ffffff14; border: 1px solid #ffffff44; }
.st-sub { font-weight: 800; font-size: 15px; margin-top: 8px; }
.st-level { cursor: default; }
.st-mix { display: flex; align-items: center; gap: 10px; }
.st-mix input[type=range] { width: 150px; }
.st-pct { width: 38px; text-align: right; font-size: 12px; opacity: 0.75; font-variant-numeric: tabular-nums; }
.st-mute { display: flex; align-items: center; gap: 5px; width: 76px; font-size: 12px; cursor: pointer; white-space: nowrap; }
.st-mute input { width: 16px; height: 16px; accent-color: #ffd27a; }
.st-quiet .st-label, .st-quiet input[type=range], .st-quiet .st-pct { opacity: 0.4; }
`;
  document.head.appendChild(s);
}
