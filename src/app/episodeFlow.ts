import { episodeCodec } from '../save/episodeCodec';
import { loadSave, noteRatings, recordRun, setInProgress, writeSave, type SaveData } from '../save/save';
import { encodeShareCode } from '../save/shareCode';
import { AUDIENCE_NAMES, EPISODE_VERSION, audienceLevel, episodeRules, isNext, isRetry, phaseOf, type EpisodeDef, type EpisodeInput, type EpisodeState } from '../sim/episode';
import { needsFit, type GiantDef } from '../sim/giant';
import { halcyonSlot, type SlotResult } from '../rank/slot';
import { SEASON, SHOW, speakerName, type EpisodeScript, type Scene } from '../story';
import { PhaseScreen } from './phaseScreen';
import { AUTO_BOT } from './autodrive';
import { stopwatch } from './timings';
import { playOpening } from './opening';
import { onAbort, ExitToHome, type Session } from './pause';
import { progressOf, type EpisodeStart } from './resume';
import { autoplayPlan, type AfterEpisode } from './view/autoplay';
import { reportRows } from './view/model';
import { dialEffect } from './view/dial';
import { isLastAired, seasonSummary } from './view/season';
import { budgetLine } from './view/garage';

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

export async function playEpisode(root: HTMLElement, ep: EpisodeDef, script: EpisodeScript, start: EpisodeStart, session?: Session): Promise<{ state: EpisodeState; after: AfterEpisode }> {
  await playOpening(root, script, start.resumed || AUTO_BOT !== null || loadSave().settings.skipIntro, session);
  const whole = start.resumed ? () => undefined : stopwatch('episode');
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
  // R5: a Garage giant takes its parts before the fight, and again on a retake.
  const fitIfNeeded = async () => {
    const phase = phaseOf(ep, state);
    if (phase.kind !== 'giant' || !state.giant || !needsFit(phase.giant, state.giant)) return;
    apply({ titan: 'fit', loadout: await chooseLoadout(root, phase.giant, session) });
  };

  try {
    for (; at < script.order.length; at++) {
      const step = script.order[at]!;
      keep();
      if ('scene' in step) {
        const scene = script.scenes.find((s) => s.id === step.scene)!;
        await playScene(root, scene, session, script);
        continue;
      }
      await fitIfNeeded();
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
          await fitIfNeeded();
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
    if (state.outcome === 'won') whole();
    const score = rules.score(state);
    const par = SEASON.find((e) => e.id === ep.id)?.par ?? 1;
    const slot = halcyonSlot(state.report, par, state.outcome === 'won');
    saveQuietly((s) => {
      const done = setInProgress(s, null);
      return state.outcome === 'won' ? noteRatings(recordRun(done, ep.id, score, code, slot.slot), ep.id, state.report.ratings) : done;
    });
    return { state, after: await endCard(root, ep, script, state, score, code, slot) };
  } finally {
    screen?.dispose();
  }
}

/** The Garage's parts for a Garage giant (R5.5): the Garage screen, loaded when an episode first needs it. */
async function chooseLoadout(root: HTMLElement, def: GiantDef, session?: Session): Promise<number> {
  const { openGarage } = await import('./garage');
  return openGarage(root, def, session);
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
  party: ['Funland party hall', 'linear-gradient(160deg,#3a2350,#f4c43055)'],
  previously: ['"Previously on..."', 'repeating-linear-gradient(0deg,#ffffff14 0 2px,transparent 2px 4px),linear-gradient(160deg,#3a3f4a,#0b0b12)'],
  recap: ['The Recap', 'repeating-linear-gradient(90deg,#ffffff10 0 3px,transparent 3px 9px),radial-gradient(circle at 50% 45%,#7a8696,#0b0b12 70%)'],
  'titan-fist': ['The car park', 'linear-gradient(160deg,#3a3326,#9aa0b055)'],
  deposition: ['Halcyon tower, the forty-first floor', 'linear-gradient(160deg,#1c2430,#3a4656)'],
  static: ['The Halcyon lobby', 'repeating-linear-gradient(45deg,#ffffff18 0 1px,transparent 1px 3px),repeating-linear-gradient(-45deg,#ffffff10 0 1px,transparent 1px 4px),#20232a'],
  'tower-window': ['The plaza, under Halcyon Tower', 'linear-gradient(0deg,#0b0b12,#2a3a5a 60%,#ffd27a33)'],
  'next-time': ['Next time on Prism Squad!', 'linear-gradient(90deg,#e6394655,#2f6fde55,#f4c43055,#2fa84f55,#ee6fb055)'],
};

/** A scene: a placeholder still with its lines one at a time. Enter moves on; S or the Skip button skips the scene; Esc pauses. */
export function playScene(root: HTMLElement, scene: Scene, session?: Session, script?: EpisodeScript): Promise<void> {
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
      if (line.who !== 'caption') box.appendChild(text('rr-who', speakerName(script, line.who)));
      box.appendChild(text(line.who === 'caption' ? 'rr-cap' : 'rr-said', line.text));
      box.appendChild(text('rr-more', 'Enter'));
    };
    let line = stopwatch('line');
    const next = () => {
      line();
      line = stopwatch('line');
      i += 1;
      show();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 's' || e.key === 'S') finish();
      else if (e.key === 'Escape') session?.pause();
      else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        next();
      }
    };
    skip.onclick = (e) => {
      e.stopPropagation();
      finish();
    };
    box.onclick = next;
    window.addEventListener('keydown', onKey);
    show();
    if (AUTO_BOT) {
      const tick = window.setInterval(() => (card.isConnected ? (i += 1, show()) : clearInterval(tick)), 40);
    }
  });
}

