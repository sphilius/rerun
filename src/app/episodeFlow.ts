import { episodeCodec } from '../save/episodeCodec';
import { loadSave, recordRun, setInProgress, writeSave, type SaveData } from '../save/save';
import { encodeShareCode } from '../save/shareCode';
import { EPISODE_VERSION, episodeRules, isNext, isRetry, type EpisodeDef, type EpisodeInput, type EpisodeState } from '../sim/episode';
import { SHOW, SPEAKERS, type EpisodeScript, type Scene } from '../story';
import { PhaseScreen } from './phaseScreen';
import { playOpening } from './opening';
import { onAbort, ExitToHome, type Session } from './pause';
import { progressOf, type EpisodeStart } from './resume';
import { reportRows } from './view/model';

/**
 * One episode from its opening titles to its end card: the opening (R3.3,
 * with Skip intro) leads into the cold open, then the script's running order plays scenes (skippable) and
 * phases on the battle screen. A lost phase gets a retake; when the retakes
 * run out, the network cuts the feed and the episode can start again. The end
 * card shows the score, the report card and the episode's share code.
 */
/** A new seed per play. Randomness lives here, outside the simulation; the seed goes into the share code. */
export function freshSeed(): number {
  return (Date.now() ^ Math.floor(Math.random() * 0x100000000)) >>> 0;
}

export async function playEpisode(root: HTMLElement, ep: EpisodeDef, script: EpisodeScript, start: EpisodeStart, session?: Session): Promise<EpisodeState> {
  await playOpening(root, script, start.resumed || loadSave().settings.skipIntro, session);
  const rules = episodeRules(ep);
  const { seed } = start;
  let state = start.state;
  const inputs: EpisodeInput[] = [...start.inputs];
  let screen: PhaseScreen | null = null;
  let at = start.step;
  const keep = () => saveQuietly((s) => setInProgress(s, progressOf(ep, seed, inputs, at)));
  const apply = (input: EpisodeInput) => {
    inputs.push(input);
    state = rules.step(state, input);
    keep();
  };

  try {
    for (; at < script.order.length; at++) {
      const step = script.order[at]!;
      keep();
      if ('scene' in step) {
        const scene = script.scenes.find((s) => s.id === step.scene)!;
        await playScene(root, scene, session);
        continue;
      }
      screen ??= new PhaseScreen(root, ep, script, session);
      screen.enter(state);
      // A resumed phase picks up where it was, without its intro again.
      if (!(start.resumed && at === start.step)) await screen.say(step.intro);
      for (;;) {
        const input = await screen.choose(state);
        if (isNext(input)) {
          apply(input);
          break;
        }
        if (isRetry(input)) {
          await screen.say(script.retake);
          apply(input);
          screen.enter(state);
          await screen.say(step.intro);
          continue;
        }
        apply(input);
        await screen.play(state);
        if (rules.isOver(state)) break;
      }
      if (state.outcome === 'lost') break;
    }
    screen?.dispose();
    screen = null;
    const code = encodeShareCode({ rules: rules.id, version: EPISODE_VERSION, seed, inputs }, episodeCodec);
    const score = rules.score(state);
    saveQuietly((s) => {
      const done = setInProgress(s, null);
      return state.outcome === 'won' ? recordRun(done, ep.id, score, code) : done;
    });
    await endCard(root, script, state, score, code);
    return state;
  } finally {
    screen?.dispose();
  }
}

/** Saving is a convenience; the game runs without it. */
function saveQuietly(change: (s: SaveData) => SaveData): void {
  try {
    writeSave(change(loadSave()));
  } catch {
    // Storage blocked or full: play on.
  }
}

