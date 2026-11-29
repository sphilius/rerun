# RERUN: state

_Updated with every item._

## Batch R0: setup (branch `r0-setup`, started 2026-11-28)

| Item | What | Status |
| --- | --- | --- |
| R0.1 | Vite + Three.js + TypeScript scaffold, placeholder title card, verify (typecheck, tests, build, size budget) | Done |
| R0.2 | Deterministic simulation core: seeded RNG (sfc32), pure `Rules` contract, replay runner that rejects tampered or padded replays, state hash, a guard test banning clocks in src/sim, stub ruleset until R1 | Done |
| R0.3 | Versioned local save (guarded storage, best run per episode) and share codes: a replay packed into Crockford base32 with a CRC-16 typo check, grouped in fours, about 1.6 characters per turn. Foundation for the Director's Room | Done |
| R0.4 | Asset manifest (assets/manifest.json), `check:assets` in verify (every shipped file logged, made after kickoff, sponsor assets on the owner's own account), `npm run models-used` prints the submission's "models used" list | Done |

**R0 result (2026-11-29):** verify green, 28 tests. The built page draws its first frame in about 1.2 s in headless Chromium at 1024x640 and makes no network requests. Build is 0.44 MB. Not pushed.

## Next: batch R1, battle (branch `r1-battle`, cut from `r0-setup`)
Turn system, shared morph meter, colour mixing, ratings scoring, one placeholder monster, bot playtests. Replaces the stub ruleset and its golden test.

## Open with the owner
- Names (show, transformation word, cast, Halcyon, Vance): placeholders until approved.
- Art direction in one line.
- X account for the Meshy post.
