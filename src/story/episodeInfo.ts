/**
 * Item 8 (owner, 9 Dec): what "Episode info" shows for an aired episode, as
 * three in-world documents instead of the beat list (the beats are the
 * owner's own sheet). Evermore's listing orients the player; the production's
 * call sheet carries real tips, written as staging and safety notes, and every
 * one of them is a rule the build has; an archive clipping carries lore. The
 * text matches the scripts as built; the Season v2 rewrite changes the Pilot,
 * episode 2 and episode 3 lines marked in the shot-list doc. Placeholder text
 * for the owner to rewrite.
 */
export interface EpisodeInfo {
  /** Evermore's own listing copy: a few sentences of narrative, never the beats. */
  listing: string;
  /** The production's call sheet: a heading, then notes that are real tips for the fights. */
  callSheet: { heading: string; notes: readonly string[] };
  /** One piece of lore from the archive: where it comes from, then what it says. */
  archive: { source: string; text: string };
}

export const EPISODE_INFO: Readonly<Record<string, EpisodeInfo>> = {
  pilot: {
    listing:
      'Twenty years after the fire that ended it, Spectrum Five! comes back for one night: a reunion special, taped on Stage 4, where the 2006 finale was never finished. Marco Reyes, the original Red, is back as the stunt double for the actor who plays him now. Nobody booked a studio audience. The bleachers are full anyway.',
    callSheet: {
      heading: 'Call sheet: Reunion special, Stage 4, crew call 9 PM',
      notes: [
        'Talent: M. Reyes (stunts). I. Lundorf (insurance sign-off on the stunt).',
        'Cameras 1 and 2 roll all night. Lose both and the network cuts the feed. A performer on Guard right next to a camera takes the hit for it.',
        'Every performer gets two actions a turn: a move and an act, or one long dash. Red tape on the floor marks where something is about to land.',
        'Downed is not done. A grey figure at zero stays down; striking it again finishes it for the cameras, and it does not get back up.',
        "Solvent's wax sets wherever it stands and stops anyone who walks in. A dull round lets the wax heal it, so keep the pressure on.",
        "St. Lumen's Hospital is two blocks east of the lot.",
      ],
    },
    archive: {
      source: 'Fan wiki, last edited 2019',
      text: '"The Finale" (season 1, episode 26). Live studio taping, June 2006, 213 seats, sold out. Never aired. The network blamed an electrical fire. The press kit lists five cast members, all of whom got out. It does not list the audience.',
    },
  },
  'previously-on': {
    listing:
      "Dolly Albright played Yellow for one season and has played her at birthday parties every Saturday since. This Saturday, the park across from Funland turns the colour of wet cement, and Evermore's new live crew is already rolling. She has a bad knee, a party hall full of kids, and an old morpher that should not be warm.",
    callSheet: {
      heading: 'Call sheet: Live remote, Funland party hall, Saturday 2 PM. Producer: K. Moore',
      notes: [
        'Two cameras on the remote. From tonight, every fight is live, and the ratings pay for the damage.',
        "Gargolem's stare turns every suit to stone every fourth round, and the stone cracks off. Morph after the stare, not before.",
        'The stare remembers what it has seen. Fresh mixes and poses keep the audience; repeats lose it.',
        'The kids are still inside Funland when it grows. Watch where Gargolem looks before you swing.',
        'Between episodes the Garage repairs the robot and the Crew room trains the team. Ratings pay for both.',
      ],
    },
    archive: {
      source: 'Funland booking form',
      text: '"Yellow Ranger (the ORIGINAL!), $180 for two hours. Will not do the splits. Brings own suit." A note from the last booking, in a manager\'s hand: "A dad asked if she was there the night of the fire. She left early. Still paid in full."',
    },
  },
  cliffhanger: {
    listing:
      'Prime time, live from the lobby of Evermore Tower. Three of the original five, and every screen in the atrium is bleeding ink. Leon Thompson is upstairs for his deposition, and he wants a cut of whatever this pays. Someone at Evermore takes a call they should not.',
    callSheet: {
      heading: 'Call sheet: Live, Evermore Tower atrium, prime-time slot',
      notes: [
        'Anything solid on the floor is cover and halves a hit. A blaster shot stops at the first thing in its line.',
        "Inklash's brush swaps the suit of whoever it touches with the hero standing nearest them. Keep apart any two you do not want swapped, or stand a pair together to swap on purpose.",
        "Evermore moved you to a bigger slot. The better last week's ratings, the tougher the monster, and the more a showy finish pays.",
        'The night shift is still inside the tower when Inklash grows. Watch where it looks before you swing.',
      ],
    },
    archive: {
      source: 'Internal memo, Evermore Legal, August 2006',
      text: '"Re: Stage 4. All 213 matters are closed. Confidentiality terms are standard. Talent is not to be shown the seating chart. R.M."',
    },
  },
  'finale-part-one': {
    listing:
      'The most-watched night in Evermore\'s history. Every monitor on the lot is playing the old show, and something is stitching itself together out of the reruns. Four suits are ready on Stage 4. The fifth hangs on the rail.',
    callSheet: {
      heading: 'Call sheet: Live event, Stage 4',
      notes: [
        'Loopwyrm has watched every episode. Its reel holds your best mixes from episodes 1 to 3, and a rerun of one pays half.',
        'Every third round it plays a clip back at the whole team, unless you have shown it a mix it has not seen since its last clip.',
        'Its shots stop at the first body or crate in their path. Stand in front of what you are protecting.',
        'A performer who holds their fire shoots the first thing that moves into range.',
        'The giant fight is at the broadcast mast. If the mast falls, it falls on the city.',
      ],
    },
    archive: {
      source: 'Claims ledger, 2006, page 12',
      text: '"Seat F12, settled. Seat G3, settled. Seat A1, Moore, age 7, settled. Assessor: I. Lundorf (trainee)."',
    },
  },
  'series-finale': {
    listing:
      'The mask is on every screen in the city. Lord Achrom has waited twenty years for his ending, and tonight Evermore gives him the whole hour, no breaks. Two hundred and thirteen people are in the bleachers. How many of them go home is up to the crew.',
    callSheet: {
      heading: 'Call sheet: Live, Stage 4, no commercial breaks',
      notes: [
        'The audience stands between the crew and Achrom. Down them; do not finish them. Every one you finish does not come home.',
        "Achrom's porcelain mask takes any blow from the front at half damage. Get round him: a hit on the crack from behind is what the cameras want.",
        'Every third round he drains the colour from the suited hero nearest him, and the suit comes off. Brace that round to keep it.',
        'There is one switch in the booth. Whatever it does cannot be undone.',
      ],
    },
    archive: {
      source: 'The 2006 finale script, last page, never filmed',
      text: '"ACHROM: You cannot cancel me. RED: Watch us. The mask shatters. Lights out. END OF SERIES." In the margin, in pencil: "Ending TBD. R.M."',
    },
  },
};

export const infoFor = (id: string): EpisodeInfo | undefined => EPISODE_INFO[id];
