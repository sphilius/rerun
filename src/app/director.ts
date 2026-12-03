import { loadSave, writeSave } from '../save/save';
import { SHOW } from '../story';
import { checkCode, dropFromRoom, keepInRoom, roomShelves, runLine, type CheckedRun } from '../director/room';
import { shareLink } from '../director/link';

/**
 * The Director's Room (R6.8): your best run of each episode and every code you
 * have opened, each re-run before it is shown, ranked per episode on this
 * machine. Paste a code or open a share link to add one; Watch replays it on
 * the fight screen. Nothing is sent anywhere.
 */
export type RoomChoice = { kind: 'watch'; run: CheckedRun } | { kind: 'home' };

export function openRoom(root: HTMLElement, opened?: string): Promise<RoomChoice> {
  ensureStyles();
  const el = div('dr-room');
  root.appendChild(el);
  return new Promise((resolve) => {
    const finish = (c: RoomChoice) => {
      window.removeEventListener('keydown', onKey);
      el.remove();
      resolve(c);
    };
    let notice: { text: string; bad: boolean; code?: string } | null = null;
    const open = (text: string) => {
      const r = checkCode(text);
      if (!r.ok) {
        notice = { text: r.message, bad: true };
      } else {
        try {
          writeSave(keepInRoom(loadSave(), r.code));
        } catch {
          // Storage blocked: the code still plays, it just is not kept.
        }
        notice = { text: `Opened ${r.number ? `episode ${r.number}, "${r.title}"` : `"${r.title}"`}. Re-run from its seed: ${runLine(r)}.`, bad: false, code: r.code };
      }
      draw();
    };
    const draw = () => {
      el.innerHTML = '';
      const head = div('dr-head');
      head.append(text('dr-title', "The Director's Room"), btn('dr-back', `Back to ${SHOW.service} (Esc)`, () => finish({ kind: 'home' })));
      el.append(head, text('dr-sub', `Every run here is re-run from its share code before it is shown, so every score is one its moves earned. Your best runs and the codes you open are kept in this browser only.`));
      const form = div('dr-form');
      const input = document.createElement('input');
      input.className = 'dr-input';
      input.placeholder = 'Paste a share code or a share link';
      input.setAttribute('aria-label', 'Share code or link');
      const go = btn('dr-open', 'Open', () => {
        const v = input.value.trim();
        if (!v) return;
        const hash = v.includes('#') ? v.slice(v.indexOf('#')) : '';
        open(hash ? hash.replace(/^#watch=/, '') : v);
      });
      input.onkeydown = (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          go.click();
        }
      };
      form.append(input, go);
      el.appendChild(form);
      if (notice) el.appendChild(text(notice.bad ? 'dr-notice bad' : 'dr-notice', notice.text));
      const shelves = roomShelves(loadSave());
      if (!shelves.length) el.appendChild(text('dr-empty', 'Nothing here yet. Win an episode, or paste a code someone sent you.'));
      for (const shelf of shelves) {
        const box = div('dr-shelf');
        box.appendChild(text('dr-shelf-title', shelf.number ? `Episode ${shelf.number}: ${shelf.title}` : shelf.title));
        shelf.entries.forEach((entry, i) => {
          const row = div(`dr-row${notice?.code === entry.run.code ? ' dr-new' : ''}`);
          const info = div('dr-info');
          info.append(
            text('dr-rank', `#${i + 1}  ${entry.run.won ? entry.run.score : 'no score'}${entry.yours ? '  · your best' : '  · shared with you'}`),
            text('dr-line', runLine(entry.run)),
          );
          const buttons = div('dr-buttons');
          const qr = div('dr-qr');
          const link = shareLink(location.href, entry.run.code);
          buttons.append(
            btn('dr-watch', 'Watch', () => finish({ kind: 'watch', run: entry.run })),
            copyBtn('Copy code', entry.run.code),
            copyBtn('Copy link', link),
            btn('dr-alt', 'QR code', () => {
              if (qr.childElementCount) qr.innerHTML = '';
              else void import('../director/qr').then(({ qrSvg }) => (qr.innerHTML = qrSvg(link)));
            }),
          );
          if (!entry.yours) buttons.appendChild(btn('dr-alt', 'Remove', () => (writeSave(dropFromRoom(loadSave(), entry.run.code)), draw())));
          row.append(info, buttons, qr);
          box.appendChild(row);
        });
        el.appendChild(box);
      }
      el.appendChild(text('dr-foot', 'A share link is this page\'s address with the code after a #, so it opens here and nothing leaves your browser. A global board is still to come.'));
      (el.querySelector('.dr-new .dr-watch') as HTMLElement | null)?.focus() ?? input.focus();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        finish({ kind: 'home' });
      }
    };
    window.addEventListener('keydown', onKey);
    if (opened) open(opened);
    else draw();
  });
}

