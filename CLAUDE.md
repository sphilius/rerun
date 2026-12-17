# RERUN: working rules

RERUN is a turn-based sentai RPG mini-season (4 episodes, 4 to 5 minutes each) for OpenGame Jam #1, RPG track. Entries close Fri 18 Dec 2026, 11:59 pm PT. Story spine and build plan: docs/SPINE_AND_PLAN.md. Current state: docs/STATE.md.

## The owner's rules
- Every batch ends with `npm run verify` green. Never loosen a budget or delete an assertion to get a green run.
- One commit per item.
- Update docs/STATE.md with every item.
- Never merge or push without the owner's typed go-ahead.
- Every batch starts on a new branch cut from the previous batch's tip (`r0-setup`, `r1-battle`, ...). Never build on main.
- Every approved change that is published to GitHub Pages also goes to itch.io, as the release build with the dev tools left out (`npm run build:release`; `.github/workflows/itch.yml` does it after each Pages publish). Only OpenGame has an upload allowance.

## Jam constraints the code must respect
- Desktop browser, mouse and keyboard; static files only.
- The first frame must draw with no network (OpenGame reviews offline) and within 30 s.
- No login, account, email or key before play. Sharing (Director's Room) is optional and only after play.
- Budgets checked in verify: build at most 50 MB and shipped assets at most 48.5 MB (decimal MB; owner, 17 Dec, raised from 48/46 the same day for the new props), 25,000 files. The episode films stream from the Pages site, outside the build (owner, 17 Dec; R61).
- Performance lines (owner, 17 Dec): GPU textures at most 700 MB at their peak over the season run (`npm run check:browser`); median 50 fps or better at 1080p on the Intel laptop (measured on the PC, not in verify).
- Original IP only: no Power Rangers names, suits, "Morphin" or "Zords"; no Netflix branding.

## Determinism
The simulation in src/sim is pure and deterministic: the same seed and input list always produce the same state and score. No Math.random, Date, or floating-point timing inside src/sim. Replays, share codes and server-side score checks depend on this.

## Assets
Every generated asset is logged in assets/manifest.json (file, provider, model, prompt, date). Sponsor tracks open only for models listed under "models used" at submission, made on the owner's own account.

## Usage log
Before a cloud thread ends (and after any turn that resumes it), record its Claude usage in the shared ledger's `usage` collection: one `get_session` call, one `db_write`, numbers only. Steps and fields: docs/USAGE_LOG.md. It is not a spend: never write it to the `log` collection.
