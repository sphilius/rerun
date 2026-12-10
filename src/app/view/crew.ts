/**
 * R46.1: the people behind Evermore's studio cameras, by camera number. They
 * have names because the owner wants the cameras manned by real people the
 * player can see get hurt. Display only: the sim knows them as camera 0 to 3.
 */
export const CREW_NAMES = ['Bea', 'Gus', 'Nell', 'Rocco'] as const;

/** "Bea on Camera 1", for log lines and labels. */
export const crewLabel = (n: number): string => `${CREW_NAMES[n] ?? 'The operator'} on Camera ${n + 1}`;

/** Just the name, for floating text over their head. */
export const crewName = (n: number): string => CREW_NAMES[n] ?? `Camera ${n + 1}`;
