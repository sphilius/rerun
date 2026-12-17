import { COLOURS, MIXES, mixOf, type BattleEvent, type BattleInput, type BattleState } from '../sim/battle';
import { TUNING, MIX, WEAPONS, WEAPON_OF } from '../sim/battle';

/** R62: the name of hero `k`'s own weapon. */
export const weaponName = (k: number): string => WEAPONS[WEAPON_OF[k] ?? 'torch'].name;
import { SHOW } from '../story';
import { crewLabel, crewName } from './view/crew';

/** Words for the debug screen. Every name is a placeholder until the owner approves the cast and the mixes. */
export const HERO_NAMES = ['Red', 'Blue', 'Yellow', 'Green', 'Pink'] as const;
export const HERO_HEX = ['#e63946', '#2f6fde', '#f4c430', '#2fa84f', '#ee6fb0'] as const;

let NAMES: readonly string[] = HERO_NAMES;
let FOE = 'The monster';
const name = (c: number) => NAMES[c] ?? `hero ${c}`;
const mixName = (id: string) => MIXES.find((m) => m.id === id)?.name ?? id;

/** Describes a battle event. The debug screen names heroes by colour; the battle screen passes the cast's names. */
export function describeEvent(e: BattleEvent, names: readonly string[] = HERO_NAMES, foe = 'The monster'): string {
  NAMES = names;
  FOE = foe;
  try {
    return describe(e);
  } finally {
    NAMES = HERO_NAMES;
    FOE = 'The monster';
  }
}

