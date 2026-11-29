import { loadSave } from '../save/save';
import { showHome } from './home';

/**
 * The whole app: Halcyon's home screen, then the chosen episode, then home
 * again. The home screen draws first with no network; episode code loads on demand.
 */
export async function startApp(root: HTMLElement): Promise<never> {
  for (;;) {
    const choice = await showHome(root);
    if (choice.kind !== 'play') continue;
    const [f, e, s, r] = await Promise.all([import('./episodeFlow'), import('../sim/episode'), import('../story'), import('./resume')]);
    const ep = e.EPISODES[choice.id];
    const script = s.SCRIPTS[choice.id];
    if (!ep || !script) continue;
    const saved = loadSave().inProgress;
    const start = (choice.resume && saved ? r.resumeFrom(ep, script, saved) : null) ?? r.freshStart(ep, f.freshSeed());
    await f.playEpisode(root, ep, script, start);
  }
}