function copyBtn(label: string, value: string): HTMLElement {
  const b = btn('dr-alt', label, () => void navigator.clipboard?.writeText(value).then(() => (b.textContent = 'Copied'), () => undefined));
  return b;
}

function div(cls: string): HTMLElement {
  const d = document.createElement('div');
  d.className = cls;
  return d;
}

function text(cls: string, t: string): HTMLElement {
  const d = div(cls);
  d.textContent = t;
  return d;
}

function btn(cls: string, label: string, f: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.className = cls;
  b.textContent = label;
  b.onclick = f;
  return b;
}

let styled = false;
function ensureStyles(): void {
  if (styled) return;
  styled = true;
  const s = document.createElement('style');
  s.textContent = `
.dr-room { position: absolute; inset: 0; z-index: 6; overflow-y: auto; background: radial-gradient(circle at 20% 0%, #2a2236, #07070c 70%); color: #f4f1ea; font-family: system-ui, sans-serif; padding: clamp(16px, 3vw, 40px); box-sizing: border-box; display: flex; flex-direction: column; gap: 12px; }
.dr-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
.dr-title { font-weight: 900; font-size: clamp(24px, 3vw, 42px); }
.dr-sub, .dr-foot { font-size: 14px; opacity: 0.75; max-width: 820px; }
.dr-form { display: flex; gap: 8px; max-width: 820px; }
.dr-input { flex: 1; min-width: 0; font: 15px ui-monospace, monospace; padding: 10px 12px; border-radius: 8px; border: 1px solid #ffffff55; background: #ffffff10; color: inherit; }
.dr-notice { max-width: 820px; padding: 10px 14px; border-radius: 8px; background: #2fa84f22; border: 1px solid #2fa84f88; font-size: 14px; }
.dr-notice.bad { background: #e6394622; border-color: #e6394688; }
.dr-empty { opacity: 0.7; }
.dr-shelf { display: flex; flex-direction: column; gap: 6px; max-width: 1100px; }
.dr-shelf-title { font-weight: 800; font-size: 18px; margin-top: 8px; }
.dr-row { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; padding: 10px 12px; border-radius: 10px; background: #ffffff0d; border: 1px solid #ffffff22; }
.dr-row.dr-new { border-color: #ffd27a; background: #ffd27a14; }
.dr-info { flex: 1; min-width: 260px; display: flex; flex-direction: column; gap: 2px; }
.dr-rank { font-weight: 800; }
.dr-line { font-size: 13px; opacity: 0.8; }
.dr-buttons { display: flex; gap: 6px; flex-wrap: wrap; }
.dr-qr { width: min(200px, 40vh); }
.dr-qr:empty { display: none; }
.dr-qr svg { width: 100%; height: auto; display: block; border-radius: 6px; }
.dr-room button { font: 700 14px system-ui, sans-serif; padding: 8px 14px; border-radius: 8px; cursor: pointer; border: 1px solid #ffffff55; background: #ffffff14; color: #f4f1ea; }
.dr-room button.dr-watch, .dr-room button.dr-open { background: #f4f1ea; color: #07070c; border: 0; }
.dr-room button:focus { outline: 3px solid #f4f1ea; outline-offset: 2px; }
`;
  document.head.appendChild(s);
}
