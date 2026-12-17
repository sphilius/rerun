import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { assetUrl, hasAsset } from '../assets/assets';
import { modelCopy } from './models';

/**
 * R20.5: set dressing shared by the fights and the cutscenes. Everything is
 * drawn in code at load (canvas textures, simple shapes), so a set costs no
 * download and the first frame stays offline: painted skylines with lit
 * windows, floors with seams and tape marks, wood crates, marble, grass, and
 * per-location kits round the battle board and the giant fight's city.
 */

const cache = new Map<string, THREE.CanvasTexture>();

/** A canvas texture drawn once per key. */
function painted(key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, repeat?: [number, number]): THREE.CanvasTexture {
  const hit = cache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  cache.set(key, t);
  return t;
}

/** A small fixed hash, so painted details land the same every time. */
const hash = (n: number): number => {
  let x = (n * 374761393) ^ 0x5bd1e995;
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
};

const hex = (n: number): string => `#${n.toString(16).padStart(6, '0')}`;

/** A night skyline: a sky gradient, two rows of towers, lit windows, a glow on the horizon in the set's colour. */
export function skyline(tint: number, seed = 1): THREE.CanvasTexture {
  return painted(`sky-${tint}-${seed}`, 2048, 512, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#05060c');
    sky.addColorStop(0.55, '#121626');
    sky.addColorStop(1, hex(tint) + '66');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      g.fillStyle = `rgba(255,255,255,${0.2 + hash(i + seed) * 0.6})`;
      g.fillRect(hash(i * 3 + seed) * w, hash(i * 7 + seed) * h * 0.4, 2, 2);
    }
    const row = (base: number, scale: number, dark: string, lit: number, salt: number) => {
      let x = 0;
      for (let i = 0; x < w; i++) {
        const bw = 40 + hash(i + salt) * 90 * scale;
        const bh = (60 + hash(i * 5 + salt) * 220) * scale;
        g.fillStyle = dark;
        g.fillRect(x, base - bh, bw, bh + 4);
        if (hash(i * 11 + salt) > 0.75) g.fillRect(x + bw / 2 - 2, base - bh - 26 * scale, 4, 26 * scale);
        for (let wy = base - bh + 10; wy < base - 8; wy += 14 * scale) {
          for (let wx = x + 6; wx < x + bw - 8; wx += 12 * scale) {
            if (hash(wx * 13 + wy * 7 + salt) < lit) {
              g.fillStyle = hash(wx + wy) > 0.85 ? '#a8c8ff' : '#ffd88a';
              g.globalAlpha = 0.55 + hash(wx * wy) * 0.45;
              g.fillRect(wx, wy, 5 * scale, 7 * scale);
              g.globalAlpha = 1;
            }
          }
        }
        x += bw + 4 + hash(i * 17 + salt) * 18;
      }
    };
    row(h, 0.8, '#0d0f18', 0.18, seed * 31);
    row(h, 1.15, '#07080e', 0.28, seed * 57);
  });
}

/** Floors and surfaces, by kind. */
export type Surface = 'concrete' | 'studio' | 'asphalt' | 'marble' | 'grass' | 'wood' | 'metal' | 'carpet' | 'tile' | 'brick' | 'grate' | 'hazard' | 'diamond' | 'stripes';

