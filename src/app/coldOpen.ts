import { episodeRules } from '../sim/episode';
import type { EpisodeScript } from '../story';
import { PhaseScreen } from './phaseScreen';
import { ExitToHome, onAbort, type Session } from './pause';
import { COLD_OPEN, COLD_OPEN_OUT, coachFor, coldOpenOver, coldOpenStart } from './view/coldOpen';

/**
 * R15.2: the Pilot's "Tonight on Spectrum Five!" cold open, before the titles. A
 * banner coaches three turns on the real battle screen (a strike, a pose, a
 * mix), then "Rewind." hands over to the episode. Skip (the button or S) goes
 * straight on. Nothing here is scored or saved.
 */
export async function playColdOpen(root: HTMLElement, script: EpisodeScript, session?: Session): Promise<void> {
  const rules = episodeRules(COLD_OPEN);
  const screen = new PhaseScreen(root, COLD_OPEN, { ...script, title: `${script.title}, tonight` }, session);
  screen.coach = coachFor;
  const skip = document.createElement('button');
  skip.className = 'rr-co-skip';
  skip.textContent = 'Skip (S)';
  skip.style.cssText = 'position:absolute;left:16px;top:88px;z-index:5;padding:6px 12px;border-radius:8px;border:1px solid #ffffff55;background:#00000088;color:#f4f1ea;font:600 14px system-ui,sans-serif;cursor:pointer';
  root.appendChild(skip);
  let over = false;
  let skipped!: () => void;
  const skipping = new Promise<'skip'>((resolve) => (skipped = () => ((over = true), resolve('skip'))));
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 's' || e.key === 'S') skipped();
  };
  skip.onclick = () => skipped();
  window.addEventListener('keydown', onKey);
  const off = onAbort(session?.signal, () => skipped());
  const run = async (): Promise<'done'> => {
    let state = coldOpenStart();
    screen.enter(state);
    for (let turns = 0; !coldOpenOver(state, turns); turns++) {
      const input = await screen.choose(state);
      if (over) return 'done';
      state = rules.step(state, input);
      await screen.play(state);
      if (over) return 'done';
    }
    screen.coach = null;
    await screen.say([{ who: 'caption', text: COLD_OPEN_OUT }]);
    return 'done';
  };
  try {
    await Promise.race([run().catch(() => 'done' as const), skipping]);
  } finally {
    off();
    window.removeEventListener('keydown', onKey);
    skip.remove();
    screen.dispose();
  }
  if (session?.signal.aborted) throw new ExitToHome();
}