function describe(e: BattleEvent): string {
  switch (e.e) {
    case 'strike':
      return `${name(e.hero)} strikes for ${e.dmg}.`;
    case 'morph':
      return `${name(e.hero)}: "${SHOW.word}" Suit on.`;
    case 'play':
      return e.pose ? `${name(e.hero)} strikes a pose (+${e.meter} meter).` : `${name(e.hero)} plays to the cameras (+${e.meter} meter).`;
    case 'distract':
      return `${name(e.hero)} draws the monster's eye.`;
    case 'heal':
      return `${name(e.hero)} patches up ${name(e.target)} (+${e.amount} HP).`;
    case 'monster-hit':
      return `${FOE} hits ${name(e.target)} for ${e.dmg}.`;
    case 'suit-break':
      return `${name(e.hero)}'s suit breaks! Back to street clothes.`;
    case 'down':
      return `${name(e.hero)} is down.`;
    case 'round':
      return `Round ${e.round}. Meter ${e.meter}.`;
    case 'ratings':
      return `+${e.points} ratings (${e.why}).`;
    case 'laugh':
      return `The fight goes slack, and Solvent's wax knits it back together: +${e.heal} HP.`;
    case 'retune':
      return `Inklash retunes the suits: ${e.heroes.map((h, i) => `${name(h)} in ${HERO_NAMES[e.suits[i]!]}`).join(', ')}. New colours, new mixes.`;
    case 'wax':
      return `Solvent's wax sets on ${e.tiles.length} tile${e.tiles.length === 1 ? '' : 's'} around it. Step onto wax and you stop there.`;
    case 'melt':
      return 'Sunburst melts the wax off the floor.';
    case 'drain':
      return e.held ? `Lord Achrom reaches for ${name(e.hero)}'s colour, but ${name(e.hero)} braced and keeps the suit.` : `Lord Achrom drains ${name(e.hero)}'s colour. The suit comes off.`;
    case 'quills':
      return e.heroes.length ? `Rustquill bristles. Quills hit ${e.heroes.map(name).join(' and ')}.` : 'Rustquill bristles, but nobody is close enough.';
    case 'rewind':
      return e.hp > 0 ? `Spoolwick stitches its wounds shut: +${e.hp} HP.` : 'Spoolwick reaches for its needles, but there is nothing to stitch.';
    case 'recap':
      return `Gargolem stares. ${e.unsuited ? `${e.unsuited} suit${e.unsuited === 1 ? '' : 's'} turn to stone and crack off.` : 'Nobody was suited.'}${e.mixes ? ` It has seen ${e.mixes} different mix${e.mixes === 1 ? '' : 'es'}, and the cameras love it.` : ''}`;
    case 'clip':
      return e.booed
        ? `${FOE} tries to replay ${mixName(e.mix)}, and the tape jams! It learned ${e.learned.map(mixName).join(' and ')}.`
        : `${FOE} replays ${mixName(e.mix)} at the whole team!`;
    case 'mix':
      return `${name(e.hero)} + ${name(e.partner)}: ${mixName(e.mix)}!${e.dmg ? ` ${e.dmg} damage.` : ''}`;
    case 'finale':
      return `SPECTRUM FINALE! ${e.dmg} damage.`;
    case 'burn':
      return `Sunburst burns for ${e.dmg}.`;
    case 'stunned':
      return `${FOE} is stunned and loses its turn.`;
    case 'shielded':
      return `Seafoam Shield softens the blow to ${e.dmg}.`;
    case 'meter':
      return `Lime Spark: +${e.amount} meter.`;
    case 'revive':
      return `${name(e.hero)} is back up with ${e.hp} HP.`;
    case 'riposte':
      return `${name(e.hero)} ripostes for ${e.dmg}!`;
    case 'second-wind':
      return `${name(e.hero)} gets a second wind and stays up on 1 HP!`;
    case 'lift':
      return `${name(e.hero)} gets ${name(e.target)} back on their feet with ${e.amount} HP.`;
    case 'pinned':
      return `${name(e.hero)} pins ${FOE === 'The monster' ? 'the monster' : FOE} down: it can't walk next round.`;
    case 'arrive':
      return `${name(e.hero)} runs in to join the fight!`;
    case 'won':
      return `${FOE} falls. Cut to credits!`;
    case 'lost':
      return e.why === 'wiped' ? 'The whole team is down.' : 'The network cuts the feed.';
    case 'move':
      return e.dash ? `${name(e.hero)} dashes.` : `${name(e.hero)} moves.`;
    case 'miss':
      return `${name(e.hero)} misses!`;
    case 'flank':
      return e.angle === 'back' ? `${name(e.hero)} hits it from behind!` : `${name(e.hero)} hits it from the side.`;
    case 'guard':
      return `${name(e.hero)} braces.`;
    case 'squad-hit':
      return e.fate === 'destroyed'
        ? `${name(e.hero)} finishes a downed Greyling for the cameras. That one is not coming home.`
        : `${name(e.hero)} hits a Greyling for ${e.dmg}${e.fate === 'downed' ? '. It goes down.' : '.'}`;
    case 'squad-attack':
      // R64: each mask acts out its frozen feeling.
      if (e.held) return `The crying Greyling clings to ${name(e.target)}. They cannot move next round.`;
      if (e.shove !== undefined) return `The disgusted Greyling shoves ${name(e.target)} back a tile.`;
      if (e.mood === 'disgusted') return `The disgusted Greyling backhands ${name(e.target)} for ${e.dmg}${e.boo ? ` and boos: -${e.boo} ratings` : ''}.`;
      if (e.mood === 'angry') return `The angry Greyling goes for ${name(e.target)} first: ${e.dmg}.`;
      if (e.mood === 'scared') return `Cornered, the scared Greyling flails at ${name(e.target)} for ${e.dmg}.`;
      if (e.mood === 'smiling') return `The smiling Greyling lunges at ${name(e.target)} for ${e.dmg}.`;
      return `A Greyling hits ${name(e.target)} for ${e.dmg}.`;
    case 'squad-move':
      if (e.mood === 'scared') return 'The scared Greyling scurries away to hide.';
      if (e.mood === 'smiling') return 'The smiling Greyling skips toward a camera. It wants to be on TV.';
      if (e.mood === 'crying') return 'The crying Greyling shuffles toward a fallen one.';
      if (e.mood === 'angry') return 'The angry Greyling stomps after whoever hit it.';
      if (e.mood === 'disgusted') return 'The disgusted Greyling strolls toward the show-off.';
      return 'A Greyling shuffles closer, draining the floor to grey.';
    case 'team':
      return `${name(e.hero)} jumps in for ${e.dmg}!`;
    case 'stalk':
      return `${FOE} takes aim.`;
    case 'throw':
      return e.who < 5 ? `${name(e.hero)} throws ${name(e.who)} across the set!` : `${name(e.hero)} hurls a Greyling across the set! It takes ${e.dmg}.`;
    case 'shard-hit':
      return e.left > 0 ? `${name(e.hero)} cracks a violet shard (${e.left} left).` : `${name(e.hero)} breaks the violet shard!`;
    case 'rescue':
      return `${name(e.hero)} gets to a trapped bystander and brings them out!`;
    case 'greyed':
      return 'The Greylings reach a trapped bystander first. The grey takes them.';
    case 'camera-hit':
      return e.squad !== undefined
        ? `The Greylings pile onto ${crewLabel(e.camera)}: -${e.dmg} HP${e.left > 0 ? ` (${e.left} left)` : ''}.`
        : `${FOE} smashes into ${crewLabel(e.camera)}: -${e.dmg} HP${e.left > 0 ? ` (${e.left} left)` : ''}. The feed shakes: -${e.meter} meter${e.ratings ? `, -${e.ratings} ratings` : ''}.`;
    case 'camera-lost':
      return e.last ? `${crewName(e.camera)} is down and the last camera goes dark. The network cuts the feed.` : `${crewName(e.camera)} is down and Camera ${e.camera + 1} goes dark: -${e.ratings} ratings. Royce is on the intercom.`;
    case 'shield-crew':
      return `${name(e.hero)} plants themselves in front of ${crewLabel(e.camera)}. Anything aimed at them hits ${name(e.hero)} instead, full force.`;
    case 'crew-heal':
      return `${name(e.hero)} patches up ${crewLabel(e.camera)} (+${e.amount} HP).`;
    case 'cover':
      return `${name(e.hero)} takes the hit for ${crewName(e.camera)}: -${e.dmg} HP, full force.`;
    case 'caught':
      return e.destroyed.length
        ? `${FOE} tramples its own Greylings. ${e.destroyed.length} of them ${e.destroyed.length === 1 ? 'is' : 'are'} not coming home.`
        : `${FOE} tramples its own Greylings for ${e.dmg}.`;
    case 'push':
      return e.to === e.from ? `${name(e.hero)} drives it into the scenery! It takes ${e.slam}.` : `${name(e.hero)} shoves ${FOE.toLowerCase().startsWith('the ') ? FOE.toLowerCase() : FOE} back a step, and its aim goes with it.`;
    case 'shoot':
      return e.dmg === 0 ? `${name(e.hero)} fires the ${weaponName(e.hero)} and misses.` : e.what === 'monster' ? `${name(e.hero)} blasts ${FOE.toLowerCase().startsWith('the ') ? FOE.toLowerCase() : FOE} for ${e.dmg}.` : e.what === 'squad' ? `${name(e.hero)} blasts a Greyling for ${e.dmg}.` : `${name(e.hero)} blasts the crystal for ${e.dmg}.`;
    case 'splash':
      return e.what === 'hero' ? `${name(e.hero)}'s arc catches an ally: -${e.dmg} HP.` : e.what === 'camera' ? `The arc jumps to a camera operator: -${e.dmg}.` : e.what === 'monster' ? `The ${weaponName(e.hero)} catches ${FOE.toLowerCase().startsWith('the ') ? FOE.toLowerCase() : FOE} for ${e.dmg}.` : e.what === 'squad' ? `The ${weaponName(e.hero)} catches a Greyling for ${e.dmg}.` : `The ${weaponName(e.hero)} catches the crystal for ${e.dmg}.`;
    case 'pull':
      return `${name(e.hero)} reels ${FOE.toLowerCase().startsWith('the ') ? FOE.toLowerCase() : FOE} in a step, and its aim comes with it.`;
    case 'glow':
      return `The Afterglow Lens lights ${name(e.target)} up: braced for the next blow.`;
    case 'watch':
      return `${name(e.hero)} holds on overwatch.`;
    case 'overwatch':
      return e.dmg === 0 ? `${name(e.hero)} fires on overwatch and misses.` : `Overwatch! ${name(e.hero)} hits it on the move for ${e.dmg}.`;
    case 'in-cover':
      return `${name(e.hero)} ducks behind cover and takes half.`;
    case 'bolt':
      return `${FOE} fires a bolt down the line.`;
    case 'squad-throw':
      return `The Greylings throw debris at ${name(e.target)} for ${e.dmg}.`;
    case 'shatter':
      return `${HERO_NAMES[e.colour]} floods back across the floor!${e.bodies.length ? ` ${e.bodies.length} Greyling${e.bodies.length === 1 ? '' : 's'} caught in it.` : ''}${e.monster ? ` ${FOE} takes ${e.monster}.` : ''}`;
  }
}