export function surface(kind: Surface, base: number): THREE.CanvasTexture {
  return painted(
    `surf-${kind}-${base}`,
    256,
    256,
    (g, w, h) => {
      const c = new THREE.Color(base);
      const tone = (k: number, a = 1) => `rgba(${Math.round(Math.min(255, c.r * 255 * k))},${Math.round(Math.min(255, c.g * 255 * k))},${Math.round(Math.min(255, c.b * 255 * k))},${a})`;
      g.fillStyle = tone(1);
      g.fillRect(0, 0, w, h);
      // Grain: speckle everything a little.
      for (let i = 0; i < 1400; i++) {
        g.fillStyle = tone(0.8 + hash(i) * 0.4, 0.35);
        g.fillRect(hash(i * 3) * w, hash(i * 5) * h, 2, 2);
      }
      switch (kind) {
        case 'concrete': {
          for (let i = 0; i < 26; i++) {
            const x = hash(i * 7 + 1) * w, y = hash(i * 11 + 2) * h, r = 20 + hash(i * 13) * 60;
            const gr = g.createRadialGradient(x, y, 0, x, y, r);
            gr.addColorStop(0, tone(0.6 + hash(i * 17) * 0.75, 0.6));
            gr.addColorStop(1, tone(1, 0));
            g.fillStyle = gr;
            g.fillRect(0, 0, w, h);
          }
          g.lineCap = 'round';
          for (let k = 0; k < 3; k++) {
            g.strokeStyle = tone(0.3, 1);
            g.lineWidth = 1.6;
            g.beginPath();
            let x = hash(k * 31 + 5) * w, y = hash(k * 37 + 3) * h;
            g.moveTo(x, y);
            for (let j = 0; j < 9; j++) {
              x += (hash(k * 100 + j) - 0.5) * 50;
              y += (hash(k * 200 + j) - 0.2) * 30;
              g.lineTo(x, y);
              if (j === 4) {
                g.moveTo(x, y);
                g.lineTo(x + (hash(k + j) - 0.5) * 40, y + 20);
                g.moveTo(x, y);
              }
            }
            g.stroke();
          }
          for (let i = 0; i < 18; i++) {
            g.strokeStyle = tone(0.6 + hash(i * 3) * 0.6, 0.25);
            g.lineWidth = 1 + hash(i) * 2;
            const x = hash(i * 19) * w, y = hash(i * 23) * h;
            g.beginPath();
            g.moveTo(x, y);
            g.lineTo(x + (hash(i * 29) - 0.5) * 60, y + (hash(i * 41) - 0.5) * 20);
            g.stroke();
          }
          break;
        }
        case 'studio':
          g.strokeStyle = tone(0.6);
          g.lineWidth = 3;
          g.strokeRect(0, 0, w, h);
          g.fillStyle = 'rgba(255,214,90,0.2)';
          g.fillRect(30, 120, 40, 6);
          g.fillRect(47, 103, 6, 40);
          break;
        case 'asphalt':
          for (let i = 0; i < 6; i++) {
            g.strokeStyle = tone(0.55, 0.8);
            g.beginPath();
            g.moveTo(hash(i) * w, 0);
            g.bezierCurveTo(hash(i + 1) * w, h * 0.3, hash(i + 2) * w, h * 0.6, hash(i + 3) * w, h);
            g.stroke();
          }
          break;
        case 'marble':
          for (let i = 0; i < 9; i++) {
            g.strokeStyle = `rgba(255,255,255,${0.05 + hash(i) * 0.1})`;
            g.lineWidth = 1 + hash(i * 2) * 2;
            g.beginPath();
            g.moveTo(0, hash(i * 3) * h);
            for (let x = 0; x <= w; x += 32) g.lineTo(x, hash(i * 3) * h + Math.sin(x / 40 + i) * 30);
            g.stroke();
          }
          g.strokeStyle = tone(0.7);
          g.lineWidth = 2;
          g.strokeRect(0, 0, w, h);
          break;
        case 'grass':
          for (let i = 0; i < 2600; i++) {
            g.strokeStyle = tone(0.7 + hash(i * 7) * 0.7, 0.7);
            const x = hash(i * 11) * w;
            const y = hash(i * 13) * h;
            g.beginPath();
            g.moveTo(x, y);
            g.lineTo(x + (hash(i) - 0.5) * 4, y - 5);
            g.stroke();
          }
          break;
        case 'wood':
          for (let y = 0; y < h; y += 32) {
            g.fillStyle = tone(0.75);
            g.fillRect(0, y, w, 3);
            for (let i = 0; i < 12; i++) {
              g.strokeStyle = tone(0.85 + hash(y + i) * 0.25, 0.6);
              g.beginPath();
              g.moveTo(0, y + 6 + i * 2);
              g.lineTo(w, y + 6 + i * 2 + (hash(i * y) - 0.5) * 6);
              g.stroke();
            }
          }
          g.strokeStyle = tone(0.5);
          g.lineWidth = 8;
          g.strokeRect(0, 0, w, h);
          g.beginPath();
          g.moveTo(0, 0);
          g.lineTo(w, h);
          g.stroke();
          break;
        case 'metal':
          for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
            g.fillStyle = tone(1.4, 0.5);
            g.beginPath();
            g.arc(32 + i * 64, 32 + j * 64, 3, 0, Math.PI * 2);
            g.fill();
          }
          g.strokeStyle = tone(0.6);
          g.lineWidth = 4;
          g.strokeRect(0, 0, w, h);
          break;
        case 'carpet':
          for (let i = 0; i < 16; i++) {
            g.strokeStyle = tone(1.3, 0.25);
            g.strokeRect(i * 16, i * 16, w - i * 32, h - i * 32);
          }
          break;
        // R25: the set pieces' own surfaces.
        case 'brick':
          for (let row = 0; row < 8; row++) {
            for (let k = -1; k < 5; k++) {
              const x = k * 64 + (row % 2) * 32;
              g.fillStyle = tone(0.8 + hash(row * 7 + k) * 0.4);
              g.fillRect(x + 3, row * 32 + 3, 58, 26);
            }
          }
          g.fillStyle = 'rgba(200,190,170,0.35)';
          for (let row = 0; row <= 8; row++) g.fillRect(0, row * 32 - 1, w, 3);
          break;
        case 'grate':
          g.fillStyle = tone(0.35);
          for (let y = 0; y < h; y += 16) for (let x = 0; x < w; x += 16) g.fillRect(x + 3, y + 3, 10, 10);
          g.strokeStyle = tone(1.3, 0.6);
          g.lineWidth = 6;
          g.strokeRect(0, 0, w, h);
          break;
        case 'hazard':
          g.fillStyle = '#1a1a1a';
          for (let i = -4; i < 8; i++) {
            g.beginPath();
            g.moveTo(i * 64, h);
            g.lineTo(i * 64 + 32, h);
            g.lineTo(i * 64 + 32 + h, 0);
            g.lineTo(i * 64 + h, 0);
            g.fill();
          }
          break;
        case 'diamond':
          for (let y = 0; y < h; y += 32) {
            for (let x = 0; x < w; x += 32) {
              g.fillStyle = tone(1.45, 0.8);
              g.save();
              g.translate(x + 16 + ((y / 32) % 2) * 0, y + 16);
              g.rotate((y / 32) % 2 ? 0.7 : -0.7);
              g.fillRect(-9, -2, 18, 4);
              g.restore();
            }
          }
          g.strokeStyle = tone(0.6);
          g.lineWidth = 6;
          g.strokeRect(0, 0, w, h);
          break;
        case 'stripes':
          for (let i = 0; i < 8; i++) {
            g.fillStyle = i % 2 ? '#f4f1ea' : tone(1);
            g.fillRect((i * w) / 8, 0, w / 8, h);
          }
          g.fillStyle = 'rgba(255,255,255,0.18)';
          g.fillRect(0, h * 0.2, w, h * 0.12);
          break;
        case 'tile':
          g.strokeStyle = tone(0.55);
          g.lineWidth = 4;
          for (let i = 0; i <= 4; i++) {
            g.beginPath();
            g.moveTo((i * w) / 4, 0);
            g.lineTo((i * w) / 4, h);
            g.moveTo(0, (i * h) / 4);
            g.lineTo(w, (i * h) / 4);
            g.stroke();
          }
          break;
      }
    },
  );
}

/** A repeating copy of a surface, for a floor `tiles` repeats across. */
export function floorOf(kind: Surface, base: number, tiles: number): THREE.Texture {
  const t = surface(kind, base).clone();
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(tiles, tiles);
  t.needsUpdate = true;
  return t;
}

/** A facade as it looks at night in one texture: the walls, dark windows and lit ones, for an unlit material. */
function nightFacade(seed: number, base: number): THREE.CanvasTexture {
  return painted(`fac-night-${seed}-${base}`, 128, 256, (g, w, h) => {
    g.fillStyle = hex(base);
    g.fillRect(0, 0, w, h);
    for (let y = 8; y < h - 8; y += 20) {
      for (let x = 8; x < w - 8; x += 16) {
        const on = hash(x * 31 + y * 17 + seed) < 0.32;
        g.fillStyle = on ? (hash(x + y + seed) > 0.8 ? '#9fc4ff' : '#ffcf7a') : '#0c0e16';
        g.fillRect(x, y, 9, 12);
      }
    }
  });
}

/** Set dressing is lit the cheap way (Lambert): it is most of the screen, and software GL draws it pixel by pixel. Roughness and metalness are dropped. */
const std = ({ roughness: _r, metalness: _m, ...o }: THREE.MeshStandardMaterialParameters) => new THREE.MeshLambertMaterial(o as THREE.MeshLambertMaterialParameters);

