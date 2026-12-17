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
import { audio, installAudio } from './audio';
import { finishedSoFar } from './view/season';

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
      void audio.playPlace({ kind: 'menu' });
      await openSettings(root);
      continue;
    }
    if (choice.kind === 'room') {
      void audio.playPlace({ kind: 'menu' });
      if (await directorsRoom(root, opened)) queued = { kind: 'room' };
      opened = undefined;
      continue;
    }
    if (choice.kind === 'crew') {
      void audio.playPlace({ kind: 'menu' });
      const { openCrew } = await import('./crewRoom');
      await openCrew(root);
      continue;
    }
    if (choice.kind === 'map') {
      const { showCityMap } = await import('./cityMap');
      const pick = await showCityMap(root);
      queued = pick.kind === 'home' ? null : pick.kind === 'play' ? { kind: 'play', id: pick.id, resume: false } : pick;
      continue;
    }
    if (choice.kind === 'sighting') {
      // R20.2: an investigation comes first; the call decides whether the fight is the ambush.
      let id: string = choice.id;
      const [st, ep] = await Promise.all([import('../story'), import('../sim/episode')]);
      const inv = st.investigationFor(id);
      if (inv) {
        const pick = await (await import('./investigate')).investigate(root, inv);
        if (pick === null) {
          queued = { kind: 'map' };
          continue;
        }
        if (st.callOutcome(inv, pick) === 'ambush') id = ep.ambushId(id);
      }
      const next = await playSighting(root, id);
      queued = next === 'again' ? { kind: 'sighting', id } : next === 'map' ? { kind: 'map' } : null;
      continue;
    }
    const [f, e, s, r, d, rl, cr] = await Promise.all([import('./episodeFlow'), import('../sim/episode'), import('../story'), import('./resume'), import('./view/dial'), import('./view/reel'), import('../save/crew')]);
    const base: EpisodeDef | undefined = e.EPISODES[choice.id];
    const script = s.SCRIPTS[choice.id];
    if (!base || !script) continue;
    const saved = loadSave().inProgress;
    const resumed: EpisodeStart | null = choice.resume && saved ? r.resumeFrom(r.episodeForSaved(base, saved), script, saved) : null;
    // A fresh run is built for the audience last week's ratings drew (the R4.4 dial), and Loopwyrm from your replays (R6).
    // R50: in episodes 7 and 8, Achrom sends back the Greylings you finished, as ash.
    const ep: EpisodeDef = resumed
      ? r.episodeForSaved(base, saved!)
      : e.withFriendlyFire(e.withAsh(e.withCrew(e.withReel(e.withAudience(base, d.dialFor(base, loadSave())?.level ?? 0), rl.reelFor(base, loadSave())?.reel ?? []), cr.crewFor(loadSave())), finishedSoFar(loadSave())), loadSave().settings.friendlyFire);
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
 * R11.3: a Greyling sighting from the City map, a short side fight with no
 * opening titles and no audience dial. Then another go, the map, or Evermore
 * when the pause screen's "Back to Evermore" ended it.
 */
async function playSighting(root: HTMLElement, id: string): Promise<'again' | 'map' | 'home'> {
  const [f, e, s, r, cr] = await Promise.all([import('./episodeFlow'), import('../sim/episode'), import('../story'), import('./resume'), import('../save/crew')]);
  // R42: a sighting is fought with the crew's jobs too.
  const found = e.sightingById(id)?.ep;
  const ep = found && e.withFriendlyFire(e.withCrew(found, cr.crewFor(loadSave())), loadSave().settings.friendlyFire);
  const script = s.playableScript(id);
  if (!ep || !script) return 'map';
  setTimingsEnabled(loadSave().settings.timings && AUTO_BOT === null);
  const session = startSession(root, { show: SHOW.name, settings: () => openSettings(root) });
  try {
    const { after } = await f.playEpisode(root, ep, script, r.freshStart(ep, f.freshSeed()), session);
    return after.kind === 'again' ? 'again' : 'map';
  } catch (err) {
    if (!(err instanceof ExitToHome)) throw err;
    return 'home';
  } finally {
    session.end();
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
  const script = s.playableScript(pick.run.episode.id);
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
