import * as THREE from 'three';
import { COLOURS, type BattleState, type FightDef } from '../../sim/battle';
import type { GiantDef, GiantState } from '../../sim/giant';
import { HERO_HEX } from '../battleText';
import type { Cue } from '../view/model';

/**
 * The 3D stage for both fights, in a placeholder look until the art direction
 * line arrives: capsules in the hero colours on a studio floor, a monster
 * shape, a box city for the giant fight. It only draws what the model says,
 * and animates cues; it never decides anything about the game.
 */

const STREET = 0x5d6270;
const FOAM = [0xf3b3b3, 0xb3cdf3, 0xf3e2a6, 0xb3e3bf, 0xf3c3dc];

type Tween = { t0: number; dur: number; step: (k: number) => void; done: () => void };

interface HeroRig {
  group: THREE.Group;
  body: THREE.Mesh<THREE.CapsuleGeometry, THREE.MeshStandardMaterial>;
  head: THREE.Mesh<THREE.SphereGeometry, THREE.MeshStandardMaterial>;
  visor: THREE.Mesh;
  sash: THREE.Mesh;
  home: THREE.Vector3;
}


/** Each monster's placeholder colour (R4): Laugh Track purple, The Recap grey-blue, Static white noise. */
const MONSTER_HEX: Record<string, number> = { 'laugh-track': 0x7d3c98, recap: 0x7a8aa0, static: 0xc8ccd4 };
export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 200);
  private readonly world = new THREE.Group();
  private tweens: Tween[] = [];
  private frame = 0;
  private heroes: (HeroRig | null)[] = [];
  private monster: THREE.Group | null = null;
  private monsterBody: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | null = null;
  private extras: THREE.Mesh[] = [];
  private titan: THREE.Group | null = null;
  private titanParts: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[] = [];
  private sword: THREE.Mesh | null = null;
  private building: THREE.Group | null = null;
  private buildingBody: THREE.Mesh | null = null;
  private aimMarker: THREE.Mesh | null = null;
  private mode: 'battle' | 'giant' | 'none' = 'none';
  /** Animation speed: 1 normal, higher while the player holds the fast-forward key. */
  speed = 1;
  private readonly onResize = () => this.resize();

  constructor(
    private readonly root: HTMLElement,
    private readonly overlay: HTMLElement,
  ) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.domElement.className = 'rr-canvas';
    root.prepend(this.renderer.domElement);
    this.scene.background = new THREE.Color(0x0b0b12);
    this.scene.fog = new THREE.Fog(0x0b0b12, 18, 60);
    this.scene.add(this.world);
    this.scene.add(new THREE.HemisphereLight(0xcfd6ff, 0x20202a, 1.1));
    const key = new THREE.DirectionalLight(0xffffff, 1.6);
    key.position.set(4, 8, 6);
    this.scene.add(key);
    window.addEventListener('resize', this.onResize);
    this.resize();
    const tick = (t: number) => {
      this.update(t);
      this.renderer.render(this.scene, this.camera);
      this.frame = requestAnimationFrame(tick);
    };
    this.frame = requestAnimationFrame(tick);
  }

  dispose(): void {
    cancelAnimationFrame(this.frame);
    window.removeEventListener('resize', this.onResize);
    this.clear();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private resize(): void {
    const w = this.root.clientWidth || window.innerWidth;
    const h = this.root.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / Math.max(h, 1);
    this.camera.updateProjectionMatrix();
  }

  private clear(): void {
    this.tweens = [];
    this.world.traverse((o) => {
      if (o instanceof THREE.Mesh || o instanceof THREE.LineSegments) {
        o.geometry.dispose();
        const m = o.material as THREE.Material | THREE.Material[];
        (Array.isArray(m) ? m : [m]).forEach((x) => x.dispose());
      }
    });
    this.world.clear();
    this.heroes = [];
    this.monster = null;
    this.monsterBody = null;
    this.extras = [];
    this.titan = null;
    this.titanParts = [];
    this.sword = null;
    this.building = null;
    this.buildingBody = null;
    this.aimMarker = null;
  }

  // ---------- the battle ----------

  setBattle(fight: FightDef, state: BattleState): void {
    this.clear();
    this.mode = 'battle';
    this.camera.position.set(0, 2.8, 9.5);
    this.camera.lookAt(0, 1.1, 0);
    this.buildStudio();
    const n = fight.heroes.length;
    this.heroes = COLOURS.map(() => null);
    fight.heroes.forEach((colour, i) => {
      const c = COLOURS.indexOf(colour);
      const x = -1.4 - (n - 1 - i) * 1.05;
      const z = (i % 2) * 0.7 - 0.2;
      this.heroes[c] = this.buildHero(c, new THREE.Vector3(x, 0, z));
    });
    if (state.monster.id === 'extras') this.buildExtras();
    else this.buildMonster(1.15, state.monster.id);
    this.syncBattle(state);
  }

  syncBattle(state: BattleState): void {
    this.heroes.forEach((rig, c) => {
      if (!rig) return;
      const h = state.heroes.find((x) => COLOURS.indexOf(x.colour) === c);
      rig.group.visible = !!h;
      if (!h) return;
      const hex = new THREE.Color(HERO_HEX[h.suit ?? c]!);
      rig.body.material.color.set(h.morphed ? hex : new THREE.Color(STREET));
      rig.body.material.emissive.set(h.morphed ? hex.clone().multiplyScalar(0.18) : new THREE.Color(0));
      rig.head.material.color.set(h.morphed ? hex : new THREE.Color(0xe0b8a0));
      rig.visor.visible = h.morphed;
      rig.sash.visible = !h.morphed;
      rig.group.rotation.z = h.down ? Math.PI / 2 : 0;
      rig.group.position.y = h.down ? 0.35 : 0;
      rig.group.scale.setScalar(h.acted && !h.down ? 0.94 : 1);
    });
    if (state.monster.id === 'extras') {
      const left = Math.ceil((state.monster.hp / state.monster.maxHp) * this.extras.length);
      this.extras.forEach((m, i) => (m.visible = i < left));
    } else if (this.monster) {
      this.monster.visible = state.monster.hp > 0 || state.outcome !== 'won';
    }
  }

  private buildStudio(): void {
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: 0x17171f, roughness: 0.9 }));
    floor.rotation.x = -Math.PI / 2;
    this.world.add(floor);
    const grid = new THREE.GridHelper(40, 40, 0x2a2a3a, 0x1f1f2a);
    grid.position.y = 0.01;
    this.world.add(grid);
    [-6, -3, 0, 3, 6].forEach((x, i) => {
      const flat = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 3 + (i % 2), 0.2),
        new THREE.MeshStandardMaterial({ color: [0x2b2440, 0x23304a, 0x3a2a2a, 0x24382c, 0x3a2638][i] }),
      );
      flat.position.set(x, 1.6, -4.2 - (i % 2) * 0.6);
      flat.rotation.y = (i - 2) * 0.06;
      this.world.add(flat);
    });
    const monitor = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1, 0.12), new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0x3344aa, emissiveIntensity: 0.6 }));
    monitor.position.set(3.8, 2.4, -3.6);
    this.world.add(monitor);
  }

  private buildHero(c: number, home: THREE.Vector3): HeroRig {
    const group = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.8, 6, 12), new THREE.MeshStandardMaterial({ color: STREET, roughness: 0.6 }));
    body.position.y = 0.72;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12), new THREE.MeshStandardMaterial({ color: 0xe0b8a0, roughness: 0.5 }));
    head.position.y = 1.55;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.14), new THREE.MeshStandardMaterial({ color: 0x111118, metalness: 0.6, roughness: 0.2 }));
    visor.position.set(0.12, 1.57, 0.12);
    visor.rotation.y = 0.6;
    const sash = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.06, 6, 16), new THREE.MeshStandardMaterial({ color: HERO_HEX[c]! }));
    sash.position.y = 0.95;
    sash.rotation.x = Math.PI / 2;
    group.add(body, head, visor, sash);
    group.position.copy(home);
    group.rotation.y = 0.35;
    this.world.add(group);
    return { group, body, head, visor, sash, home: home.clone() };
  }

  private buildMonster(size: number, id: string): void {
    const group = new THREE.Group();
    const body = new THREE.Mesh(new THREE.IcosahedronGeometry(size, 1), new THREE.MeshStandardMaterial({ color: MONSTER_HEX[id] ?? 0x7d3c98, flatShading: true, roughness: 0.4 }));
    body.position.y = size * 1.1;
    group.add(body);
    for (const dx of [-0.35, 0.35]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(size * 0.14, 10, 8), new THREE.MeshStandardMaterial({ color: 0xfff6c8, emissive: 0x665a20 }));
      eye.position.set(dx * size - 0.2 * size, size * 1.45, size * 0.82);
      group.add(eye);
    }
    for (let i = 0; i < 5; i++) {
      const sign = new THREE.Mesh(new THREE.BoxGeometry(size * 0.24, size * 0.12, 0.06), new THREE.MeshStandardMaterial({ color: 0xff3b3b, emissive: 0x661111 }));
      const a = (i - 2) * 0.24;
      sign.position.set(Math.sin(a) * size * 0.9 - 0.2 * size, size * 0.78 + Math.abs(i - 2) * 0.06 * size, Math.cos(a) * size * 0.88);
      sign.rotation.y = a;
      group.add(sign);
    }
    group.position.set(2.6, 0, 0);
    group.rotation.y = -0.4;
    this.world.add(group);
    this.monster = group;
    this.monsterBody = body;
  }

  private buildExtras(): void {
    const group = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.7, 4, 8), new THREE.MeshStandardMaterial({ color: 0x8b8b93, roughness: 0.9 }));
      m.position.set((i % 3) * 0.75, 0.62, Math.floor(i / 3) * 0.8 - 0.4);
      group.add(m);
      this.extras.push(m);
    }
    group.position.set(1.8, 0, 0);
    this.world.add(group);
    this.monster = group;
    this.monsterBody = this.extras[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  }

  // ---------- the giant fight ----------

  setGiant(def: GiantDef, state: GiantState): void {
    this.clear();
    this.mode = 'giant';
    this.camera.position.set(0, 7, 21);
    this.camera.lookAt(0, 3.4, 0);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshStandardMaterial({ color: 0x1c1d24 }));
    ground.rotation.x = -Math.PI / 2;
    this.world.add(ground);
    for (let i = 0; i < 26; i++) {
      const w = 1.6 + (i % 3) * 0.7;
      const h = 2 + ((i * 7) % 9);
      const block = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), new THREE.MeshStandardMaterial({ color: [0x2a2e3a, 0x343848, 0x262a33][i % 3] }));
      block.position.set(-26 + i * 2.1, h / 2, -10 - ((i * 5) % 7));
      this.world.add(block);
    }
    this.buildTitan(new THREE.Vector3(-4.5, 0, 0));
    this.buildMonster(2.6, def.monster.id);
    this.monster!.position.set(5, 0, 0);
    this.buildBuilding(def, new THREE.Vector3(0.6, 0, -3.5));
    const marker = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.2, 4), new THREE.MeshStandardMaterial({ color: 0xff2a2a, emissive: 0x991111 }));
    marker.rotation.x = Math.PI;
    this.world.add(marker);
    this.aimMarker = marker;
    this.syncGiant(state);
  }

  syncGiant(state: GiantState): void {
    if (this.buildingBody && this.building) {
      const k = Math.max(0.08, state.building.hp / state.building.maxHp);
      this.building.scale.y = 0.35 + 0.65 * k;
      (this.buildingBody.material as THREE.MeshStandardMaterial).color.set(state.building.hp > 0 ? 0xd9d6cf : 0x55524c);
    }
    if (this.aimMarker) {
      const onBuilding = state.aim === 'building' && state.building.hp > 0;
      const target = onBuilding ? this.building! : this.titan!;
      this.aimMarker.visible = state.outcome === 'ongoing';
      this.aimMarker.position.set(target.position.x, onBuilding ? 8.6 * this.building!.scale.y + 1.6 : 9.4, target.position.z);
    }
    if (this.sword) this.sword.visible = !state.finisherUsed && state.titan.hp * 100 <= state.titan.maxHp * 40;
    if (this.monster) this.monster.visible = state.monster.hp > 0;
    if (this.titan) this.titan.rotation.z = state.titan.hp <= 0 ? -1.2 : 0;
  }

  private buildTitan(at: THREE.Vector3): void {
    const group = new THREE.Group();
    const part = (geo: THREE.BufferGeometry, colour: number, x: number, y: number, z = 0) => {
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: colour, roughness: 0.95 }));
      m.position.set(x, y, z);
      const seams = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: 0x5a4a44 }));
      m.add(seams);
      group.add(m);
      this.titanParts.push(m);
      return m;
    };
    part(new THREE.BoxGeometry(1, 3, 1.1), FOAM[3]!, -0.7, 1.5);
    part(new THREE.BoxGeometry(1, 3, 1.1), FOAM[3]!, 0.7, 1.5);
    part(new THREE.BoxGeometry(2.8, 3.2, 1.6), FOAM[0]!, 0, 4.6);
    part(new THREE.BoxGeometry(1.3, 1.2, 1.2), FOAM[2]!, 0, 6.85);
    part(new THREE.BoxGeometry(0.9, 2.6, 0.9), FOAM[1]!, -1.9, 4.5);
    const arm = part(new THREE.BoxGeometry(0.9, 2.6, 0.9), FOAM[1]!, 1.9, 4.5);
    part(new THREE.BoxGeometry(1.0, 0.3, 0.2), 0x222233, 0, 6.95, 0.62);
    const sword = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.2, 0.12), new THREE.MeshStandardMaterial({ color: 0xf1f1f1, emissive: 0x333333 }));
    sword.position.set(0, -2.2, 0.3);
    arm.add(sword);
    this.sword = sword;
    group.position.copy(at);
    group.rotation.y = 0.45;
    this.world.add(group);
    this.titan = group;
  }

  private buildBuilding(_def: GiantDef, at: THREE.Vector3): void {
    const group = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(3, 8.6, 2.6), new THREE.MeshStandardMaterial({ color: 0xd9d6cf }));
    body.position.y = 4.3;
    group.add(body);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.9), new THREE.MeshBasicMaterial({ map: textTexture('HOSPITAL', '#ffffff', '#2463c9') }));
    sign.position.set(0, 7.6, 1.31);
    group.add(sign);
    group.position.copy(at);
    this.world.add(group);
    this.building = group;
    this.buildingBody = body;
  }

  // ---------- animation ----------

  private update(t: number): void {
    const now = t;
    this.tweens = this.tweens.filter((tw) => {
      const k = Math.min(1, (now - tw.t0) / tw.dur);
      tw.step(k);
      if (k >= 1) tw.done();
      return k < 1;
    });
    if (this.aimMarker?.visible) this.aimMarker.position.y += Math.sin(t / 180) * 0.01;
    if (this.monsterBody && this.mode !== 'none') this.monsterBody.rotation.y = Math.sin(t / 900) * 0.15;
  }

  private tween(dur: number, step: (k: number) => void): Promise<void> {
    return new Promise((resolve) => {
      this.tweens.push({ t0: performance.now(), dur: dur / this.speed, step, done: resolve });
    });
  }

  private wait(ms: number): Promise<void> {
    return this.tween(ms, () => undefined);
  }

  /** A number that floats up from a point in the scene. */
  private float(at: THREE.Vector3, text: string, colour: string): void {
    const p = at.clone().project(this.camera);
    const el = document.createElement('div');
    el.className = 'rr-float';
    el.textContent = text;
    el.style.color = colour;
    el.style.left = `${((p.x + 1) / 2) * 100}%`;
    el.style.top = `${((1 - p.y) / 2) * 100}%`;
    el.style.animationDuration = `${900 / this.speed}ms`;
    this.overlay.appendChild(el);
    setTimeout(() => el.remove(), 1000 / this.speed);
  }

  private flashScreen(colour: string): void {
    const el = document.createElement('div');
    el.className = 'rr-flash';
    el.style.background = colour;
    el.style.animationDuration = `${500 / this.speed}ms`;
    this.overlay.appendChild(el);
    setTimeout(() => el.remove(), 600 / this.speed);
  }

  private monsterTop(): THREE.Vector3 {
    const p = this.monster?.position.clone() ?? new THREE.Vector3();
    p.y += this.mode === 'giant' ? 6.4 : 2.6;
    return p;
  }

  private lunge(obj: THREE.Object3D, to: THREE.Vector3, ms = 420): Promise<void> {
    const from = obj.position.clone();
    return this.tween(ms, (k) => {
      const s = Math.sin(k * Math.PI);
      obj.position.lerpVectors(from, to, s);
    });
  }

  private shake(obj: THREE.Object3D, ms = 300): Promise<void> {
    const x = obj.position.x;
    return this.tween(ms, (k) => {
      obj.position.x = x + Math.sin(k * 40) * 0.12 * (1 - k);
    });
  }

  private pulse(mesh: THREE.Mesh, colour: number, ms = 400): Promise<void> {
    const mat = mesh.material as THREE.MeshStandardMaterial;
    const base = mat.emissive.clone();
    const flash = new THREE.Color(colour);
    return this.tween(ms, (k) => {
      mat.emissive.copy(base).lerp(flash, Math.sin(k * Math.PI));
      if (k >= 1) mat.emissive.copy(base);
    });
  }

  private beam(from: THREE.Vector3, to: THREE.Vector3, colour: number, ms = 500): Promise<void> {
    const len = from.distanceTo(to);
    const geo = new THREE.CylinderGeometry(0.12, 0.12, len, 8);
    const mat = new THREE.MeshBasicMaterial({ color: colour, transparent: true });
    const m = new THREE.Mesh(geo, mat);
    m.position.copy(from).lerp(to, 0.5);
    m.lookAt(to);
    m.rotateX(Math.PI / 2);
    this.world.add(m);
    return this.tween(ms, (k) => {
      mat.opacity = 1 - k;
      m.scale.x = m.scale.z = 1 + k * 2;
      if (k >= 1) {
        this.world.remove(m);
        geo.dispose();
        mat.dispose();
      }
    });
  }

  /** Plays cues one after another. Resolves when the last one ends. */
  async play(cues: readonly Cue[]): Promise<void> {
    for (const cue of cues) await this.playOne(cue);
  }

  private async playOne(cue: Cue): Promise<void> {
    const hero = (c: number) => this.heroes[c] ?? null;
    switch (cue.kind) {
      case 'hero-strike': {
        const rig = hero(cue.hero);
        if (!rig || !this.monster) return;
        const to = this.monster.position.clone().add(new THREE.Vector3(-1.3, 0, 0.3));
        await Promise.all([this.lunge(rig.group, to), this.wait(220).then(() => this.shake(this.monster!))]);
        this.float(this.monsterTop(), `-${cue.dmg}`, '#ffffff');
        return;
      }
      case 'hero-morph': {
        const rig = hero(cue.hero);
        if (!rig) return;
        this.flashScreen(HERO_HEX[cue.hero]! + '55');
        await this.tween(450, (k) => rig.group.scale.set(1, 1 + Math.sin(k * Math.PI) * 0.25, 1));
        rig.body.material.color.set(HERO_HEX[cue.hero]!);
        rig.visor.visible = true;
        rig.sash.visible = false;
        return;
      }
      case 'hero-pose': {
        const rig = hero(cue.hero);
        if (!rig) return;
        const y = rig.group.position.y;
        const r = rig.group.rotation.y;
        await this.tween(600, (k) => {
          rig.group.position.y = y + Math.sin(k * Math.PI) * 0.6;
          rig.group.rotation.y = r + k * Math.PI * 2;
        });
        rig.group.rotation.y = r;
        return;
      }
      case 'hero-heal': {
        const rig = hero(cue.target);
        if (!rig) return;
        await this.pulse(rig.body, 0x33ff88, 450);
        this.float(rig.group.position.clone().add(new THREE.Vector3(0, 2.1, 0)), '+HP', '#7dff9e');
        return;
      }
      case 'hero-distract': {
        const rig = hero(cue.hero);
        if (!rig) return;
        await this.tween(420, (k) => (rig.group.position.y = Math.abs(Math.sin(k * Math.PI * 2)) * 0.3));
        return;
      }
      case 'mix': {
        const a = hero(cue.hero);
        const b = hero(cue.partner);
        if (!a || !b || !this.monster) return;
        const colour = new THREE.Color(cue.hex).getHex();
        await Promise.all([
          this.tween(350, (k) => {
            a.group.position.y = Math.sin(k * Math.PI) * 0.8;
            b.group.position.y = Math.sin(k * Math.PI) * 0.8;
          }),
          this.pulse(a.body, colour, 350),
          this.pulse(b.body, colour, 350),
        ]);
        const from = a.group.position.clone().lerp(b.group.position, 0.5).add(new THREE.Vector3(0, 1.2, 0));
        this.flashScreen(cue.hex + '44');
        await Promise.all([this.beam(from, this.monsterTop().add(new THREE.Vector3(0, -1.2, 0)), colour), this.shake(this.monster)]);
        if (cue.dmg) this.float(this.monsterTop(), `-${cue.dmg}`, cue.hex);
        return;
      }
      case 'finale': {
        if (!this.monster) return;
        this.flashScreen('#ffffffcc');
        const from = new THREE.Vector3(-2.5, 1.4, 0);
        await Promise.all([this.beam(from, this.monsterTop(), 0xffffff, 800), this.shake(this.monster, 700)]);
        this.float(this.monsterTop(), `-${cue.dmg}`, '#ffffff');
        return;
      }
      case 'monster-hit': {
        const rig = hero(cue.target);
        if (!rig || !this.monster) return;
        const to = rig.group.position.clone().add(new THREE.Vector3(1.4, 0, 0));
        await Promise.all([this.lunge(this.monster, to, 460), this.wait(230).then(() => this.pulse(rig.body, 0xff2222, 300))]);
        this.float(rig.group.position.clone().add(new THREE.Vector3(0, 2.1, 0)), `-${cue.dmg}`, '#ff6b6b');
        return;
      }
      case 'suit-break': {
        const rig = hero(cue.hero);
        if (!rig) return;
        this.flashScreen('#ffffff33');
        rig.body.material.color.set(STREET);
        rig.visor.visible = false;
        rig.sash.visible = true;
        await this.shake(rig.group, 300);
        return;
      }
      case 'hero-down': {
        const rig = hero(cue.hero);
        if (!rig) return;
        await this.tween(400, (k) => (rig.group.rotation.z = (k * Math.PI) / 2));
        return;
      }
      case 'arrive': {
        const rig = hero(cue.hero);
        if (!rig) return;
        rig.group.visible = true;
        const home = rig.home.clone();
        const start = home.clone().add(new THREE.Vector3(-8, 0, 0));
        await this.tween(700, (k) => rig.group.position.lerpVectors(start, home, 1 - (1 - k) * (1 - k)));
        return;
      }
      case 'monster-heal': {
        if (!this.monster || !this.monsterBody) return;
        const s = this.monster.scale.x;
        await Promise.all([this.tween(450, (k) => this.monster!.scale.setScalar(s * (1 + Math.sin(k * Math.PI) * 0.12))), this.pulse(this.monsterBody, 0x33ff66)]);
        this.float(this.monsterTop(), `+${cue.amount}`, '#7dff9e');
        return;
      }
      case 'retune':
        this.flashScreen('#9aa0b0');
        await this.wait(450);
        return;
      case 'recap':
        this.flashScreen('#f4f1ea');
        await this.wait(450);
        return;
      case 'monster-burn':
        if (this.monster) {
          await this.shake(this.monster, 250);
          this.float(this.monsterTop(), `-${cue.dmg}`, '#ff9a3c');
        }
        return;
      case 'won':
        if (this.monster) {
          const m = this.monster;
          await this.tween(700, (k) => {
            m.scale.setScalar(1 - k * 0.95);
            m.position.y = -k * 0.5;
          });
          m.visible = false;
        }
        return;
      case 'lost':
        await this.wait(500);
        return;
      case 'titan-punch': {
        if (!this.titan || !this.monster) return;
        const to = this.monster.position.clone().add(new THREE.Vector3(-3.4, 0, 0));
        if (cue.charged) this.flashScreen('#ffb34766');
        await Promise.all([this.lunge(this.titan, to, 520), this.wait(260).then(() => this.shake(this.monster!))]);
        this.float(this.monsterTop(), `-${cue.dmg}`, cue.charged ? '#ffb347' : '#ffffff');
        return;
      }
      case 'titan-guard': {
        if (!this.titan || !this.building) return;
        const home = this.titan.position.clone();
        const front = this.building.position.clone().add(new THREE.Vector3(0, 0, 3));
        await this.tween(420, (k) => this.titan!.position.lerpVectors(home, front, k));
        this.titanParts.forEach((p) => void this.pulse(p, 0x88ccff, 400));
        if (cue.dmg && this.monster) this.float(this.monsterTop(), `-${cue.dmg}`, '#ffffff');
        await this.wait(300);
        await this.tween(420, (k) => this.titan!.position.lerpVectors(front, home, k));
        return;
      }
      case 'titan-charge':
        await Promise.all(this.titanParts.map((p) => this.pulse(p, 0xffb347, 600)));
        return;
      case 'titan-finisher': {
        if (!this.titan || !this.monster || !this.sword) return;
        this.sword.visible = true;
        this.flashScreen('#ffffffaa');
        const t = this.titan;
        await Promise.all([this.tween(700, (k) => (t.rotation.z = -Math.sin(k * Math.PI) * 0.5)), this.wait(350).then(() => this.shake(this.monster!, 500))]);
        this.float(this.monsterTop(), `-${cue.dmg}`, '#ffffff');
        this.sword.visible = false;
        return;
      }
      case 'giant-hit': {
        if (!this.monster) return;
        const target = cue.target === 'building' ? this.building : this.titan;
        if (!target) return;
        const to = target.position.clone().add(new THREE.Vector3(3, 0, cue.target === 'building' ? 2 : 0));
        await Promise.all([this.lunge(this.monster, to, 520), this.wait(260).then(() => this.shake(target))]);
        const top = target.position.clone().add(new THREE.Vector3(0, cue.target === 'building' ? 7 : 8, 0));
        this.float(top, `-${cue.dmg}`, '#ff6b6b');
        return;
      }
      case 'building-falls': {
        if (!this.building) return;
        const b = this.building;
        const s = b.scale.y;
        await this.tween(800, (k) => (b.scale.y = s - (s - 0.08) * k));
        return;
      }
      case 'aim':
        return;
    }
  }
}

function textTexture(text: string, fg: string, bg: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 192);
    ctx.fillStyle = fg;
    ctx.font = 'bold 84px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 100);
  }
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