/** A painted backdrop round a set: a curved card with the skyline on it, all the way round (R25: the fight view turns). */
export function backdrop(world: THREE.Object3D, tint: number, radius: number, height: number, y0 = -0.5, seed = 1): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(radius, radius, height, 64, 1, true);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: skyline(tint, seed), side: THREE.BackSide, fog: false }));
  m.position.y = y0 + height / 2;
  world.add(m);
  return m;
}

/**
 * R60: lays a set's toy-photo backdrop plate (an asset use, a blurred 21:9 painting in the old toy cards' look) over a
 * material once it has loaded, after the first frame; the code-drawn skyline stays until then, offline and in tests.
 * `around` (the surface's width over its height, for a cylinder round the set) repeats the plate, every other copy
 * mirrored, as often as its shape needs to keep its proportions, so the turning view never meets a seam.
 */
export function platePaint(material: THREE.MeshBasicMaterial, use: string, around?: number): void {
  const url = assetUrl(use);
  if (!url || typeof document === 'undefined') return;
  new THREE.TextureLoader().load(url, (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    if (around) {
      const img = tex.image as { width: number; height: number };
      tex.wrapS = THREE.MirroredRepeatWrapping;
      tex.repeat.set(plateRepeats(around, img.width / img.height), 1);
    }
    material.map = tex;
    material.color.set(0xffffff);
    material.needsUpdate = true;
  });
}

/**
 * R60: a modelled set piece (a static toy-diorama model, by asset use) standing at (x, z), `height` tall, turned
 * `yaw`, lit the cheap way like the rest of the dressing. When the model is not shipped, `fallback` draws the
 * code-built piece instead, so a set never loses a piece. Returns whether the model is used.
 */
export function setPiece(world: THREE.Object3D, use: string, x: number, z: number, height: number, yaw: number, fallback: () => void, y = 0): boolean {
  if (!hasAsset(use)) {
    fallback();
    return false;
  }
  void modelCopy(use, height).then((g) => {
    if (!g) return fallback();
    g.position.set(x, y, z);
    g.rotation.y = yaw;
    g.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        const m = o.material as THREE.MeshStandardMaterial;
        o.material = new THREE.MeshLambertMaterial({ map: m.map ?? null, color: m.color, transparent: m.transparent, side: m.side });
      }
    });
    world.add(g);
  });
  return true;
}

/** R60: how many copies of a plate `aspect` wide (over its height) go round a surface `around` wide: even, so the mirrored copies meet themselves, and at least two. */
export function plateRepeats(around: number, aspect: number): number {
  return Math.max(2, 2 * Math.round(around / aspect / 2));
}

/** R60: the asset use of a set's backdrop plate. */
export const plateOf = (setId: string): string => `art:set-${setId}-plate`;

/**
 * R25: a group of set walls that only shows while the camera is on the room's side of it: the plane
 * nx·x + nz·z = d, with the room where nx·x + nz·z > d. The turning fight camera looks in as at a diorama.
 */
export function cutaway(world: THREE.Object3D, nx: number, nz: number, d: number): THREE.Group {
  const g = new THREE.Group();
  g.userData.cutaway = { nx, nz, d };
  world.add(g);
  return g;
}

/** R25: shows each cut-away wall under `root` (at any depth: a set piece can carry one) only while `eye` stands inside it. */
export function cutAway(root: THREE.Object3D, eye: THREE.Vector3): void {
  root.traverse((g) => {
    const c = g.userData.cutaway as { nx: number; nz: number; d: number } | undefined;
    if (c) g.visible = c.nx * eye.x + c.nz * eye.z > c.d;
  });
}

/** A tower block with lit windows. */
export function tower(world: THREE.Object3D, x: number, z: number, w: number, h: number, d: number, seed: number, base = 0x2a2e3a): THREE.Mesh {
  const map = nightFacade(seed % 5, base).clone();
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(Math.max(1, Math.round(w / 2)), Math.max(1, Math.round(h / 4)));
  map.needsUpdate = true;
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ map }));
  m.position.set(x, h / 2, z);
  world.add(m);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(w * 1.04, 0.2, d * 1.04), std({ color: 0x15171f }));
  roof.position.set(x, h + 0.1, z);
  world.add(roof);
  return m;
}

/** A glowing lamp: a pole and a warm bulb with a soft halo sprite. */
export function streetlamp(world: THREE.Object3D, x: number, z: number, h = 3.2, colour = 0xffd27a): void {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, h, 8), std({ color: 0x2a2c34, metalness: 0.6 }));
  pole.position.set(x, h / 2, z);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshBasicMaterial({ color: colour }));
  bulb.position.set(x, h, z);
  world.add(pole, bulb);
  world.add(halo(x, h, z, colour, 1.6));
}

/** A soft round glow, always facing the camera. */
export function halo(x: number, y: number, z: number, colour: number, size: number): THREE.Sprite {
  const tex = painted('halo', 128, 128, (g, w, h) => {
    const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    r.addColorStop(0, 'rgba(255,255,255,0.9)');
    r.addColorStop(0.25, 'rgba(255,255,255,0.35)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, w, h);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: colour, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.position.set(x, y, z);
  s.scale.setScalar(size);
  return s;
}

/** A soft cone of stage light from a rig, additive so it reads as haze. */
export function lightCone(world: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3, colour: number, radius = 1.6, opacity = 0.07): void {
  const len = from.distanceTo(to);
  const geo = new THREE.CylinderGeometry(Math.min(0.25, radius / 4), radius, len, 24, 1, true);
  geo.translate(0, -len / 2, 0);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  m.position.copy(from);
  m.lookAt(to);
  m.rotateX(-Math.PI / 2);
  world.add(m);
}

/** R28: a beam through haze for a held film shot: three nested cones for a soft edge, bright at the lamp and gone before the floor. */
export function hazeBeam(world: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3, colour: number, radius: number, opacity: number): void {
  const fade = painted('beam-fade', 4, 128, (g, w, h) => {
    const r = g.createLinearGradient(0, 0, 0, h);
    r.addColorStop(0, '#fff');
    r.addColorStop(0.35, '#777');
    r.addColorStop(0.75, '#1c1c1c');
    r.addColorStop(1, '#000');
    g.fillStyle = r;
    g.fillRect(0, 0, w, h);
  });
  const len = from.distanceTo(to);
  [0.45, 0.75, 1.05].forEach((k) => {
    const geo = new THREE.CylinderGeometry(0.12 * k, radius * k, len, 20, 1, true);
    geo.translate(0, -len / 2, 0);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: colour, map: fade, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
    m.position.copy(from);
    m.lookAt(to);
    m.rotateX(-Math.PI / 2);
    world.add(m);
  });
}

/** A wooden crate, textured. */
export function crate(world: THREE.Object3D, x: number, z: number, s: number, y = 0): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), std({ map: surface('wood', 0x8a6a3e) }));
  m.position.set(x, y + s / 2, z);
  m.rotation.y = hash(x * 13 + z) * 0.6;
  world.add(m);
  return m;
}

