// Headless bot playtests: npm run bots [-- --seeds 500 --fight duo]
// Prints win rate, fight length and score spread per bot per fight.
import { BOTS, SECONDS_PER_INPUT, SECONDS_PER_MONSTER_INPUT, SECONDS_PLAYBACK, playtest, targetMinutes, type Spread } from '../src/bots/bots';
import { FIGHTS, WAVES } from '../src/sim/battle';

const args = process.argv.slice(2);
const flag = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const seeds = Number(flag('seeds') ?? 300);
const only = flag('fight');
const fights = [...Object.values(WAVES), ...Object.values(FIGHTS)].filter((f) => !only || f.id === only);

const fmt = (s: Spread, digits = 0) =>
  `${s.median.toFixed(digits)} (${s.p25.toFixed(digits)} to ${s.p75.toFixed(digits)}, max ${s.max.toFixed(digits)})`;

console.log(`bots: ${seeds} seeds per bot per fight; minutes assume ${SECONDS_PER_INPUT} + ${SECONDS_PLAYBACK} s per hero input and ${SECONDS_PER_MONSTER_INPUT} + ${SECONDS_PLAYBACK} s per monster attack\n`);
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
