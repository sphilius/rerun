import { loadSave } from '../save/save';
import type { EpisodeDef } from '../sim/episode';
import type { EpisodeStart } from './resume';
import { SHOW } from '../story';
import { showHome, type HomeChoice } from './home';
import { ExitToHome, startSession } from './pause';
import { AUTO_BOT, startWatching, stopWatching } from './autodrive';
import { codeFromHash } from '../director/link';
import { applySettings, openSettings } from './settings';
import { setTimingsEnabled } from './timings';
import { installAudio } from './audio';

/**
 * The whole app: Evermore's home screen, then the chosen episode, then home
 * again. The home screen draws first with no network; episode code loads on
 * demand. "Back to Evermore" on the pause screen ends the episode's session.
 */
export async function startApp(root: HTMLElement): Promise<never> {
  installAudio();
  applySettings();
  // A share link (R6.7) opens straight into the Director's Room with its code.
  let opened: string | undefined = codeFromHash(location.hash) ?? undefined;
  if (opened) history.replaceState(null, '', location.pathname + location.search);
  let queued: HomeChoice | null = opened ? { kind: 'room' } : null;
  for (;;) {
    const choice: HomeChoice = queued ?? (await showHome(root));
    queued = null;
    if (choice.kind === 'settings') {
      await openSettings(root);
      continue;
    }
    if (choice.kind === 'room') {
      if (await directorsRoom(root, opened)) queued = { kind: 'room' };
      opened = undefined;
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

/**
 * The Director's Room (R6.8). Watch replays a checked run from its own seed
 * with its recorded inputs, saves nothing, and comes back to the room; returns
 * true when the room should open again.
 */
async function directorsRoom(root: HTMLElement, opened?: string): Promise<boolean> {
  const { openRoom } = await import('./director');
  const pick = await openRoom(root, opened);
  if (pick.kind !== 'watch') return false;
  const [f, s, r] = await Promise.all([import('./episodeFlow'), import('../story'), import('./resume')]);
  const script = s.SCRIPTS[pick.run.episode.id];
  if (!script) return true;
  setTimingsEnabled(false);
  startWatching(pick.run.inputs);
  const session = startSession(root, { show: SHOW.name, settings: () => openSettings(root) });
  try {
    await f.playEpisode(root, pick.run.episode, script, r.freshStart(pick.run.episode, pick.run.seed), session);
  } catch (err) {
    if (!(err instanceof ExitToHome)) throw err;
  } finally {
    stopWatching();
    session.end();
  }
  return true;
}