/** A studio camera on a tripod, pointed at `look`. */
export function studioCamera(world: THREE.Object3D, x: number, z: number, look: THREE.Vector3, size = 1): void {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.5, 6), std({ color: 0x222228, metalness: 0.5 }));
    const a = (i / 3) * Math.PI * 2;
    leg.position.set(Math.cos(a) * 0.3, 0.72, Math.sin(a) * 0.3);
    leg.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35);
    g.add(leg);
  }
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.42, 0.8), std({ color: 0x33333c, emissive: 0x17171c, metalness: 0.4, roughness: 0.4 }));
  body.position.y = 1.62;
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.4, 14), std({ color: 0x0a0a0c, metalness: 0.7, roughness: 0.2 }));
  lens.rotation.x = Math.PI / 2;
  lens.position.set(0, 1.62, 0.55);
  const tally = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2a2a }));
  tally.position.set(0, 1.88, 0.3);
  g.add(body, lens, tally);
  if (typeof document !== 'undefined') g.add(halo(0, 1.88, 0.3, 0xff2a2a, 0.45));
  g.position.set(x, 0, z);
  g.scale.setScalar(size);
  g.lookAt(look.x, 0, look.z);
  world.add(g);
}

/** Bunting: a string of little flags in the five colours between two points. */
export function bunting(world: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3): void {
  const cols = [0xe63946, 0x2f6fde, 0xf4c430, 0x2fa84f, 0xee6fb0];
  const n = Math.max(6, Math.round(a.distanceTo(b) / 0.5));
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    const p = a.clone().lerp(b, k);
    p.y -= Math.sin(k * Math.PI) * 0.6;
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.3, 3), std({ color: cols[i % 5] }));
    f.position.copy(p).add(new THREE.Vector3(0, -0.15, 0));
    f.rotation.x = Math.PI;
    world.add(f);
  }
}

