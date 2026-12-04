import { AUTO_BOT } from './autodrive';
import { audio } from './audio';
import { cutsceneStage } from './stage/cutscene';
import { speakerName, type Investigation } from '../story';
import { SIGHTING_SCRIPTS } from '../story';

/**
 * R20.2: an investigation before a sighting's fight. The crew's lead and a
 * witness stand on the district's set; three clues sit over it to look at,
 * the witness can be asked, and then the crew makes a call on where the
 * Greylings are. Resolves with the pick (an index into `options`). Esc picks
 * nothing and resolves null (back to the map). Under `?bot=` it picks the
 * right call at once, so the browser check plays the ambush.
 */
export function investigate(root: HTMLElement, inv: Investigation): Promise<number | null> {
  ensureStyles();
  const script = SIGHTING_SCRIPTS[inv.sighting];
  const art = script?.scenes[0]?.art ?? 'void';
  const el = document.createElement('div');
  el.className = 'rr-panel rr-inv rr-staged';
  root.appendChild(el);
  const stage = cutsceneStage();
  // The lead and the witness on the set: the stage stands whoever has a line.
  const lines = [
    { who: 'caption' as const, text: inv.intro },
    { who: inv.lead, text: '' },
    { who: 'guest' as const, text: '' },
  ];
  stage?.open(el, { art, lines }, inv.sighting, false);
  stage?.line(0);
  const top = div('rr-inv-top');
  top.append(text('rr-inv-title', script?.title.replace('Sighting: ', 'Investigation: ') ?? 'Investigation'), text('rr-inv-hint', 'Look at all three clues, ask the witness, then make the call. Esc: back to the map.'));
  const box = div('rr-s-box');
  const say = (who: string, t: string) => {
    box.replaceChildren(...(who ? [text('rr-who', who)] : []), text(who ? 'rr-said' : 'rr-cap', t));
  };
  say('', inv.intro);
  const seen = new Set<number>();
  let ask: () => void = () => undefined;
  const call = button('rr-inv-call', 'Make the call', () => ask());
  call.disabled = true;
  const progress = () => {
    call.disabled = seen.size < inv.clues.length;
    call.textContent = call.disabled ? `Make the call (${seen.size} of ${inv.clues.length} clues)` : 'Make the call (Enter)';
  };
  const spots = inv.clues.map((c, i) => {
    const b = button('rr-inv-spot', `🔍 ${c.label}`, () => {
      seen.add(i);
      b.classList.add('seen');
      say(speakerName(undefined, inv.lead), c.text);
      stage?.line(1);
      audio.sfx('sfx:pose');
      progress();
    });
    b.style.left = `${c.at[0]}%`;
    b.style.top = `${c.at[1]}%`;
    return b;
  });
  let w = 0;
  const witness = button('rr-inv-witness', `Ask the witness: ${inv.witness.name}`, () => {
    say(inv.witness.name, inv.witness.lines[w % inv.witness.lines.length]!);
    stage?.line(2);
    w += 1;
  });
  const row = div('rr-inv-row');
  row.append(witness, call);
  el.append(top, ...spots, box, row);
  progress();
  return new Promise((resolve) => {
    let asking = false;
    const done = (v: number | null) => {
      window.removeEventListener('keydown', onKey);
      stage?.close();
      el.remove();
      resolve(v);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        done(null);
      } else if (e.key === 'Enter' && !asking && !call.disabled) {
        e.preventDefault();
        ask();
      } else if (asking) {
        const n = Number(e.key);
        if (Number.isInteger(n) && n >= 1 && n <= inv.options.length) pick(n - 1);
      }
    };
    const pick = (i: number) => {
      say('', i === inv.right ? inv.onRight : inv.onWrong);
      row.replaceChildren(button('rr-inv-call', 'To the fight (Enter)', () => done(i)));
      asking = false;
      const go = (e: KeyboardEvent) => {
        if (e.key !== 'Enter') return;
        window.removeEventListener('keydown', go);
        done(i);
      };
      window.setTimeout(() => window.addEventListener('keydown', go), 50);
    };
    ask = () => {
      asking = true;
      spots.forEach((s) => s.remove());
      say(speakerName(undefined, inv.lead), inv.question);
      row.replaceChildren(...inv.options.map((o, i) => button('rr-inv-opt', `${i + 1}  ${o}`, () => pick(i))));
    };
    window.addEventListener('keydown', onKey);
    if (AUTO_BOT !== null) window.setTimeout(() => done(inv.right), 100);
  });
}