/** A button label for an input, from the point of view of the hero who acts. */
export function describeInput(state: BattleState, input: BattleInput): string {
  const morphed = state.heroes.find((h) => h.colour === COLOURS[input.hero])?.morphed ?? false;
  switch (input.act) {
    case 'strike':
      return morphed ? 'Strike' : 'Strike (weak)';
    case 'morph':
      return `Morph (${TUNING.morphCost} meter)`;
    case 'play':
      return morphed ? 'Pose' : 'Play to the cameras';
    case 'distract':
      return 'Distract';
    case 'cover':
      return 'Cover the crew';
    case 'heal':
      return input.target === 5 ? 'Patch up the camera operator' : `Heal ${name(input.target)}`;
    case 'mix': {
      const mix = mixOf(state, input)!;
      return `Mix with ${name(input.partner)}: ${mix.name} (${mix.does})`;
    }
    case 'finale':
      return `Spectrum Finale (${MIX.finaleCost} meter, all five, ends the fight)`;
    case 'move':
      return 'Move';
    case 'guard':
      return 'Guard (halves its hits this round)';
    case 'watch':
      return 'Overwatch (ends the turn: shoot it when it steps into reach)';
    case 'shoot':
      return `${weaponName(input.hero)} ${['north', 'east', 'south', 'west'][input.dir]}`;
    case 'throw':
      return input.who < 5 ? `Throw ${name(input.who)}` : `Throw Greyling ${input.who - 4}`;
  }
}

export const colourName = (c: (typeof COLOURS)[number]) => name(COLOURS.indexOf(c));
