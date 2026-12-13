/**
 * Item 8 (owner, 9 Dec): what "Episode info" shows for an aired episode, as
 * three in-world documents instead of the beat list (the beats are the
 * owner's own sheet). Evermore's listing orients the player; the production's
 * call sheet carries real tips, written as staging and safety notes; an archive
 * clipping carries lore. 12 Dec: rewritten for the owner's 8-episode Season 1
 * (Rustquill and Spoolwick are new; Keisha's sister is Lisa Moore). Placeholder
 * text for the owner to rewrite.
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
  "pilot": {
    listing: "Twenty years after the fire that ended it, Spectrum Five! comes back for one night: a reunion special, taped on Stage 4, where the 2006 finale was never finished. Marco Reyes, the original Red, is back as the stunt double for the actor who plays him now. Nobody booked a studio audience. The bleachers are full anyway.",
    callSheet: {
      heading: "Call sheet: Reunion special, Stage 4, crew call 9 PM",
      notes: [
        "Talent: M. Reyes (stunts), D. Albright, I. Lundorf (insurance sign-off), K. Moore. Cast to bring their original 2006 morphers for the promo shoot. L. Thompson is not on the list.",
        "Cameras 1 and 2 roll all night. Lose both and the network cuts the feed. A performer on Guard right next to a camera takes the hit for it.",
        "Every performer gets two actions a turn: a move and an act, or one long dash. Red tape on the floor marks where something is about to land.",
        "Downed is not done. A grey figure at zero stays down; striking it again finishes it for the cameras, and it does not get back up.",
        "Solvent's wax sets wherever it stands and stops anyone who walks in. A dull round lets the wax heal it, so keep the pressure on.",
        "St. Lumen's Hospital is two blocks east of the lot.",
      ],
    },
    archive: { source: "Fan wiki, last edited 2019", text: "\"The Finale\" (season 1, episode 26). Live studio taping, June 2006, 213 seats, sold out. Never aired. The network blamed an electrical fire. The press kit lists five cast members, all of whom got out. It does not list the audience." },
  },
  "previously-on": {
    listing: "The morning after Stage 4. The grey people the crew put down fill a ward at St. Lumen's, breathing, and nobody can wake them. Walt is down the hall with his knee in a frame. Of the five, only Marco and Keisha are still answering their phones, and Royce Myers has an offer: put the fights on Evermore, and Evermore pays for everything.",
    callSheet: {
      heading: "Call sheet: St. Lumen's Hospital, east wing. Evermore crew filming on spec",
      notes: [
        "Two performers, two cameras. Lose both cameras and there is no show to sell.",
        "Gargolem's stare turns every suit to stone every fourth round, and the stone cracks off. Morph after the stare, not before.",
        "The stare remembers what it has seen. Fresh mixes and poses keep the audience; repeats lose it.",
        "Anything solid on the floor is cover and halves a hit. A blaster shot stops at the first thing in its line.",
        "Downing takes longer than finishing. That is the price of the ward upstairs.",
      ],
    },
    archive: { source: "St. Lumen's admissions log, 02:14", text: "\"Unidentified adults, unresponsive, skin grey. All wearing paper wristbands: EVERMORE STUDIO AUDIENCE, 17 JUNE 2006. Bed 3 wears a crew headset. Name tape on the headset: SAL.\"" },
  },
  "cliffhanger": {
    listing: "Dolly Albright played Yellow for one season and has played her at birthday parties every Saturday since. This Saturday, something made of ink comes through the party hall wall and starts painting the kids grey. Marco and Keisha are on their way, live, with a camera crew. Dolly has a mortgage, a business and a bad knee, and her old morpher is in her handbag.",
    callSheet: {
      heading: "Call sheet: Live remote, Funland party hall, Saturday 2 PM",
      notes: [
        "Evermore is live from tonight. Ratings pay for the robot's repairs in the Garage between episodes.",
        "Every third round Inklash's brush swaps the suit of the hero nearest it with whoever stands nearest them. Keep apart any two you do not want swapped, or stand a pair together to swap on purpose.",
        "A performer on Guard next to a camera takes its hit. The crew is standing where the brushes reach.",
        "Downed kids are still kids. Nobody finishes anything at a birthday party.",
        "The kids are still inside Funland when it grows. Watch where Inklash looks before you swing.",
      ],
    },
    archive: { source: "Funland booking form", text: "\"Yellow Ranger (the ORIGINAL!), $180 for two hours. Will not do the splits. Brings own suit.\" A note from the last booking, in a manager's hand: \"A dad asked if she was there the night of the fire. She left early. Still paid in full.\"" },
  },
  "terms-and-conditions": {
    listing: "Filing day. Leon Thompson has been suing Evermore for fifteen years, and this time his case runs on Ingrid Lundorf's numbers. The county courthouse closes its doors at nine. Something covered in rusted quills gets there first, and the two people who swore they would never work for Evermore's cameras are standing on the steps.",
    callSheet: {
      heading: "Call sheet: Live, County Courthouse steps, 9 AM filing deadline",
      notes: [
        "The camera crew is in the contract now. Lose both cameras and the network cuts the feed.",
        "Every other round Rustquill bristles, and every performer standing next to it takes quills. Fight it from range, or Guard that round to halve them.",
        "Anything solid on the steps is cover and halves a hit. A blaster shot stops at the first thing in its line.",
        "Downed is not done. Every one you finish has a seat number, and somebody once put a price on it.",
      ],
    },
    archive: { source: "Thompson v. Evermore Media, complaint, page 1", text: "\"Plaintiff alleges that Defendant settled 213 claims arising from the taping of 17 June 2006 without disclosure to the cast, and that the settlements were priced by a junior assessor working from a seating chart.\"" },
  },
  "finale-part-one": {
    listing: "Every screen in the city is replaying the 2006 finale taping, a little more of it every hour, and the city is going grey to match. For the first time in twenty years, all five are on the same side of the camera. Loopwyrm does not want to fight them. It wants them to watch.",
    callSheet: {
      heading: "Call sheet: Live, all-city simulcast",
      notes: [
        "Loopwyrm has watched every episode. Its reel holds your best mixes from the season so far, and a rerun of one pays half.",
        "Every third round it plays a clip back at the whole team, unless you have shown it a mix it has not seen since its last clip.",
        "Its shots stop at the first body or crate in their path. Stand in front of what you are protecting.",
        "A round gone wrong can be taken again: Retake the round.",
      ],
    },
    archive: { source: "Running order, \"The Finale\", 17 June 2006", text: "\"7:00 Doors. 7:20 Warm-up (Sal). 7:40 Kids' chant, led by D. Albright. 8:00 Tape rolls. Doors stay locked until wrap. No re-entry.\"" },
  },
  "the-notes": {
    listing: "Sunday at the diner on Fifth, all five of them in one booth, and for once nobody is filming. Then the Greylings walk in through the kitchen, too neatly, like extras who were told where to stand. Somebody booked this, and Inklash is back for a second episode. This time it knows the crew's colours by heart.",
    callSheet: {
      heading: "Call sheet: Not on the schedule. The diner on Fifth, Sunday, all five",
      notes: [
        "Every third round Inklash's brush swaps the suit of the hero nearest it with whoever stands nearest them. Keep apart any two you do not want swapped.",
        "A performer on Guard next to a camera takes its hit.",
        "Anything solid on the floor is cover and halves a hit. A blaster shot stops at the first thing in its line.",
        "The cook is still behind the counter. Watch where it looks before you swing.",
      ],
    },
    archive: { source: "A 2006 audience ticket, kept in a wallet", text: "\"ADMIT ONE, CHILD. Spectrum Five! live taping, 17 June 2006. Seat A1.\" On the back, in a big sister's handwriting: \"LISA MOORE. If lost, return to Keisha.\"" },
  },
  "master-tape": {
    listing: "Two in the morning. The 2006 master tape is still running in Evermore's vault, three floors under the tower, and while it plays the audience stays in their seats. Keisha knows where it is. She no longer has a morpher. Something with needle fingers has been mending that tape for twenty years, and the Greylings at the vault door leave ash where they step.",
    callSheet: {
      heading: "Call sheet: Not booked. Evermore archive, sub-level three, 2 AM",
      notes: [
        "Every third round Spoolwick stitches its wounds shut and wins back what it lost since the last stitch, up to a point. Hit it hard between stitches: damage past that point stays.",
        "The grey ones that leave ash are ones already finished, put back together. They are harder to bring down, and nothing you do to them changes who comes home.",
        "Every performer gets two actions a turn: a move and an act, or one long dash.",
        "Anything solid in the vault is cover and halves a hit. A blaster shot stops at the first thing in its line.",
      ],
    },
    archive: { source: "Evermore vault card, shelf 6", text: "\"Tape 2006-06-17-A. 'The Finale', master, one reel. Access: R. Myers only. Do not duplicate. Do not air. Do not destroy.\"" },
  },
  "series-finale": {
    listing: "The mask is on every screen in the city. Lord Achrom has waited twenty years for his ending, and tonight Evermore gives him the whole hour, no breaks. Two hundred and thirteen seats are full on Stage 4. How many of those people go home is up to the crew.",
    callSheet: {
      heading: "Call sheet: Live, Stage 4, no commercial breaks",
      notes: [
        "The audience stands between the crew and Achrom. Down them; do not finish them. Every one you finish does not come home.",
        "Achrom's porcelain mask takes any blow from the front at half damage. Get round him: a hit on the crack from behind is what the cameras want.",
        "Every third round he drains the colour from the suited hero nearest him, and the suit comes off. Brace that round to keep it.",
        "Some of the grey ones are ash, put back together. They are already gone; the count is of everyone else.",
        "There is one switch in the booth. Whatever it does cannot be undone.",
      ],
    },
    archive: { source: "The 2006 finale script, last page, never filmed", text: "\"ACHROM: You cannot cancel me. RED: Watch us. The mask shatters. Lights out. END OF SERIES.\" In the margin, in pencil: \"Ending TBD. R.M.\"" },
  },
};

export const infoFor = (id: string): EpisodeInfo | undefined => EPISODE_INFO[id];
