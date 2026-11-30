import { loadSave } from '../save/save';
import type { EpisodeDef } from '../sim/episode';
import type { EpisodeStart } from './resume';
import { SHOW } from '../story';
import { showHome, type HomeChoice } from './home';
import { ExitToHome, startSession } from './pause';
import { AUTO_BOT } from './autodrive';
import { applySettings, openSettings } from './settings';
import { setTimingsEnabled } from './timings';

/**
 * The whole app: Halcyon's home screen, then the chosen episode, then home
 * again. The home screen draws first with no network; episode code loads on
 * demand. "Back to Halcyon" on the pause screen ends the episode's session.
 */
export async function startApp(root: HTMLElement): Promise<never> {
  applySettings();
  let queued: HomeChoice | null = null;
  for (;;) {
    const choice: HomeChoice = queued ?? (await showHome(root));
    queued = null;
    if (choice.kind === 'settings') {
      await openSettings(root);
      continue;
    }
    const [f, e, s, r, d, rl] = await Promise.all([import('./episodeFlow'), import('../sim/episode'), import('../story'), import('./resume'), import('./view/dial'), import('./view/reel')]);
    const base: EpisodeDef | undefined = e.EPISODES[choice.id];
    const script = s.SCRIPTS[choice.id];
    if (!base || !script) continue;
    const saved = loadSave().inProgress;
    const resumed: EpisodeStart | null = choice.resume && saved ? r.resumeFrom(r.episodeForSaved(base, saved), script, saved) : null;
    // A fresh run is built for the audience last week's ratings drew (the R4.4 dial), and The Rerun from your replays (R6).
    const ep: EpisodeDef = resumed
      ? r.episodeForSaved(base, saved!)
      : e.withReel(e.withAudience(base, d.dialFor(base, loadSave())?.level ?? 0), rl.reelFor(base, loadSave())?.reel ?? []);
    const start = resumed ?? r.freshStart(ep, f.freshSeed());
    setTimingsEnabled(loadSave().settings.timings && AUTO_BOT === null);
    const session = startSession(root, { show: SHOW.name, settings: () => openSettings(root) });
    try {
      const { after } = await f.playEpisode(root, ep, script, start, session);
      // Autoplay's next episode, or another go, skips the home screen.
      if (after.kind === 'play') queued = { kind: 'play', id: after.id, resume: false };
      else if (after.kind === 'again') queued = { kind: 'play', id: ep.id, resume: false };
    } catch (err) {
      if (!(err instanceof ExitToHome)) throw err;
    } finally {
      session.end();
    }
  }
}