/** The battle sets (src/sim/battle/grid.ts SETS) dressed round the board, which spans about ±4.5 in x and z. */
export function dressBattle(world: THREE.Object3D, setId: string): { floor: THREE.Texture; fog: number; near?: number; far?: number } {
  const look = new THREE.Vector3(0, 0, 0);
  apron(world, { backlot: 0xf4c430, lobby: 0x9cc4ff, garden: 0xe8e2d0 }[setId] ?? 0xb45be0);
  switch (setId) {
    case 'backlot': {
      platePaint(backdrop(world, 0x5a6a9a, 30, 22, -1, 2).material as THREE.MeshBasicMaterial, plateOf('backlot'), (2 * Math.PI * 30) / 22);
      ground(world, 'asphalt', 0x3a3b42, 60);
      [-11, -8.4, 8.4, 11].forEach((x, i) => tower(world, x, -9 - (i % 2) * 1.5, 2.4, 6 + (i % 3) * 2, 2.4, i + 3, [0x3a3036, 0x2e3440, 0x38342e][i % 3]));
      // R60: toy-diorama pieces on the near towers: a fire escape down one face, a water tower on a roof.
      setPiece(world, 'model:set-fire-escape', -11, -7.75, 4.6, 0, () => {});
      setPiece(world, 'model:set-water-tower', 11, -10.5, 2.6, 0.4, () => {}, 6);
      setPiece(world, 'model:set-water-tower', -8.4, -10.5, 2.2, -0.5, () => {}, 8);
      for (let i = 0; i < 5; i++) tower(world, -8 + i * 4, -14, 3.6, 9 + (i % 2) * 4, 2, i + 7);
      [-6.6, 6.6].forEach((x) => setPiece(world, 'model:set-street-lamp', x, -6, 3.2, 0, () => streetlamp(world, x, -6)));
      crate(world, -7.6, 3.2, 0.9);
      crate(world, -8.2, 4.1, 0.7);
      crate(world, 7.6, -3, 1);
      // R25: the view turns, so the street goes on behind the camera and down both sides.
      for (let i = 0; i < 5; i++) tower(world, -9 + i * 4.5, 13 + (i % 2) * 1.5, 3.4, 7 + (i % 3) * 2.5, 2.4, i + 12, [0x3a3036, 0x2e3440, 0x38342e][i % 3]);
      [-1, 1].forEach((s) => [-2, 4].forEach((z, i) => tower(world, s * 12.5, z, 2.6, 6 + i * 3, 3.2, i + (s > 0 ? 20 : 24))));
      [-6.6, 6.6].forEach((x) => setPiece(world, 'model:set-street-lamp', x, 7, 3.2, Math.PI, () => streetlamp(world, x, 7)));
      return { floor: floorOf('asphalt', 0x34353c, 1), fog: 0x0e1018 };
    }
    case 'lobby': {
      ground(world, 'marble', 0x2c2e36, 30);
      // R25: each wall is a cut-away group, hidden while the turned camera stands behind it.
      const back = cutaway(world, 0, 1, -7);
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(30, 10), std({ color: 0x1a1d26 }));
      wall.position.set(0, 5, -7);
      const glassPaint = new THREE.MeshBasicMaterial({ map: skyline(0x2f6fde, 3), fog: false });
      platePaint(glassPaint, plateOf('lobby'));
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(18, 8), glassPaint);
      glass.position.set(0, 5, -6.95);
      back.add(wall, glass);
      for (let x = -9; x <= 9; x += 3) {
        const mull = new THREE.Mesh(new THREE.BoxGeometry(0.12, 8, 0.12), std({ color: 0x0b0c10, metalness: 0.7 }));
        mull.position.set(x, 5, -6.9);
        back.add(mull);
      }
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(5, 0.9), new THREE.MeshBasicMaterial({ map: wordmark('EVERMORE', '#dfe2ea'), transparent: true }));
      sign.position.set(0, 6.3, -6.8);
      back.add(sign, halo(0, 6.3, -6.6, 0x9cc4ff, 6));
      // R60: a toy gallery balcony either side of the sign, over the glass.
      [-5.2, 5.2].forEach((x) => setPiece(back, 'model:set-mezzanine', x, -6.5, 1.6, 0, () => {}, 3.4));
      [-6, 6].forEach((x) => {
        const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.3, 0.7, 14), std({ color: 0x1a1a1e }));
        pot.position.set(x * 1.25, 0.35, -5.6);
        const leaves = new THREE.Mesh(new THREE.IcosahedronGeometry(0.8, 1), std({ color: 0x2a5a34, flatShading: true }));
        leaves.position.set(x * 1.25, 1.3, -5.6);
        back.add(pot, leaves);
      });
      const front = cutaway(world, 0, -1, -10);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(30, 10), std({ color: 0x1a1d26 }));
      face.position.set(0, 5, 10);
      face.rotation.y = Math.PI;
      const doors = new THREE.Mesh(new THREE.PlaneGeometry(14, 6), new THREE.MeshBasicMaterial({ map: skyline(0x2f6fde, 5), fog: false }));
      doors.position.set(0, 3, 9.95);
      doors.rotation.y = Math.PI;
      front.add(face, doors);
      for (let x = -7; x <= 7; x += 3.5) {
        const mull = new THREE.Mesh(new THREE.BoxGeometry(0.12, 6, 0.12), std({ color: 0x0b0c10 }));
        mull.position.set(x, 3, 9.9);
        front.add(mull);
      }
      [-1, 1].forEach((s) => {
        const side = cutaway(world, -s, 0, -11);
        const panel = new THREE.Mesh(new THREE.PlaneGeometry(17, 10), std({ map: surface('wood', 0x3a2c22), color: 0x8a7a70 }));
        panel.position.set(s * 11, 5, 1.5);
        panel.rotation.y = (-s * Math.PI) / 2;
        side.add(panel);
        [-6, -2].forEach((z) => {
          const p = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 8, 20), std({ map: surface('marble', 0x7a7c86), roughness: 0.3 }));
          p.position.set(s * 8.8, 4, z);
          side.add(p);
        });
      });
      return { floor: floorOf('marble', 0x3a3c46, 1), fog: 0x0c0e14 };
    }
    case 'garden': {
      const sky = backdrop(world, 0xf4c430, 30, 22, -1, 4);
      (sky.material as THREE.MeshBasicMaterial).color.setHex(0x9aa4c8);
      platePaint(sky.material as THREE.MeshBasicMaterial, plateOf('garden'), (2 * Math.PI * 30) / 22);
      ground(world, 'grass', 0x2f5a2e, 40);
      for (let x = -9; x <= 9; x += 0.5) {
        const picket = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.1, 0.06), std({ color: 0xe8e2d0 }));
        picket.position.set(x, 0.55, -6);
        world.add(picket);
      }
      const rail = new THREE.Mesh(new THREE.BoxGeometry(18.5, 0.1, 0.08), std({ color: 0xe8e2d0 }));
      rail.position.set(0, 0.8, -6.05);
      world.add(rail);
      [[-8, -9], [8, -10], [-11, 1], [11, 2]].forEach(([x, z], i) =>
        setPiece(world, 'model:set-tree', x!, z!, 4.6 + (i % 2) * 0.6, i * 1.3, () => {
          const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 2.4, 8), std({ color: 0x4a3626 }));
          trunk.position.set(x!, 1.2, z!);
          const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1.6 + (i % 2) * 0.4, 1), std({ color: [0x2f6a34, 0x3a7a3a][i % 2], flatShading: true }));
          crown.position.set(x!, 3.2, z!);
          world.add(trunk, crown);
        }),
      );
      bunting(world, new THREE.Vector3(-8, 3.4, -6.5), new THREE.Vector3(8, 3.4, -6.5));
      [0xe63946, 0x2f6fde, 0xf4c430].forEach((c, i) => {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.35, 14, 10), std({ color: c, roughness: 0.3 }));
        b.position.set(-7.6 + i * 0.5, 2.6 + (i % 2) * 0.4, -7 + i * 0.3);
        world.add(b);
      });
      // R25: the view turns, so the garden runs on behind the camera: the house's back wall and more trees.
      [[-10, 10], [10, 11], [-12, -4], [12, -3]].forEach(([x, z], i) =>
        setPiece(world, 'model:set-tree', x!, z!, 4.4 + (i % 2) * 0.7, 0.7 + i * 1.1, () => {
          const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 2.4, 8), std({ color: 0x4a3626 }));
          trunk.position.set(x!, 1.2, z!);
          const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5 + (i % 2) * 0.5, 1), std({ color: [0x3a7a3a, 0x2f6a34][i % 2], flatShading: true }));
          crown.position.set(x!, 3.1, z!);
          world.add(trunk, crown);
        }),
      );
      tower(world, 0, 13, 12, 5, 3, 31, 0x6a5a4e);
      const table = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, 1), std({ color: 0xf4f1ea }));
      table.position.set(7.8, 0.8, -4.5);
      world.add(table);
      return { floor: floorOf('grass', 0x3b6b38, 1), fog: 0x1a2030 };
    }
    case 'stage4':
    default:
      return dressStage4(world, look);
  }
}

/** R23: Stage 4's plum haze: the fog colour and range, thick enough to swallow the audience's faces but not the board. */
export const STAGE4_FOG = { colour: 0x1d1126, near: 9.5, far: 27 } as const;
/** R28: where the target puts the painted flat (centre x, width, height, depth) and the nine gel lamps (x, y, colour), read back from the approved cover through its recovered lens. */
export const STAGE4_FLAT = { x: 1.38, w: 7.3, h: 4.4, z: 7.6 } as const;
export const STAGE4_LAMPS: readonly (readonly [number, number, number])[] = [
  [6.48, 4.94, 0xe0a6f2], [5.39, 4.79, 0xffb48a], [4.34, 4.67, 0xffe58a], [3.35, 4.55, 0x7fe08a],
  [-2.39, 4.59, 0xd67cff], [-3.36, 4.72, 0xff5a6a], [-4.59, 4.94, 0xffd36a], [-5.99, 5.17, 0x7af0a0], [-8.99, 5.8, 0xb4d2ff],
];

