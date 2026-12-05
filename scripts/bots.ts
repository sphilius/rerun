// Headless bot playtests: npm run bots [-- --seeds 500 --fight duo]
// Prints win rate, fight length and score spread per bot per fight.
import { BOTS, SECONDS_PER_INPUT, SECONDS_PLAYBACK, SECONDS_PLAYBACK_MONSTER, playtest, targetMinutes, type Spread } from '../src/bots/bots';
import { BOSSES, FIGHTS, WAVES } from '../src/sim/battle';
import { GIANTS } from '../src/sim/giant';
import { GIANT_BOTS, giantPlaytest } from '../src/bots/giantBots';

const args = process.argv.slice(2);
const flag = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const seeds = Number(flag('seeds') ?? 300);
const only = flag('fight');
const fights = [...Object.values(WAVES), ...Object.values(FIGHTS), ...Object.values(BOSSES)].filter((f) => !only || f.id === only);

const fmt = (s: Spread, digits = 0) =>
  `${s.median.toFixed(digits)} (${s.p25.toFixed(digits)} to ${s.p75.toFixed(digits)}, max ${s.max.toFixed(digits)})`;

console.log(`bots: ${seeds} seeds per bot per fight; minutes on the owner's measured pace (5 Dec): ${SECONDS_PER_INPUT} s to choose an input, ${SECONDS_PLAYBACK} s to play it out, ${SECONDS_PLAYBACK_MONSTER} s when the monster hits back\n`);
for (const fight of fights) {
  const joins = Object.entries(fight.arrivals ?? {}).map(([c, r]) => `${c} from round ${r}`);
  console.log(`${fight.id}: ${fight.heroes.join(', ')}${joins.length ? ` (${joins.join(', ')})` : ''} vs ${fight.monster.name} (${fight.monster.hp} HP, ${fight.maxRounds} rounds), target ${targetMinutes(fight)} min`);
  console.log('  bot     win    rounds              minutes (wins only)     score median (p25 to p75, max)   mean');
  for (const bot of BOTS) {
    const r = playtest(fight, bot, seeds);
    console.log(
      `  ${bot.name.padEnd(7)} ${(r.winRate * 100).toFixed(0).padStart(3)} %  ${fmt(r.rounds).padEnd(18)}  ${fmt(r.winMinutes, 1).padEnd(22)}  ${fmt(r.score).padEnd(31)}  ${r.score.mean.toFixed(0)}`,
    );
  }
  console.log('');
}

for (const giant of Object.values(GIANTS)) {
  if (only && `giant-${giant.id}` !== only) continue;
  console.log(`giant-${giant.id}: ${giant.titan.name} (${giant.titan.hp} HP) vs ${giant.monster.name} (${giant.monster.hp} HP), ${giant.building.name} (${giant.building.hp} HP), ${giant.maxRounds} rounds`);
  console.log('  bot     win    standing  rounds              minutes (wins only)     score median (p25 to p75, max)');
  for (const bot of GIANT_BOTS) {
    const r = giantPlaytest(giant, bot, seeds);
    console.log(
      `  ${bot.name.padEnd(7)} ${(r.winRate * 100).toFixed(0).padStart(3)} %  ${(r.standingRate * 100).toFixed(0).padStart(5)} %   ${fmt(r.rounds).padEnd(18)}  ${fmt(r.winMinutes, 1).padEnd(22)}  ${fmt(r.score)}`,
    );
  }
  console.log('');
}

// R5: the style bot in every loadout of every Garage giant (`--fight garage`).
if (!only || only === 'garage') {
  const { LOADOUTS, partsOf } = await import('../src/sim/garage');
  const { styleGiant } = await import('../src/bots/giantBots');
  for (const giant of Object.values(GIANTS).filter((g) => g.garage)) {
    console.log(`giant-${giant.id} in the Garage: the style bot in each loadout (win, standing, score median)`);
    for (let l = 0; l < LOADOUTS; l++) {
      const r = giantPlaytest(giant, { ...styleGiant, fit: (_d, rng) => [l, rng] }, seeds);
      console.log(`  ${String(l).padStart(2)} ${partsOf(l).map((p) => p.short).join(', ').padEnd(44)} ${(r.winRate * 100).toFixed(0).padStart(3)} %  ${(r.standingRate * 100).toFixed(0).padStart(3)} %  ${r.score.median}`);
    }
    console.log('');
  }
}

if (!only || only.startsWith('ep-')) {
  const { EPISODES } = await import('../src/sim/episode');
  const { EPISODE_BOTS, SECONDS_PER_LINE, episodePlaytest } = await import('../src/bots/episodeBots');
  const { SCRIPTS, storyLines } = await import('../src/story');
  for (const ep of Object.values(EPISODES)) {
    if (only && `ep-${ep.id}` !== only) continue;
    const script = SCRIPTS[ep.id];
    if (!script) continue;
    const lines = storyLines(script);
    const readMin = ((lines.scenes + lines.intros + lines.arrivals) * SECONDS_PER_LINE) / 60;
    console.log(`ep-${ep.id}: ${ep.phases.length} phases, ${ep.retries} retakes per phase; story ${lines.scenes + lines.intros + lines.arrivals} lines at ${SECONDS_PER_LINE} s = ${readMin.toFixed(1)} min`);
    console.log('  bot     win    retakes  score median (p25 to p75, max)   minutes per phase (wins)      play + story');
    for (const bot of EPISODE_BOTS) {
      const r = episodePlaytest(ep, bot, seeds);
      console.log(
        `  ${bot.name.padEnd(7)} ${(r.winRate * 100).toFixed(0).padStart(3)} %  ${r.retries.median.toFixed(0).padStart(3)}      ${fmt(r.score).padEnd(31)}  ${r.phaseMinutes.map((m) => m.toFixed(1)).join(' + ').padEnd(28)}  ${(r.playMinutes + readMin).toFixed(1)} min`,
      );
    }
    console.log('');
  }
}
