
/**
 * R26: the battle HUD's look, built to the owner's signed-off concept (A2,
 * "broadcast, tray"): Evermore's live-episode overlay in glossy vinyl-toy
 * plastic. Everything hugs the edges so the board stays clear: the show's bug
 * top left, the monster's nameplate top centre with short chips under it, the
 * ratings card top right, the cast as portrait badges bottom left and the moves
 * in one tray bottom right. One rounded display face (Fredoka, OFL, bundled so
 * nothing loads from the network).
 */
export const HUD_CSS = `
.rr-screen {
  --edge: var(--ui-edge, #ffffff2e); --gloss: var(--ui-gloss, #ffffff59);
  --panel: linear-gradient(180deg, var(--ui-panel-hi, #3d2558f0) 0%, var(--ui-panel, #1a0e2bf2) 100%);
  --panel-shadow: inset 0 1px 0 var(--gloss), 0 6px 18px #0000008c;
  position: absolute; inset: 0; overflow: hidden; font-family: var(--ui-body, system-ui, sans-serif); color: var(--ui-text, #f6f1ff); user-select: none;
}
.rr-canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.rr-overlay { position: absolute; inset: 0; pointer-events: none; }
.rr-float { position: absolute; transform: translate(-50%, -50%); font-weight: 700; font-size: clamp(18px, 2.4vw, 34px); text-shadow: 0 2px 0 var(--ui-shadow), 0 3px 8px #000; animation: rr-up linear forwards; }
@keyframes rr-up { from { opacity: 1; margin-top: 0; } to { opacity: 0; margin-top: -60px; } }
.rr-flash { position: absolute; inset: 0; animation: rr-fade ease-out forwards; }
@keyframes rr-fade { from { opacity: 1; } to { opacity: 0; } }

/* The broadcast bug, top left. */
.rr-top { position: absolute; top: clamp(8px, 1.6vh, 16px); left: clamp(10px, 1.4vw, 20px); pointer-events: none; }
.rr-show { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; width: max-content; }
.rr-logo { position: relative; display: block; white-space: pre-line; text-align: left; font-family: var(--ui-font); font-weight: 700; font-size: clamp(17px, 1.9vw, 28px); line-height: 1.08; letter-spacing: 0.04em; text-transform: uppercase; color: var(--ui-logo-ink); text-shadow: var(--ui-logo-glow), 0 2px 8px #000a; padding-bottom: 9px; }
.rr-logo::after { content: ''; position: absolute; left: 0; bottom: 0; width: 2.2em; height: 3px; background: var(--ui-logo-bar); }
.rr-ep, .rr-dial { font-size: clamp(9px, 0.78vw, 12px); font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; padding: 2px 8px; border-radius: var(--ui-radius); white-space: nowrap; max-width: 24vw; overflow: hidden; text-overflow: ellipsis; font-family: var(--ui-font);
  background: var(--ui-panel); color: var(--ui-dim); border: 1px solid var(--edge); }
.rr-dial { color: var(--ui-accent-2); pointer-events: auto; cursor: help; }

/* The monster's nameplate, top centre, and its chips. */
.rr-foe { pointer-events: none; position: absolute; top: clamp(8px, 1.6vh, 16px); left: 50%; transform: translateX(-50%); width: min(38vw, 470px); display: flex; flex-direction: column; align-items: center; gap: 5px; }
.rr-chyron { width: 100%; display: flex; align-items: center; gap: 8px; padding: 6px 7px 7px 18px; border-radius: var(--ui-radius); background: var(--panel); border: 1.5px solid var(--edge); box-shadow: var(--panel-shadow); }
.rr-chy-body { flex: 1; display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.rr-chy-name { font-family: var(--ui-font); font-weight: 700; font-size: clamp(13px, 1.35vw, 20px); letter-spacing: 0.08em; text-transform: uppercase; text-align: center; line-height: 1; text-shadow: 0 2px 0 var(--ui-shadow); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.rr-track { position: relative; height: 9px; border-radius: var(--ui-radius); background: var(--ui-bg); box-shadow: inset 0 1px 2px #000c, 0 1px 0 #ffffff1f; overflow: hidden; }
.rr-fill { height: 100%; border-radius: var(--ui-radius); transition: width 0.35s ease-out; background: var(--ui-accent); box-shadow: inset 0 1px 0 #ffffff60; }
.rr-chyron .rr-track { height: 11px; }
.rr-chy-hp { position: absolute; right: 8px; top: 50%; transform: translateY(-50%); font-size: 9px; font-weight: 700; color: #fff; text-shadow: 0 1px 2px #000; opacity: 0.9; line-height: 1; }
.rr-round { position: relative; flex: none; width: clamp(38px, 3.6vw, 50px); height: clamp(38px, 3.6vw, 50px); border-radius: 50%; display: flex; flex-direction: column; align-items: center; justify-content: center; line-height: 1; pointer-events: auto;
  background: var(--ui-bg-2); box-shadow: 0 0 0 3px var(--ui-bg), inset 0 1px 0 var(--gloss); }
.rr-round::before { content: ''; position: absolute; inset: -3px; border-radius: 50%; z-index: -1; background: conic-gradient(var(--ui-accent-2) calc(var(--left) * 360deg), #ffffff1a 0); }
.rr-round-label { font-size: 7px; letter-spacing: 0.12em; text-transform: uppercase; opacity: 0.75; }
.rr-round-n { font-family: var(--ui-font); font-size: clamp(11px, 1.05vw, 15px); font-weight: 700; }
.rr-chip { max-width: 100%; font-size: clamp(10px, 0.85vw, 13px); font-weight: 500; padding: 3px 12px; border-radius: var(--ui-radius); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; pointer-events: auto; cursor: help;
  background: var(--ui-panel); border: 1px solid #ffd98a55; color: #ffe2a3; box-shadow: 0 2px 8px #0007; }
.rr-chip.ok { border-color: #8dffb055; color: #a9ffc4; }
.rr-chip.warn { border-color: #ff6b7a88; color: #ffb3bb; }
.rr-chip.dim { border-color: var(--edge); color: #e7dcf6; }

/* The ratings card, top right. */
.rr-side { pointer-events: none; position: absolute; top: clamp(8px, 1.6vh, 16px); right: clamp(10px, 1.4vw, 20px); width: clamp(118px, 11.5vw, 170px); }
.rr-ratings { position: relative; display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 7px 12px 9px; border-radius: var(--ui-radius); background: var(--panel); border: 1.5px solid var(--edge); box-shadow: var(--panel-shadow); }
.rr-label { font-family: var(--ui-font); font-size: clamp(9px, 0.8vw, 12px); font-weight: 600; text-transform: uppercase; letter-spacing: 0.14em; opacity: 0.85; }
.rr-gauge { width: 100%; display: flex; flex-direction: column; align-items: center; gap: 0; pointer-events: auto; cursor: help; }
.rr-dialface { width: 100%; max-width: 132px; display: block; overflow: visible; }
.rr-arc { fill: none; stroke-width: 9; opacity: 0.35; }
.rr-arc-0 { stroke: var(--ui-gauge-0); } .rr-arc-1 { stroke: var(--ui-gauge-1); } .rr-arc-2 { stroke: var(--ui-gauge-2); } .rr-arc-3 { stroke: var(--ui-gauge-3); }
.rr-gauge.band-0 .rr-arc-0, .rr-gauge.band-1 .rr-arc-1, .rr-gauge.band-2 .rr-arc-2, .rr-gauge.band-3 .rr-arc-3 { opacity: 1; filter: drop-shadow(0 0 4px currentColor); }
.rr-needle { transform-origin: 50px 52px; transform-box: view-box; transition: transform 0.7s cubic-bezier(0.3, 1.5, 0.5, 1); fill: var(--ui-text); filter: drop-shadow(0 1px 2px #000); }
.rr-hub { fill: var(--ui-text); stroke: var(--ui-bg); stroke-width: 1.5; }
.rr-band { font-family: var(--ui-font); font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; font-size: clamp(12px, 1.15vw, 17px); line-height: 1.1; margin-top: 1px; }
.rr-gauge.band-0 .rr-band { color: var(--ui-gauge-0); } .rr-gauge.band-2 .rr-band { color: var(--ui-gauge-2); } .rr-gauge.band-3 .rr-band { color: var(--ui-gauge-3); }
.rr-gauge .rr-label { order: -1; }
.rr-meter { width: 100%; display: flex; flex-direction: column; align-items: center; gap: 2px; margin-top: 4px; }
.rr-meter .rr-track { width: 100%; height: 8px; }
.rr-meter-label { font-family: var(--ui-font); font-size: clamp(8px, 0.7vw, 10px); font-weight: 600; letter-spacing: 0.1em; text-transform: uppercase; opacity: 0.8; }
.rr-m-morph .rr-fill { background: var(--ui-text); box-shadow: 0 0 6px #ffffff55; }
.rr-m-titan .rr-fill { background: var(--ui-accent-2); }
.rr-m-building .rr-fill { background: linear-gradient(180deg, #f3f0e8, #c9c3b4 55%, #8f8878); }

/* Bottom: the log and the badges on the left, the move tray on the right. */
.rr-bottom { pointer-events: none; position: absolute; left: clamp(10px, 1.4vw, 20px); right: clamp(10px, 1.4vw, 20px); bottom: clamp(8px, 1.6vh, 16px); display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; }
.rr-bottom > .rr-log { position: absolute; left: 0; bottom: calc(100% + 28px); width: min(40vw, 520px); }
.rr-log { display: flex; flex-direction: column; gap: 1px; font-size: clamp(11px, 0.95vw, 14px); text-shadow: 0 1px 0 var(--ui-shadow), 0 1px 4px #000; }
.rr-line { opacity: 0.7; }
.rr-line:last-child { opacity: 1; font-weight: 600; }
.rr-cards { pointer-events: auto; padding-bottom: 12px; display: flex; align-items: flex-end; gap: clamp(6px, 0.7vw, 10px); }
.rr-card { --size: clamp(46px, 4.6vw, 64px); position: relative; width: var(--size); height: var(--size); flex: none; border-radius: 50%; cursor: pointer; transition: width 0.18s, height 0.18s, filter 0.18s, opacity 0.18s;
  padding: 4px; background: conic-gradient(var(--hero) calc(var(--hp) * 360deg), #ffffff24 0); box-shadow: 0 0 0 2px var(--ui-shadow), 0 4px 10px #000a; }
.rr-card.sel { --size: clamp(60px, 6vw, 84px); box-shadow: 0 0 0 2px var(--ui-shadow), 0 0 0 4px var(--hero), 0 0 22px var(--hero), 0 4px 10px #000a; }
.rr-card.target { box-shadow: 0 0 0 2px var(--ui-shadow), 0 0 0 4px #fff, 0 0 18px #fff; }
.rr-card.acted:not(.sel) { filter: saturate(0.35) brightness(0.75); }
.rr-card.away, .rr-card.down { opacity: 0.4; filter: grayscale(1); }
.rr-card:hover:not(.sel) { transform: translateY(-2px); }
.rr-face { width: 100%; height: 100%; border-radius: 50%; background-color: var(--ui-bg-2); background-size: 122%; background-position: 50% 30%; background-repeat: no-repeat;
  background-image: radial-gradient(circle at 50% 35%, color-mix(in srgb, var(--hero) 55%, #fff) 0%, var(--hero) 45%, var(--ui-shadow) 100%); box-shadow: inset 0 2px 0 #ffffff55, inset 0 -6px 12px #0008; }
.rr-face:not(.none) { background-color: color-mix(in srgb, var(--hero) 30%, var(--ui-bg-2)); }
.rr-key { position: absolute; right: -3px; bottom: -3px; width: 20px; height: 20px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 700;
  background: var(--ui-bg); border: 1.5px solid var(--ui-dim); box-shadow: 0 2px 4px #000a; }
.rr-name, .rr-status { font-family: var(--ui-font); position: absolute; left: 50%; transform: translateX(-50%); white-space: nowrap; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; text-shadow: 0 1px 0 var(--ui-shadow), 0 1px 4px #000; display: none; }
.rr-name { top: -18px; font-size: 12px; }
.rr-status { bottom: -15px; font-size: 9px; font-weight: 600; opacity: 0.85; }
.rr-card.sel .rr-name, .rr-card:hover .rr-name { display: block; }
.rr-card.sel .rr-status { display: block; }
.rr-pips { position: absolute; left: -4px; bottom: -3px; display: flex; gap: 2px; padding: 2px 3px; border-radius: 8px; background: var(--ui-bg); border: 1px solid #ffffff60; }
.rr-pip { width: 7px; height: 7px; border-radius: 50%; background: #ffffff2a; }
.rr-pip.on { background: var(--ui-accent-2); box-shadow: 0 0 5px var(--ui-accent-2); }

.rr-tray { pointer-events: auto; position: relative; width: max-content; display: flex; flex-direction: column; gap: 5px; padding: 24px 9px 9px; border-radius: var(--ui-radius); background: var(--panel); border: 1.5px solid var(--edge); box-shadow: var(--panel-shadow); max-width: min(52vw, 640px); }
.rr-hint { font-size: clamp(10px, 0.85vw, 12px); font-weight: 500; color: var(--ui-accent-2); padding: 0 30px 0 4px; }
.rr-hint:empty { display: none; }
.rr-tray:has(.rr-menu:empty) { display: none; }
.rr-help { position: absolute; top: -9px; right: -7px; width: 20px; height: 20px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 700; cursor: help;
  background: var(--ui-text); color: var(--ui-bg); box-shadow: 0 2px 6px #0008; }
.rr-menu { display: grid; grid-auto-flow: column; grid-template-rows: auto auto; align-items: stretch; gap: 6px; padding: 2px; }
.rr-menu > .rr-act:not(.rr-act-small) { grid-row: span 2; }
.rr-menu-title { font-family: var(--ui-font); position: absolute; top: 7px; left: 12px; right: 12px; font-size: clamp(9px, 0.75vw, 11px); font-weight: 600; text-transform: uppercase; letter-spacing: 0.14em; opacity: 0.8; padding: 0 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.rr-act { --c: var(--ui-act); --c-hi: var(--ui-act-hi); --c-lo: var(--ui-act-lo);
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; min-width: clamp(58px, 5.4vw, 78px); max-width: 112px; min-height: clamp(50px, 5vw, 66px); padding: 5px 8px 8px; border: 1px solid var(--edge); border-radius: var(--ui-radius); cursor: pointer; font: inherit; color: var(--ui-act-ink); text-align: center;
  background: linear-gradient(180deg, var(--c-hi) 0%, var(--c) 45%, var(--c-lo) 100%);
  box-shadow: inset 0 1px 0 var(--gloss), 0 3px 0 var(--c-lo), 0 5px 10px #000a; transition: transform 0.08s, filter 0.12s, border-color 0.12s; }
.rr-act[data-key="1"], .rr-act[data-key="enter"] { border-color: var(--ui-accent); box-shadow: inset 0 -3px 0 var(--ui-accent), inset 0 1px 0 var(--gloss), 0 3px 0 var(--c-lo), 0 5px 10px #000a; }
.rr-act[data-key="f"] { --c: var(--ui-accent-2); --c-hi: var(--ui-accent-2); --c-lo: var(--ui-act-lo); color: var(--ui-accent-2-ink); }
.rr-act:hover { border-color: var(--ui-accent); }
.rr-act:hover { filter: brightness(1.15); transform: translateY(-1px); }
.rr-act:active { transform: translateY(2px); box-shadow: inset 0 2px 0 #ffffffa6, inset 0 -2px 0 #0000004d, 0 1px 0 var(--c-lo), 0 2px 6px #000a; }
.rr-act-key { font-family: var(--ui-font); font-size: clamp(18px, 1.9vw, 26px); font-weight: 700; line-height: 1; }
.rr-act-key.wide { font-size: 13px; letter-spacing: 0.04em; text-transform: uppercase; }
.rr-act-label { font-family: var(--ui-font); font-size: clamp(9px, 0.78vw, 11px); font-weight: 600; text-transform: uppercase; letter-spacing: 0.03em; line-height: 1.05; }
.rr-act-detail { display: none; }
.rr-act-small { order: 99; flex-direction: row; justify-content: flex-start; gap: 6px; min-width: 0; min-height: 0; align-self: stretch; padding: 4px 11px 5px 5px; border-radius: var(--ui-radius); }
.rr-act-small .rr-act-key { flex: none; font-size: 11px; width: 20px; height: 20px; border-radius: 50%; display: flex; align-items: center; justify-content: center; background: var(--ui-text); color: var(--ui-bg); text-shadow: none; }
.rr-act-small .rr-act-label { font-size: clamp(9px, 0.78vw, 11px); white-space: nowrap; }
.rr-say { font-size: clamp(10px, 0.85vw, 12px); color: var(--ui-dim); padding: 0 30px 0 4px; min-height: 1.2em; }
.rr-say:empty { display: none; }

/* The view turn buttons (R25), left edge. */
.rr-turn { position: absolute; left: clamp(10px, 1.4vw, 20px); top: 46%; display: none; flex-direction: column; gap: 6px; pointer-events: auto; }
.rr-turn.on { display: flex; }
.rr-turn .rr-act-label { font-size: 15px; }

/* Story lines, the coach, Royce's rehearsal tips. */
.rr-speech { position: absolute; left: 50%; bottom: 30%; transform: translateX(-50%); width: min(70vw, 820px); padding: 14px 20px; border-radius: var(--ui-radius); background: var(--panel); border: 1.5px solid var(--edge); box-shadow: var(--panel-shadow); display: none; flex-direction: column; gap: 4px; cursor: pointer; }
.rr-speech.on { display: flex; }
.rr-coach { position: absolute; left: 50%; bottom: clamp(120px, 22vh, 210px); transform: translateX(-50%); max-width: min(70vw, 700px); padding: 9px 20px; border-radius: var(--ui-radius); background: var(--ui-panel); border: 2px solid var(--ui-accent-2); color: var(--ui-text); font-weight: 600; font-size: clamp(14px, 1.3vw, 19px); text-align: center; display: none; pointer-events: none; box-shadow: 0 6px 18px #0009; }
.rr-coach.on { display: block; }
.rr-screen::after { content: ''; position: absolute; inset: 0; pointer-events: none; z-index: 3; opacity: 0; transition: opacity 0.4s; background: radial-gradient(ellipse at center, transparent 68%, #c0101a2e 86%, #8a00108c 100%); }
.rr-screen.rr-danger::after { opacity: 1; animation: rr-throb 1.1s ease-in-out infinite; }
.rr-screen.rr-still.rr-danger::after { animation: none; opacity: 0.8; }
@keyframes rr-throb { 0%, 100% { opacity: 0.55; } 50% { opacity: 1; } }
.rr-tip { position: absolute; left: clamp(10px, 1.4vw, 20px); top: clamp(96px, 16vh, 140px); width: min(320px, 28vw); padding: 11px 14px; border-radius: var(--ui-radius); background: var(--panel); border: 1.5px solid var(--edge); border-left: 3px solid var(--ui-accent-2); box-shadow: var(--panel-shadow); color: var(--ui-text); display: none; flex-direction: column; gap: 6px; z-index: 4; animation: rr-tip-in 0.3s ease-out; }
.rr-tip.on { display: flex; }
.rr-tip-who { font-family: var(--ui-font); font-size: 10px; letter-spacing: 0.14em; text-transform: uppercase; color: var(--ui-accent-2); font-weight: 700; }
.rr-tip-text { font-size: clamp(12px, 1.05vw, 15px); line-height: 1.35; }
.rr-tip-row { display: flex; gap: 8px; margin-top: 2px; }
.rr-tip-row button { font: inherit; font-size: 12px; font-weight: 600; padding: 4px 12px; border-radius: var(--ui-radius); border: 1px solid #ffffff33; background: #ffffff14; color: inherit; cursor: pointer; }
.rr-tip-row button:first-child { background: var(--ui-accent); color: var(--ui-accent-ink); border-color: transparent; }
@keyframes rr-tip-in { from { opacity: 0; transform: translateX(-12px); } to { opacity: 1; transform: none; } }
.rr-act.rr-glow { outline: 3px solid var(--ui-accent-2); outline-offset: 2px; animation: rr-glow 1s ease-in-out infinite alternate; }
@keyframes rr-glow { from { filter: brightness(1); } to { filter: brightness(1.25) drop-shadow(0 0 10px var(--ui-accent-2)); } }
.rr-ratings.up .rr-gauge { animation: rr-bump 0.6s ease-out; }
.rr-pop.down { color: var(--ui-danger); }
.rr-pop { font-family: var(--ui-font); position: absolute; right: calc(clamp(118px, 11.5vw, 170px) + clamp(18px, 2vw, 30px)); top: clamp(18px, 3vh, 30px); font-weight: 700; font-size: clamp(16px, 1.6vw, 24px); color: var(--ui-accent-2); text-transform: uppercase; letter-spacing: 0.06em; text-shadow: 0 2px 0 var(--ui-shadow), 0 2px 6px #000; opacity: 0; pointer-events: none; }
.rr-pop.on { animation: rr-pop 1.8s ease-out forwards; }
@keyframes rr-bump { 0% { transform: scale(1); } 30% { transform: scale(1.06); } 100% { transform: scale(1); } }
@keyframes rr-pop { 0% { opacity: 0; transform: translateY(6px); } 15% { opacity: 1; } 100% { opacity: 0; transform: translateY(-26px); } }
.rr-who { font-family: var(--ui-font); font-weight: 700; color: var(--ui-accent-2); text-transform: uppercase; font-size: 13px; letter-spacing: 0.1em; }
.rr-said { font-size: clamp(15px, 1.5vw, 20px); }
.rr-cap { font-size: clamp(14px, 1.4vw, 18px); font-style: italic; opacity: 0.9; }
.rr-more { align-self: flex-end; font-size: 11px; opacity: 0.6; }
`;