const ART: Record<string, [string, string]> = {
  studio: ['Stage 4, the Halcyon lot', 'linear-gradient(160deg,#1d2230,#3a2a1e)'],
  'monitor-cracks': ['The monitor', 'radial-gradient(circle at 60% 40%,#3344aa,#0b0b12 70%)'],
  'laugh-track': ['Laugh Track', 'radial-gradient(circle at 50% 45%,#7d3c98,#0b0b12 70%)'],
  grow: ['Through the roof', 'linear-gradient(0deg,#0b0b12,#4a2366)'],
  'titan-prop': ['Storage C', 'linear-gradient(160deg,#3a3326,#f3b3b355)'],
  'craft-table': ['What is left of Stage 4', 'linear-gradient(160deg,#2a2420,#4a3a2a)'],
  'vance-office': ['Halcyon tower, the top floor', 'linear-gradient(160deg,#0e1a2a,#203a5a)'],
  'next-time': ['Next time on Prism Squad!', 'linear-gradient(90deg,#e6394655,#2f6fde55,#f4c43055,#2fa84f55,#ee6fb055)'],
};

/** A scene: a placeholder still with its lines one at a time. Enter moves on; S or the Skip button skips the scene; Esc pauses. */
export function playScene(root: HTMLElement, scene: Scene, session?: Session): Promise<void> {
  const [place, bg] = ART[scene.art] ?? [scene.art, '#0b0b12'];
  const card = panel(root, 'rr-scene');
  card.style.background = bg;
  const where = text('rr-s-where', place);
  const box = document.createElement('div');
  box.className = 'rr-s-box';
  const skip = document.createElement('button');
  skip.className = 'rr-s-skip';
  skip.textContent = 'Skip scene (S)';
  card.append(where, box, skip);
  return new Promise((resolve, reject) => {
    let i = 0;
    const cleanup = () => {
      window.removeEventListener('keydown', onKey);
      card.remove();
    };
    const off = onAbort(session?.signal, () => {
      cleanup();
      reject(new ExitToHome());
    });
    const finish = () => {
      off();
      cleanup();
      resolve();
    };
    const show = () => {
      if (i >= scene.lines.length) return finish();
      const line = scene.lines[i]!;
      box.innerHTML = '';
      if (line.who !== 'caption') box.appendChild(text('rr-who', SPEAKERS[line.who]));
      box.appendChild(text(line.who === 'caption' ? 'rr-cap' : 'rr-said', line.text));
      box.appendChild(text('rr-more', 'Enter'));
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 's' || e.key === 'S') finish();
      else if (e.key === 'Escape') session?.pause();
      else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        i += 1;
        show();
      }
    };
    skip.onclick = (e) => {
      e.stopPropagation();
      finish();
    };
    box.onclick = () => {
      i += 1;
      show();
    };
    window.addEventListener('keydown', onKey);
    show();
  });
}

function endCard(root: HTMLElement, script: EpisodeScript, state: EpisodeState, score: number, code: string): Promise<void> {
  const card = panel(root, 'rr-end');
  const won = state.outcome === 'won';
  card.append(
    text('rr-t-show', won ? `"${script.title}": that's a wrap` : 'The network cut the feed'),
    text('rr-e-score', won ? `Score ${score}` : 'No score this time: the retakes ran out.'),
  );
  const table = document.createElement('table');
  table.className = 'rr-e-table';
  for (const [k, v] of reportRows(state.report)) {
    const tr = document.createElement('tr');
    tr.append(cell('th', k), cell('td', v));
    table.appendChild(tr);
  }
  card.appendChild(table);
  if (won) {
    const share = document.createElement('div');
    share.className = 'rr-e-share';
    share.append(text('rr-label', 'Share code (replays this exact episode)'), text('rr-e-code', code));
    const copy = document.createElement('button');
    copy.className = 'rr-s-skip';
    copy.textContent = 'Copy';
    copy.onclick = () => void navigator.clipboard?.writeText(code).then(() => (copy.textContent = 'Copied'), () => undefined);
    share.appendChild(copy);
    card.appendChild(share);
  }
  card.appendChild(text('rr-t-go', 'Press Enter or click to go back to Halcyon'));
  return waitFor(card, ['Enter', 'Escape']).then(() => card.remove());
}

