import { describe, expect, it } from 'vitest';
import { ExitToHome, IDLE_MS, onAbort, pauseText } from '../src/app/pause';

describe('pause', () => {
  it('asks "Are you still watching?" whether paused by Esc or by three idle minutes', () => {
    expect(pauseText('esc', 'Show').title).toBe('Are you still watching?');
    expect(pauseText('idle', 'Show').title).toBe('Are you still watching?');
    expect(pauseText('idle', 'Show').line).toMatch(/three quiet minutes/);
    expect(IDLE_MS).toBe(180_000);
  });

  it('onAbort fires once on abort, never after it is switched off, and at once for a signal already aborted', async () => {
    const a = new AbortController();
    let n = 0;
    onAbort(a.signal, () => (n += 1));
    const off = onAbort(a.signal, () => (n += 100));
    off();
    a.abort();
    a.abort();
    expect(n).toBe(1);
    let late = 0;
    onAbort(a.signal, () => (late += 1));
    await Promise.resolve();
    expect(late).toBe(1);
    expect(onAbort(undefined, () => undefined)).toBeTypeOf('function');
  });

  it('leaving for Evermore is an error the shell can tell apart', () => {
    expect(new ExitToHome()).toBeInstanceOf(Error);
    expect(new ExitToHome().name).toBe('ExitToHome');
  });
});