/**
 * The end card: score, report card and share code, then what comes next. With
 * autoplay on, a won episode counts down to the next one (or back to Halcyon
 * with the next episode's teaser until it airs); Esc cancels the countdown.
 */
function endCard(root: HTMLElement, ep: EpisodeDef, script: EpisodeScript, state: EpisodeState, score: number, code: string, slot: SlotResult): Promise<AfterEpisode> {
  const card = panel(root, 'rr-end');
  const won = state.outcome === 'won';
  const plan = autoplayPlan(ep.id, won, loadSave().settings.autoplay);
  card.append(
    text('rr-t-show', won ? `"${script.title}": that's a wrap` : 'The network cut the feed'),
    text('rr-e-score', won ? `Score ${score}` : 'No score this time: the retakes ran out.'),
  );
  const slotBox = document.createElement('div');
  slotBox.className = 'rr-e-slot';
  slotBox.append(
    text('rr-label', `${SHOW.service} gives you`),
    text('rr-e-slotname', slot.slot),
    text('rr-e-grades', `Popularity ${slot.popularity} · Performance ${slot.performance} (${slot.performancePoints}/100)`),
    text('rr-e-note', slot.note),
  );
  card.appendChild(slotBox);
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
  if (won && ep.dial) {
    const next = audienceLevel(state.report.ratings, SEASON.find((e) => e.id === ep.id)?.par ?? 1);
    card.appendChild(text('rr-e-next', `Tonight's ${state.report.ratings} ratings set next week's audience: ${AUDIENCE_NAMES[next]} (${next} of 3). ${dialEffect(next)}`));
  }
  const season = seasonSummary(loadSave());
  if (won && isLastAired(ep.id)) {
    const box = document.createElement('div');
    box.className = 'rr-e-slot';
    box.append(
      text('rr-label', season.complete ? `${SHOW.name}, the season so far: every aired episode watched` : `${SHOW.name}, the season so far: ${season.watched} of ${season.aired} episodes`),
      text('rr-e-slotname', `Season score ${season.score}`),
      ...season.episodes.map((e) => text('rr-e-grades', `${e.number}. ${e.title}: ${e.best !== null ? `${e.best}${e.slot ? `, ${e.slot}` : ''}` : 'not watched yet'}`)),
    );
    card.appendChild(box);
  }
  // R5.7: tonight's ratings may have raised the season's best, and with it the Garage budget.
  if (won) card.appendChild(text('rr-e-next', budgetLine(loadSave())));
  if (plan.upcoming) {
    card.appendChild(text('rr-e-next', `Next on ${SHOW.service}: Episode ${plan.upcoming.number}, "${plan.upcoming.title}". Coming next week. ${plan.upcoming.teaser}`));
  }
  const row = document.createElement('div');
  row.className = 'rr-e-buttons';
  const count = text('rr-e-count', '');
  card.append(row, count);
  return new Promise((resolve) => {
    let left = plan.countdown;
    let timer = 0;
    const finish = (a: AfterEpisode) => {
      clearInterval(timer);
      window.removeEventListener('keydown', onKey);
      card.remove();
      resolve(a);
    };
    const cancel = () => {
      clearInterval(timer);
      left = null;
      count.textContent = 'Autoplay cancelled.';
      cancelBtn.remove();
    };
    const button = (label: string, cls: string, f: () => void) => {
      const b = document.createElement('button');
      b.className = cls;
      b.textContent = label;
      b.onclick = f;
      row.appendChild(b);
      return b;
    };
    const main = button(`${plan.label} (Enter)`, 'rr-e-main', () => finish(plan.primary));
    if (plan.primary.kind !== 'again') button('Play again', 'rr-e-alt', () => finish({ kind: 'again' }));
    if (plan.primary.kind !== 'home') button('Back to Halcyon', 'rr-e-alt', () => finish({ kind: 'home' }));
    const cancelBtn = button('Cancel autoplay (Esc)', 'rr-e-alt', cancel);
    const tick = () => {
      if (left === null) return;
      if (left <= 0) return finish(plan.primary);
      count.textContent = plan.primary.kind === 'play' ? `Next episode in ${left}` : `Back to ${SHOW.service} in ${left}`;
      left -= 1;
    };
    if (left === null) cancelBtn.remove();
    else {
      tick();
      timer = window.setInterval(tick, 1000);
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && document.activeElement?.tagName !== 'BUTTON') {
        e.preventDefault();
        finish(plan.primary);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        if (left !== null) cancel();
        else finish({ kind: 'home' });
      }
    };
    window.addEventListener('keydown', onKey);
    main.focus();
  });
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
.rr-end { background: radial-gradient(circle at 50% 30%, #23233a, #07070c 75%); overflow-y: auto; justify-content: safe center; gap: 10px; }
.rr-e-score { font-size: clamp(22px, 2.6vw, 40px); font-weight: 800; }
.rr-e-table { border-collapse: collapse; font-size: clamp(13px, 1.2vw, 16px); }
.rr-e-table th { text-align: left; font-weight: 500; opacity: 0.75; padding: 3px 18px 3px 0; }
.rr-e-table td { text-align: right; font-weight: 700; }
.rr-e-share { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; justify-content: center; max-width: 90vw; }
.rr-e-code { font-family: ui-monospace, monospace; font-size: 13px; word-break: break-all; max-width: 60vw; background: #ffffff12; padding: 6px 10px; border-radius: 6px; user-select: text; }
.rr-e-slot { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 8px 18px; border: 1px solid #ffd27a66; border-radius: 10px; background: #ffd27a10; }
.rr-e-slotname { font-weight: 900; font-size: clamp(20px, 2.2vw, 32px); color: #ffd27a; }
.rr-e-grades { font-size: 13px; opacity: 0.85; }
.rr-e-note { font-size: 12px; opacity: 0.65; font-style: italic; }
.rr-e-next { max-width: min(640px, 90vw); text-align: center; font-size: 14px; opacity: 0.8; }
.rr-e-buttons { display: flex; gap: 10px; flex-wrap: wrap; justify-content: center; }
.rr-e-buttons button { font: 700 15px system-ui, sans-serif; padding: 9px 18px; border-radius: 8px; cursor: pointer; }
.rr-e-main { background: #f4f1ea; color: #07070c; border: 0; }
.rr-e-alt { background: #ffffff14; color: #f4f1ea; border: 1px solid #ffffff55; }
.rr-e-buttons button:focus { outline: 3px solid #f4f1ea; outline-offset: 2px; }
.rr-e-count { font-size: 13px; opacity: 0.75; min-height: 1em; }
.rr-label { font-size: 12px; text-transform: uppercase; letter-spacing: 0.12em; opacity: 0.75; }
`;
  document.head.appendChild(s);
}
