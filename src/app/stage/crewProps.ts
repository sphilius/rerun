import * as THREE from 'three';

/**
 * R49.1 and R49.4 (owner, 9 Dec, items 10 and 20): the people behind the board
 * cameras, each with a health bar over their head, and Solvent's wax as a
 * translucent puddle that wraps the legs of whoever stands in it.
 */

const JACKETS = [0x2f4a6b, 0x6b3b2f, 0x3d5a3a, 0x5a4a6b] as const;
const SKIN = [0xc68e6a, 0x8d5a3b, 0xe0b48f, 0x6b4430] as const;

/** A camera operator standing behind the rig: jacket, head, headset. `k` picks the look so the four crews differ. */
export function buildOperator(k: number): THREE.Group {
  const g = new THREE.Group();
  const jacket = new THREE.MeshStandardMaterial({ color: JACKETS[k % JACKETS.length], roughness: 0.8 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.5, 4, 8), jacket);
  body.position.y = 0.55;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), new THREE.MeshStandardMaterial({ color: SKIN[k % SKIN.length], roughness: 0.6 }));
  head.position.y = 1.08;
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.025, 6, 16, Math.PI), new THREE.MeshStandardMaterial({ color: 0x1b1b20, roughness: 0.4 }));
  band.position.y = 1.1;
  band.rotation.y = Math.PI / 2;
  const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.32, 3, 6), jacket);
  arm.position.set(0.16, 0.78, 0.18);
  arm.rotation.x = -1.1;
  g.add(body, head, band, arm);
  g.userData.operator = true;
  return g;
}

/** A health bar: a dark back and a coloured fill that shrinks from the right. Kept facing the view by the stage. */
export function buildCrewBar(): THREE.Group {
  const bar = new THREE.Group();
  const back = new THREE.Mesh(new THREE.PlaneGeometry(1.08, 0.2), new THREE.MeshBasicMaterial({ color: 0x111116, depthTest: false, fog: false, toneMapped: false }));
  const geo = new THREE.PlaneGeometry(1, 0.13);
  geo.translate(0.5, 0, 0);
  const fill = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x4ade80, depthTest: false, fog: false, toneMapped: false }));
  fill.position.set(-0.5, 0, 0.001);
  back.renderOrder = 10;
  fill.renderOrder = 11;
  bar.add(back, fill);
  bar.userData.fill = fill;
  bar.userData.crewBar = true;
  return bar;
}

/** Green above half, amber above a quarter, red below. */
export const crewBarColour = (frac: number): number => (frac > 0.5 ? 0x4ade80 : frac > 0.25 ? 0xf5b942 : 0xef4444);

export function setCrewBar(bar: THREE.Group, hp: number, max: number): void {
  const frac = Math.max(0, Math.min(1, max > 0 ? hp / max : 0));
  const fill = bar.userData.fill as THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  fill.scale.x = Math.max(frac, 1e-3);
  fill.visible = frac > 0;
  fill.material.color.setHex(crewBarColour(frac));
  bar.visible = frac > 0;
}

/** An operator who is out: down on the floor beside the dark camera. */
export function operatorDown(op: THREE.Object3D, down: boolean): void {
  op.rotation.x = down ? -1.45 : 0;
  op.position.y = down ? 0.18 : 0;
}

/** Wax: a translucent amber puddle of a few overlapping blobs, the same shape for the same tile every time. */
export function waxPuddle(tile: number): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffb020, emissive: 0x9a5a00, emissiveIntensity: 0.5, roughness: 0.12, metalness: 0, transparent: true, opacity: 0.62, depthWrite: false });
  const blobs = [
    [0, 0, 0.46],
    [0.22, 0.12, 0.26],
    [-0.2, 0.16, 0.24],
    [0.05, -0.24, 0.28],
  ] as const;
  blobs.forEach(([x, z, r], i) => {
    const a = (tile * 1.7 + i * 2.1) % (Math.PI * 2);
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, 20), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x * Math.cos(a) - z * Math.sin(a), 0.03 + i * 0.002, x * Math.sin(a) + z * Math.cos(a));
    g.add(m);
  });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.03, 6, 24), new THREE.MeshStandardMaterial({ color: 0xffd35a, emissive: 0x7a4a00, emissiveIntensity: 0.4, transparent: true, opacity: 0.75, roughness: 0.2, depthWrite: false }));
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = 0.04;
  g.add(rim);
  g.userData.wax = tile;
  return g;
}

/** Wax wrapped round a figure's legs: a lumpy translucent cast from the floor to the knees. */
export function waxLegs(): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffb020, emissive: 0x9a5a00, emissiveIntensity: 0.55, roughness: 0.12, transparent: true, opacity: 0.72, depthWrite: false });
  const cast = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 0.5, 14), mat);
  cast.position.y = 0.25;
  const drip1 = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), mat);
  drip1.position.set(0.2, 0.42, 0.1);
  const drip2 = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), mat);
  drip2.position.set(-0.18, 0.36, -0.12);
  g.add(cast, drip1, drip2);
  g.userData.waxLegs = true;
  return g;
}