/**
 * R23: Stage 4 as the owner's A2 concept: a black studio with a peeling
 * painted skyline flat braced with planks behind the heroes, an ON AIR box
 * on wires, two gel trusses, cameras on tripods, and bleachers of the
 * vanished 2006 audience (dark silhouettes, faint eye glints) at both ends,
 * all sunk in plum haze. Unlit or Lambert, merged into a few draw calls.
 * R28: every piece stands where the approved cover target has it, measured
 * back through the target's recovered lens, and the flat wears the target's
 * own painting (art:stage4-flat, loaded after the first frame; the code-drawn
 * skyline stands in until then and offline).
 */
function dressStage4(world: THREE.Object3D, look: THREE.Vector3): { floor: THREE.Texture; fog: number; near: number; far: number } {
  ground(world, 'studio', 0x1a1620, 60);
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(19, 19, 16, 32, 1, true), new THREE.MeshBasicMaterial({ map: studioWall(), side: THREE.BackSide }));
  wall.position.y = 7.5;
  world.add(wall);
  const F = STAGE4_FLAT;
  const paint = new THREE.MeshBasicMaterial({ map: peelingFlat(), color: 0xc4c6d4, fog: false });
  const flat = new THREE.Mesh(new THREE.PlaneGeometry(F.w, F.h), paint);
  flat.position.set(F.x, F.h / 2, F.z);
  flat.rotation.y = Math.PI;
  flat.name = 'stage4-flat';
  world.add(flat);
  const paintUrl = assetUrl('art:stage4-flat');
  if (paintUrl && typeof document !== 'undefined') {
    new THREE.TextureLoader().load(paintUrl, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      paint.map = tex;
      paint.color.set(0xffffff);
      paint.needsUpdate = true;
    });
  }
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.78, 0.34), std({ color: 0x17131a }));
  box.position.set(0.05, 4.52, 7.1);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.78, 0.6), new THREE.MeshBasicMaterial({ map: onAir(), fog: false }));
  face.position.set(0.05, 4.52, 6.92);
  face.rotation.y = Math.PI;
  world.add(box, face, halo(0.05, 4.52, 6.8, 0x8a2218, 1.7));
  [-0.55, 0.65].forEach((x) => {
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 3, 4), std({ color: 0x111114 }));
    wire.position.set(x, 6.4, 7.1);
    world.add(wire);
  });
  const metal = std({ color: 0x2c2c34, map: surface('metal', 0x4a4a54) });
  ([[7.2, 5.5, 2.8, 5.1], [-1.9, 5.25, -9.4, 6.5]] as const).forEach(([ax, ay, bx, by]) => {
    [0, 0.34].forEach((dy) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(bx - ax, by - ay), 0.07, 0.07), metal);
      rail.position.set((ax + bx) / 2, (ay + by) / 2 + dy, 7.3);
      rail.rotation.z = Math.atan2(by - ay, bx - ax);
      world.add(rail);
    });
  });
  STAGE4_LAMPS.forEach(([x, y, c]) => {
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.36, 10), std({ color: 0x0e0e12 }));
    can.position.set(x, y + 0.1, 7.15);
    can.rotation.x = -0.9;
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.2, 18), new THREE.MeshBasicMaterial({ color: c, fog: false }));
    lens.position.set(x, y, 6.96);
    lens.rotation.y = Math.PI;
    world.add(can, lens, halo(x, y, 6.9, c, 1.5));
    lightCone(world, new THREE.Vector3(x, y, 6.9), new THREE.Vector3(x * 0.45, 0, 2.5), c, 1.5, 0.007);
  });
  [-6, -2, 2, 6].forEach((x) => {
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.5, 12), std({ color: 0x111114 }));
    can.position.set(x, 6.7, -1);
    world.add(can);
  });
  studioCamera(world, 6.45, 6.3, look, 1.02);
  studioCamera(world, -0.8, 6.95, look, 0.88);
  studioCamera(world, -5.85, 6.6, look, 1.0);
  studioCamera(world, -6.8, -6.2, look);
  bleachers(world, [
    { x: 6.9, z: 6.6, w: 6.2, rows: 6, yaw: Math.PI * 1.03, base: 0.25, rise: 0.3, depth: 0.6 },
    { x: -6.0, z: 6.7, w: 7.2, rows: 6, yaw: Math.PI * 0.98, base: 0.25, rise: 0.3, depth: 0.6 },
    { x: 0, z: -8, w: 17, rows: 5, yaw: 0 },
  ]);
  crate(world, -6.4, -1, 1.1);
  crate(world, 6.6, -4, 0.8);
  const mist = (x: number, y: number, z: number, colour: number, size: number) => {
    const m = halo(x, y, z, colour, size);
    m.name = 'stage4-mist';
    world.add(m);
  };
  [[-8, 1.2, 9.4], [8.5, 1.2, 9.4], [-6, 1, -8.5], [6, 1, -8.5], [1, 1, 9.6]].forEach(([x, y, z]) => mist(x!, y!, z!, 0x3a2a48, 11));
  [-10.5, -8, -5.8, 5.8, 8, 10.5].forEach((x, i) => [1.6, 3.4].forEach((y, j) => mist(x, y + hash(i * 5 + j) * 0.6, 9.2 + hash(i + j * 3), 0x2a2630, 7 + hash(i * 3 + j) * 2)));
  return { floor: floorOf('concrete', 0x76727a, 1), fog: STAGE4_FOG.colour, near: STAGE4_FOG.near, far: STAGE4_FOG.far };
}

