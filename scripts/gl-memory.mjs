// R63: counts the GPU memory the game's textures take, in the page, whatever the GPU or driver: every WebGL
// texture upload (texStorage2D, texImage2D, generateMipmap) is wrapped and sized, and deletes are taken off.
// window.__glMemory.peak is the most texture bytes alive at once, across every WebGL context on the page. A context
// that is lost (forceContextLoss, or the browser dropping it) gives all its textures back.
// Used by check-browser.mjs for the owner's GPU texture line (17 Dec: 700 MB).
export const GPU_TEXTURE_BUDGET = 700_000_000;

/** Pass to page.addInitScript before the page loads. */
export function countGlMemory() {
  const BYTES = { 0x8058: 4, 0x8c43: 4, 0x8051: 4, 0x8c41: 4, 0x8229: 1, 0x822b: 2, 0x881a: 8, 0x8814: 16, 0x88f0: 4, 0x81a6: 4, 0x8cac: 4, 0x822e: 4, 0x881b: 8, 0x8d48: 1, 0x1908: 4, 0x1907: 4, 0x1909: 1, 0x190a: 2, 0x8cad: 8 };
  const live = new Map();
  const state = { now: 0, peak: 0 };
  window.__glMemory = state;
  const set = (tex, bytes) => {
    state.now += bytes - (live.get(tex) ?? 0);
    live.set(tex, bytes);
    state.peak = Math.max(state.peak, state.now);
  };
  const lost = (gl) => {
    for (const [tex, bytes] of live) if (tex.__gl === gl) { state.now -= bytes; live.delete(tex); }
  };
  const getContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
    const gl = getContext.call(this, kind, ...rest);
    if (gl && /webgl/.test(kind) && !this.__glWatched) {
      this.__glWatched = true;
      this.addEventListener('webglcontextlost', () => lost(gl));
    }
    return gl;
  };
  for (const C of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) {
    if (!C) continue;
    const P = C.prototype;
    const bound = new WeakMap();
    const key = (gl, target) => `${bound.get(gl)?.unit ?? 0}:${target >= 0x8515 && target <= 0x851a ? 0x8513 : target}`;
    const cur = (gl, target) => bound.get(gl)?.[key(gl, target)];
    const wrap = (name, f) => {
      const o = P[name];
      if (o) P[name] = function (...a) { f.call(this, ...a); return o.apply(this, a); };
    };
    wrap('activeTexture', function (u) { const b = bound.get(this) ?? {}; b.unit = u; bound.set(this, b); });
    wrap('bindTexture', function (t, tex) { const b = bound.get(this) ?? {}; b[key(this, t)] = tex; bound.set(this, b); });
    wrap('texStorage2D', function (t, levels, fmt, w, h) {
      const tex = cur(this, t);
      if (!tex) return;
      tex.__gl = this;
      tex.__mipped = levels > 1; // every level is already counted, so a later generateMipmap adds nothing
      let s = 0;
      for (let i = 0, x = w, y = h; i < levels; i++, x = Math.max(1, x >> 1), y = Math.max(1, y >> 1)) s += x * y * (BYTES[fmt] ?? 4);
      set(tex, s * (t === 0x8513 ? 6 : 1));
    });
    wrap('texImage2D', function (t, level, fmt, ...rest) {
      const src = rest[rest.length - 1];
      const [w, h] = rest.length >= 6 ? [rest[0], rest[1]] : [src?.width ?? src?.videoWidth ?? 0, src?.height ?? src?.videoHeight ?? 0];
      const tex = cur(this, t);
      if (!tex) return;
      tex.__gl = this;
      tex.__levels ??= {};
      tex.__levels[`${t}:${level}`] = w * h * (BYTES[fmt] ?? 4);
      set(tex, Object.values(tex.__levels).reduce((a, b) => a + b, 0));
    });
    wrap('generateMipmap', function (t) {
      const tex = cur(this, t);
      if (tex && live.has(tex) && !tex.__mipped) { tex.__mipped = true; set(tex, Math.round((live.get(tex) * 4) / 3)); }
    });
    wrap('deleteTexture', function (tex) { if (live.has(tex)) { state.now -= live.get(tex); live.delete(tex); } });
  }
}