function div(cls: string): HTMLElement {
  const d = document.createElement('div');
  d.className = cls;
  return d;
}

function text(cls: string, t: string): HTMLElement {
  const d = div(cls);
  d.textContent = t;
  return d;
}

function button(cls: string, label: string, onClick: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.className = cls;
  b.textContent = label;
  b.onclick = (e) => {
    e.stopPropagation();
    onClick();
  };
  return b;
}

let styled = false;
function ensureStyles(): void {
  if (styled) return;
  styled = true;
  const s = document.createElement('style');
  s.textContent = `
.rr-inv { position: absolute; inset: 0; z-index: 5; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; padding: 24px 24px calc(7vh + 24px); box-sizing: border-box; gap: 12px; background: #000; font-family: system-ui, sans-serif; color: #f4f1ea; }
.rr-inv .rr-cut-canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; z-index: 0; }
.rr-inv::before, .rr-inv::after { content: ''; position: absolute; left: 0; right: 0; height: 7vh; background: #000; z-index: 1; pointer-events: none; }
.rr-inv::before { top: 0; } .rr-inv::after { bottom: 0; }
.rr-inv .rr-s-box { width: min(76vw, 900px); padding: 16px 20px; border-radius: 12px; background: #000000b8; border: 1px solid #ffffff33; display: flex; flex-direction: column; gap: 6px; }
.rr-inv .rr-who { font-weight: 800; color: #f4c430; text-transform: uppercase; font-size: 13px; letter-spacing: 0.08em; }
.rr-inv .rr-said { font-size: clamp(16px, 1.7vw, 22px); }
.rr-inv .rr-cap { font-size: clamp(15px, 1.5vw, 20px); font-style: italic; opacity: 0.9; }
.rr-inv > .rr-s-box, .rr-inv > .rr-inv-row, .rr-inv > .rr-inv-top { position: relative; z-index: 2; }
.rr-inv > .rr-inv-spot { z-index: 3; }
.rr-inv-top { position: absolute !important; top: calc(7vh + 12px); left: 28px; right: 28px; display: flex; flex-direction: column; gap: 4px; }
.rr-inv-title { font-weight: 900; font-size: clamp(18px, 2vw, 28px); color: #ffd27a; }
.rr-inv-hint { font-size: 13px; opacity: 0.75; }
.rr-inv-spot { position: absolute !important; transform: translate(-50%, -50%); padding: 8px 14px; border-radius: 999px; border: 2px solid #ffd27a; background: #000000aa; color: #ffd27a; font: 700 14px system-ui, sans-serif; cursor: pointer; animation: rr-inv-pulse 1.6s ease-in-out infinite; }
.rr-inv-spot.seen { border-color: #ffffff55; color: #f4f1ea; animation: none; opacity: 0.8; }
@keyframes rr-inv-pulse { 50% { box-shadow: 0 0 18px #ffd27aaa; } }
.rr-inv-row { display: flex; gap: 10px; flex-wrap: wrap; justify-content: center; }
.rr-inv-row button { font: 700 15px system-ui, sans-serif; padding: 10px 16px; border-radius: 8px; cursor: pointer; border: 1px solid #ffffff55; background: #000000aa; color: #f4f1ea; }
.rr-inv-row .rr-inv-call:not(:disabled) { background: #f4f1ea; color: #07070c; border: 0; }
.rr-inv-row button:disabled { opacity: 0.55; cursor: default; }
.rr-inv-row button:focus { outline: 3px solid #f4f1ea; outline-offset: 2px; }
`;
  document.head.appendChild(s);
}