/** R23: rows of seats stepping up and away from the stage, each filled with the lost audience. */
function bleachers(world: THREE.Object3D, banks: readonly { x: number; z: number; w: number; rows: number; yaw: number; base?: number; rise?: number; depth?: number }[]): void {
  const seats: THREE.BufferGeometry[] = [];
  const bodies: THREE.BufferGeometry[] = [];
  const eyes: THREE.BufferGeometry[] = [];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  banks.forEach((b, bi) => {
    const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), b.yaw);
    const at = (lx: number, y: number, lz: number) => new THREE.Vector3(lx, y, lz).applyQuaternion(turn).add(new THREE.Vector3(b.x, 0, b.z));
    const [base, rise, depth] = [b.base ?? 0.5, b.rise ?? 0.55, b.depth ?? 0.9];
    for (let r = 0; r < b.rows; r++) {
      const step = new THREE.BoxGeometry(b.w, base + r * rise, depth);
      m.compose(at(0, (base + r * rise) / 2, -r * depth), turn, one);
      seats.push(step.applyMatrix4(m));
      const n = Math.floor(b.w / 0.62);
      for (let i = 0; i < n; i++) {
        if (hash(bi * 997 + r * 61 + i) < 0.12) continue;
        const lx = -b.w / 2 + 0.31 + i * 0.62 + (hash(i * 7 + r) - 0.5) * 0.12;
        const seat = base + r * rise;
        const tall = 0.95 + hash(i * 13 + r * 5 + bi) * 0.2;
        const lean = (hash(i * 3 + r * 11 + bi) - 0.5) * 0.25;
        q.copy(turn).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), lean));
        const torso = new THREE.CapsuleGeometry(0.2, tall * 0.45, 3, 8);
        m.compose(at(lx, seat + tall * 0.42, -r * depth - 0.1), q, one);
        bodies.push(torso.applyMatrix4(m));
        const head = new THREE.SphereGeometry(0.16, 10, 8);
        const hp = at(lx, seat + tall * 0.42 + tall * 0.42 + 0.14, -r * depth - 0.1);
        m.compose(hp, q, new THREE.Vector3(0.92, 1.1, 0.95));
        bodies.push(head.applyMatrix4(m));
        [-0.055, 0.055].forEach((ex) => {
          const eye = new THREE.CircleGeometry(0.03, 6);
          const fwd = new THREE.Vector3(ex, -0.01, 0.152).applyQuaternion(q);
          m.compose(hp.clone().add(fwd), q, one);
          eyes.push(eye.applyMatrix4(m));
        });
      }
    }
  });
  const crowd = new THREE.Mesh(mergeGeometries(bodies), new THREE.MeshBasicMaterial({ color: 0x07050a }));
  crowd.name = 'audience';
  const glints = new THREE.Mesh(mergeGeometries(eyes), new THREE.MeshBasicMaterial({ color: 0xf2ecff, fog: false }));
  glints.name = 'audience-eyes';
  world.add(new THREE.Mesh(mergeGeometries(seats), std({ color: 0x241f2c })), crowd, glints);
}

/** R23: a black studio wall: soft panels, a few hanging cables and rails, darker toward the top. */
function studioWall(): THREE.CanvasTexture {
  return painted('studio-wall', 2048, 512, (g, w, h) => {
    const v = g.createLinearGradient(0, 0, 0, h);
    v.addColorStop(0, '#050407');
    v.addColorStop(0.7, '#141018');
    v.addColorStop(1, '#1a1420');
    g.fillStyle = v;
    g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 64) {
      g.fillStyle = `rgba(255,255,255,${0.02 + hash(x) * 0.03})`;
      g.fillRect(x, 0, 2, h);
    }
    g.fillStyle = 'rgba(0,0,0,0.5)';
    g.fillRect(0, h * 0.18, w, 6);
    for (let i = 0; i < 18; i++) {
      g.strokeStyle = 'rgba(0,0,0,0.7)';
      g.lineWidth = 2;
      const x = hash(i * 19) * w;
      g.beginPath();
      g.moveTo(x, 0);
      g.quadraticCurveTo(x + 20, h * 0.4, x + (hash(i) - 0.5) * 30, h * (0.4 + hash(i * 5) * 0.4));
      g.stroke();
    }
  });
}

/** R23: the old show's painted backdrop: a pale day skyline on canvas, the paint peeling and stained, edges gone dark. */
function peelingFlat(): THREE.CanvasTexture {
  return painted('peeling-flat', 1024, 512, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#8e9aa6');
    sky.addColorStop(1, '#bcc2c6');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) {
      g.fillStyle = `rgba(${hash(i * 7) > 0.5 ? '255,255,255' : '40,46,54'},${0.03 + hash(i * 11) * 0.05})`;
      g.fillRect(0, hash(i * 13) * h, w, 1 + hash(i * 17) * 3);
    }
    let x = 26;
    for (let i = 0; x < w - 40; i++) {
      const bw = 70 + hash(i + 40) * 90;
      const bh = 190 + hash(i * 9 + 2) * 200;
      g.fillStyle = ['#434b57', '#4f5763', '#3a414c'][i % 3]!;
      g.fillRect(x, h - bh, bw, bh);
      if (hash(i * 23) > 0.6) {
        g.fillRect(x + bw * 0.35, h - bh - 40, bw * 0.3, 40);
        g.fillRect(x + bw * 0.47, h - bh - 90, bw * 0.06, 50);
      }
      if (i % 4 === 1) {
        g.fillStyle = 'rgba(200,196,186,0.55)';
        for (let sx = x + 10; sx < x + bw - 10; sx += 16) g.fillRect(sx, h - bh + 16, 7, bh - 40);
      } else {
        for (let wy = h - bh + 16; wy < h - 30; wy += 24) {
          for (let wx = x + 10; wx < x + bw - 14; wx += 18) {
            g.fillStyle = hash(wx * 3 + wy * 7) > 0.55 ? 'rgba(236,224,182,0.85)' : 'rgba(28,32,40,0.6)';
            g.fillRect(wx, wy, 8, 11);
          }
        }
      }
      x += bw + 10 + hash(i * 31) * 26;
    }
    for (let i = 0; i < 9; i++) {
      const px = 40 + hash(i * 83 + 9) * (w - 80);
      const py = 20 + hash(i * 89 + 4) * h * 0.85;
      const r = 26 + hash(i * 97) * 46;
      const blot = (dx: number, dy: number, k: number) => {
        g.beginPath();
        for (let j = 0; j < 14; j++) {
          const a = (j / 14) * Math.PI * 2;
          const rr = r * k * (0.5 + hash(i * 101 + j) * 0.7);
          g.lineTo(px + dx + Math.cos(a) * rr, py + dy + Math.sin(a) * rr * 0.7);
        }
        g.fill();
      };
      g.fillStyle = 'rgba(96,74,50,0.5)';
      blot(0, 0, 1.08);
      g.fillStyle = hash(i * 7) > 0.5 ? 'rgba(196,190,176,0.8)' : 'rgba(170,162,146,0.75)';
      blot(-2, -2, 0.92);
      g.strokeStyle = 'rgba(40,30,24,0.35)';
      g.lineWidth = 1;
      for (let k = 0; k < 3; k++) {
        g.beginPath();
        g.moveTo(px - r * 0.6, py - r * 0.2 + k * r * 0.25);
        g.lineTo(px + r * 0.6, py - r * 0.15 + k * r * 0.25);
        g.stroke();
      }
    }
    for (let i = 0; i < 20; i++) {
      const edge = hash(i * 41 + 3);
      const px = edge < 0.5 ? hash(i * 43) * w : (hash(i * 45) > 0.5 ? w - hash(i * 47) * 60 : hash(i * 49) * 60);
      const py = edge < 0.5 ? hash(i * 51) * h * 0.22 : hash(i * 53) * h * 0.8;
      const r = 8 + hash(i * 57) * 16;
      const tear = (dx: number, dy: number) => {
        g.beginPath();
        for (let k = 0; k < 11; k++) {
          const a = (k / 11) * Math.PI * 2;
          const rr = r * (0.45 + hash(i * 59 + k) * 0.75);
          g.lineTo(px + dx + Math.cos(a) * rr, py + dy + Math.sin(a) * rr * 0.8);
        }
        g.fill();
      };
      g.fillStyle = 'rgba(24,20,18,0.45)';
      tear(3, 4);
      g.fillStyle = hash(i * 61) > 0.35 ? 'rgba(216,208,190,0.97)' : 'rgba(150,140,124,0.9)';
      tear(0, 0);
    }
    for (let i = 0; i < 30; i++) {
      const sx = hash(i * 61) * w;
      const drip = g.createLinearGradient(0, 0, 0, h * 0.7);
      drip.addColorStop(0, 'rgba(70,56,40,0.35)');
      drip.addColorStop(1, 'rgba(70,56,40,0)');
      g.fillStyle = drip;
      g.fillRect(sx, 0, 3 + hash(i) * 6, 80 + hash(i * 71) * 220);
    }
    const grime = g.createLinearGradient(0, h * 0.7, 0, h);
    grime.addColorStop(0, 'rgba(20,16,20,0)');
    grime.addColorStop(1, 'rgba(20,16,20,0.55)');
    g.fillStyle = grime;
    g.fillRect(0, 0, w, h);
    const edge = g.createRadialGradient(w / 2, h / 2, h * 0.35, w / 2, h / 2, w * 0.62);
    edge.addColorStop(0, 'rgba(0,0,0,0)');
    edge.addColorStop(1, 'rgba(20,12,24,0.6)');
    g.fillStyle = edge;
    g.fillRect(0, 0, w, h);
  });
}