function panel(root: HTMLElement, cls: string): HTMLElement {
  ensureStyles();
  const d = document.createElement('div');
  d.className = `rr-panel ${cls}`;
  root.appendChild(d);
  return d;
}

function text(cls: string, t: string): HTMLElement {
  const s = document.createElement('div');
  s.className = cls;
  s.textContent = t;
  return s;
}

function cell(tag: 'th' | 'td', t: string): HTMLElement {
  const c = document.createElement(tag);
  c.textContent = t;
  return c;
}

function waitFor(card: HTMLElement, keys: string[]): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      window.removeEventListener('keydown', onKey);
      resolve();
    };
    const onKey = (e: KeyboardEvent) => {
      if (keys.includes(e.key)) {
        e.preventDefault();
        done();
      }
    };
    card.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).tagName !== 'BUTTON') done();
    });
    window.addEventListener('keydown', onKey);
  });
}

let styled = false;
function ensureStyles(): void {
  if (styled) return;
  styled = true;
  const s = document.createElement('style');
  s.textContent = `
.rr-panel { position: absolute; inset: 0; z-index: 5; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; font-family: system-ui, sans-serif; color: #f4f1ea; padding: 24px; box-sizing: border-box; }
.rr-title { background: transparent; justify-content: flex-end; padding-bottom: 12vh; cursor: pointer; }
.rr-t-show { font-weight: 900; font-size: clamp(26px, 4vw, 60px); background: linear-gradient(90deg,#e63946,#2f6fde,#f4c430,#2fa84f,#ee6fb0); -webkit-background-clip: text; background-clip: text; color: transparent; text-align: center; }
.rr-t-ep { font-size: clamp(16px, 1.8vw, 26px); }
.rr-t-go { font-size: 14px; opacity: 0.75; animation: rr-blink 1.6s infinite; }
@keyframes rr-blink { 50% { opacity: 0.3; } }
.rr-scene { justify-content: flex-end; padding-bottom: 10vh; }
.rr-s-where { position: absolute; top: 24px; left: 28px; font-size: 13px; text-transform: uppercase; letter-spacing: 0.14em; opacity: 0.8; }
.rr-s-box { width: min(76vw, 900px); padding: 16px 20px; border-radius: 12px; background: #000000b0; border: 1px solid #ffffff33; display: flex; flex-direction: column; gap: 6px; cursor: pointer; }
.rr-s-box .rr-who { font-weight: 800; color: #f4c430; text-transform: uppercase; font-size: 13px; letter-spacing: 0.08em; }
.rr-s-box .rr-said { font-size: clamp(16px, 1.7vw, 22px); }
.rr-s-box .rr-cap { font-size: clamp(15px, 1.5vw, 20px); font-style: italic; opacity: 0.9; }
.rr-s-box .rr-more { align-self: flex-end; font-size: 11px; opacity: 0.6; }
.rr-s-skip { position: absolute; top: 18px; right: 22px; padding: 6px 12px; border-radius: 8px; border: 1px solid #ffffff55; background: #00000088; color: inherit; font: inherit; cursor: pointer; }
.rr-e-share .rr-s-skip { position: static; }
.rr-end { background: radial-gradient(circle at 50% 30%, #23233a, #07070c 75%); cursor: pointer; }
.rr-e-score { font-size: clamp(22px, 2.6vw, 40px); font-weight: 800; }
.rr-e-table { border-collapse: collapse; font-size: clamp(13px, 1.2vw, 16px); }
.rr-e-table th { text-align: left; font-weight: 500; opacity: 0.75; padding: 3px 18px 3px 0; }
.rr-e-table td { text-align: right; font-weight: 700; }
.rr-e-share { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; justify-content: center; max-width: 90vw; }
.rr-e-code { font-family: ui-monospace, monospace; font-size: 13px; word-break: break-all; max-width: 60vw; background: #ffffff12; padding: 6px 10px; border-radius: 6px; user-select: text; }
.rr-label { font-size: 12px; text-transform: uppercase; letter-spacing: 0.12em; opacity: 0.75; }
`;
  document.head.appendChild(s);
}