/** R23: the ON AIR box's lit face. */
function onAir(): THREE.CanvasTexture {
  return painted('on-air', 512, 160, (g, w, h) => {
    g.fillStyle = '#1a0c0c';
    g.fillRect(0, 0, w, h);
    g.font = '900 104px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.shadowColor = '#ff2a1a';
    g.shadowBlur = 28;
    g.fillStyle = '#ff5a40';
    g.fillText('ON AIR', w / 2, h / 2 + 6);
  });
}

/** The giant fight's city: a painted skyline, towers with lit windows near and far, a road with markings, streetlamps. */
export function dressCity(world: THREE.Object3D): void {
  backdrop(world, 0xff6a3a, 70, 50, -1, 6);
  ground(world, 'asphalt', 0x34363e, 120);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(120, 7), std({ color: 0x1b1c22, roughness: 0.95 }));
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0.01, 4);
  world.add(road);
  for (let x = -58; x < 60; x += 4) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(2, 0.15), new THREE.MeshBasicMaterial({ color: 0xe8d28a }));
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(x, 0.02, 4);
    world.add(dash);
  }
  for (let i = 0; i < 18; i++) {
    const w = 2.2 + hash(i) * 2.2;
    const h = 5 + hash(i * 3) * 12;
    if (i % 3 !== 1) tower(world, -30 + i * 3.6, -15 - hash(i * 5) * 6, w, h, w, i, [0x2a2e3a, 0x343848, 0x2c2830][i % 3]);
  }
  for (let i = 0; i < 10; i++) tower(world, -36 + i * 8, -30, 5, 10 + hash(i * 9) * 12, 4, i + 20, 0x1e2230);
  for (let x = -24; x <= 24; x += 8) cityLamp(world, x, -2.5, 3.6);
}

/** The giant fight's streetlamp: the backlot's toy street-lamp model with a warm glow at its head, or the code-drawn lamp when the model is missing. */
export function cityLamp(world: THREE.Object3D, x: number, z: number, h: number): void {
  if (setPiece(world, 'model:set-street-lamp', x, z, h, 0, () => streetlamp(world, x, z, h))) world.add(halo(x, h * 0.94, z, 0xffd27a, 1.6));
}

/** The board's frame: a dark raised rim round the 9 by 9 board with a lit strip in the set's colour, so the grid reads as a stage on the set. */
function apron(world: THREE.Object3D, colour: number): void {
  const half = 4.5 + 0.25;
  const rim = std({ color: 0x15151b, roughness: 0.6, metalness: 0.3 });
  const strip = new THREE.MeshBasicMaterial({ color: colour });
  [[0, -half, 9.9, 0.5], [0, half, 9.9, 0.5], [-half, 0, 0.5, 9.9], [half, 0, 0.5, 9.9]].forEach(([x, z, w, d]) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(w!, 0.16, d!), rim);
    bar.position.set(x!, 0.02, z!);
    const glow = new THREE.Mesh(new THREE.BoxGeometry(w! > 1 ? w! - 0.2 : 0.08, 0.02, d! > 1 ? d! - 0.2 : 0.08), strip);
    glow.position.set(x!, 0.11, z!);
    world.add(bar, glow);
  });
  world.add(halo(-half, 0.3, -half, colour, 1.2), halo(half, 0.3, -half, colour, 1.2), halo(-half, 0.3, half, colour, 1.2), halo(half, 0.3, half, colour, 1.2));
}

/**
 * The ground round a set: one flat colour, unlit. It covers half the screen,
 * and a textured floor that size halves the frame rate on software graphics;
 * the board and its rim carry the set's texture where the eye is.
 */
function ground(world: THREE.Object3D, _kind: Surface, base: number, size: number): void {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ color: new THREE.Color(base).multiplyScalar(0.8) }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = -0.04;
  world.add(m);
}

/** A word in a sign face, for the lobby. */
function wordmark(word: string, colour: string): THREE.CanvasTexture {
  return painted(`word-${word}`, 1024, 180, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.font = '900 120px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = colour;
    g.shadowColor = '#9cc4ff';
    g.shadowBlur = 24;
    g.fillText(word, w / 2, h / 2 + 6);
  });
}
