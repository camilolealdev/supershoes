import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import gsap from 'gsap';
import Lenis from 'lenis';
import { SHOES, SCREENS } from '@/data/shoes';
import { useShop } from '@/store/useShop';
import { createShoe, type ShoeBuild } from '@/lib/shoeGeometry';
import {
  CAM_Z, FOV, ROOM_H, createLightRig, createContactShadow, lerp, smooth, clamp,
} from '@/lib/stageUtils';
import type { StageAPI, Room } from '@/lib/types';
import { createPickRoom, createLookRoom, createLineRoom } from '@/lib/rooms/upper';
import {
  createWalkRoom, createBallRoom, createPortraitsRoom, createStoriesRoom, createNestRoom,
} from '@/lib/rooms/lower';

export interface ScrollMap {
  cam: number;
  room: number;
  hold: number; // 0..1 progress inside hold portion
  trans: number; // 0..1 transition to next room
  p: number; // total viewport progress
}

const STARTS = (() => {
  const a: number[] = [];
  let s = 0;
  for (const sc of SCREENS) { a.push(s); s += sc.height; }
  return a;
})();
export const TOTAL_VH = STARTS[STARTS.length - 1] + SCREENS[SCREENS.length - 1].height;

export function mapScroll(p: number): ScrollMap {
  const clamped = clamp(p, 0, TOTAL_VH - 0.0001);
  for (let i = 0; i < SCREENS.length; i++) {
    const h = SCREENS[i].height;
    const start = STARTS[i];
    if (clamped < start + h || i === SCREENS.length - 1) {
      const local = clamped - start;
      const holdLen = Math.max(0, h - 1);
      if (local < holdLen) {
        return { cam: i, room: i, hold: holdLen > 0 ? local / holdLen : 0, trans: 0, p: clamped };
      }
      return { cam: i + (local - holdLen), room: i, hold: 1, trans: local - holdLen, p: clamped };
    }
  }
  return { cam: 7, room: 7, hold: 1, trans: 0, p: clamped };
}

export function scrollToScreen(i: number, lenis?: Lenis | null): void {
  const target = STARTS[clamp(i, 0, SCREENS.length - 1)] * window.innerHeight;
  if (lenis) lenis.scrollTo(target, { duration: 1.15 });
  else window.scrollTo({ top: target, behavior: 'smooth' });
}

export class ShoeStage {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private lenis: Lenis;
  private rooms: Room[] = [];
  private roomHolders: THREE.Group[] = [];
  private heroRoot: THREE.Group;
  private heroShadow: THREE.Mesh;
  private shoeCache = new Map<string, ShoeBuild>();
  private heroShoe: ShoeBuild | null = null;
  private heroIndex = -1;
  private api: StageAPI;
  private rafId = 0;
  private start = 0;
  private lastFrame = 0;
  private disposed = false;
  private pointerDown = false;
  private pointerStartX = 0;
  private pointerStartY = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private swipeUsed = false;
  private currentScreen = -1;
  private pmrem: THREE.PMREMGenerator;

  constructor(private canvas: HTMLCanvasElement, onScroll?: (m: ScrollMap) => void) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.environmentIntensity = 0.85;
    this.camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.1, 80);
    this.camera.position.set(0, 0, CAM_Z);
    this.scene.add(this.camera);
    createLightRig(this.camera);

    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    const env = this.pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = env.texture;

    this.api = {
      camera: this.camera,
      scene: this.scene,
      renderer: this.renderer,
      getShoe: (i, detail = 'full') => {
        const key = `${i}-${detail}`;
        let b = this.shoeCache.get(key);
        if (!b) { b = createShoe(SHOES[i], detail); this.shoeCache.set(key, b); }
        return b;
      },
      width: ROOM_H * this.camera.aspect,
      height: ROOM_H,
      raycaster: new THREE.Raycaster(),
      reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      lookFocus: { layer: 0, focus: 0 },
      lineFront: 0,
      pointerDeltaX: 0,
      pointerDeltaY: 0,
      stepJump: 0,
      setBallPick: (i) => useShop.getState().setBallPick(i),
      setPortrait: (id) => useShop.getState().setPortrait(id),
      setStoryIndex: (i) => useShop.getState().setStoryIndex(i),
    };
    useShop.getState().setReducedMotion(this.api.reducedMotion);

    // hero shoe travels with the camera (screen-space straight line)
    this.heroRoot = new THREE.Group();
    this.camera.add(this.heroRoot);
    this.heroShadow = createContactShadow(0.5);
    this.scene.add(this.heroShadow);

    const builders: Room[] = [
      createPickRoom(this.api),
      createLookRoom(this.api),
      createLineRoom(this.api),
      createWalkRoom(this.api),
      createBallRoom(this.api),
      createPortraitsRoom(this.api),
      createStoriesRoom(this.api),
      createNestRoom(this.api),
    ];
    builders.forEach((room, i) => {
      const holder = new THREE.Group();
      holder.position.y = -i * ROOM_H;
      holder.add(room.group);
      this.scene.add(holder);
      this.roomHolders.push(holder);
      this.rooms.push(room);
    });

    this.lenis = new Lenis({ smoothWheel: !this.api.reducedMotion, syncTouch: false, wheelMultiplier: 0.95 });
    gsap.ticker.add(this.tick);
    gsap.ticker.lagSmoothing(0);

    this.bindEvents(onScroll);
    this.start = performance.now() / 1000;
    this.lastFrame = this.start;
    this.resize();
    this.tick(performance.now() / 1000);
  }

  private tick = (timeSec: number) => {
    if (this.disposed) return;
    const t = timeSec - this.start;
    const dt = Math.min(0.05, Math.max(0.001, t - (this.lastFrame - this.start)));
    this.lastFrame = timeSec;
    this.lenis.raf(timeSec * 1000);

    const p = window.scrollY / Math.max(1, window.innerHeight);
    const m = mapScroll(p);
    const camY = -m.cam * ROOM_H;
    this.camera.position.y = camY;
    this.camera.lookAt(0, camY, 0);

    const st = useShop.getState();
    if (st.screen !== m.room) st.setScreen(m.room);
    this.currentScreen = m.room;
    this.api.pointerDeltaX = 0;
    this.api.pointerDeltaY = 0;

    // only draw one or two rooms in view
    for (let i = 0; i < this.rooms.length; i++) {
      const active = Math.abs(m.cam - i) < 1.05;
      this.roomHolders[i].visible = active;
      if (active) this.rooms[i].update(t, dt, m.cam, m.hold, m.trans, m.room === i);
    }

    this.updateHero(t, m, st.chosenShoe);
    this.renderer.render(this.scene, this.camera);
    window.dispatchEvent(new CustomEvent('supershoes:scroll', { detail: m }));
  };

  private updateHero(t: number, m: ScrollMap, index: number) {
    const visible = m.cam <= 2.05;
    this.heroRoot.visible = visible;
    this.heroShadow.visible = visible && m.cam < 2.1;
    if (!visible) return;
    if (index !== this.heroIndex) {
      if (this.heroShoe) this.heroRoot.remove(this.heroShoe.group);
      this.heroShoe = this.api.getShoe(index, 'full');
      this.heroRoot.add(this.heroShoe.group);
      this.heroIndex = index;
    }
    const w = this.api.width;
    const h = this.api.height;
    const s = Math.min(w / 13.5, 1.05);
    const docks = [
      { x: w * 0.14, y: h * 0.03, scale: Math.min(w * 0.48 / 2.5, h * 0.54 / 1.6) * (w < 6 ? 1.05 : 1), rz: -0.13, ry: 0.24 },
      { x: 0, y: -h * 0.06, scale: Math.min(h * 0.72 / 3.5, w * 0.45 / 2.5), rz: 0, ry: -0.18 },
      { x: 0, y: -h * 0.05, scale: Math.min(w * 0.42 / 2.5, h * 0.40 / 1.6), rz: 0, ry: -0.08 },
    ];
    let a: typeof docks[0], b: typeof docks[0], f: number;
    if (m.cam <= 1) {
      a = docks[0]; b = docks[1]; f = smooth(m.cam);
    } else {
      a = docks[1]; b = docks[2]; f = smooth(m.cam - 1);
    }
    const bob = m.cam < 0.9 ? Math.sin(t * 1.1) * 0.06 : 0;
    this.heroRoot.position.set(lerp(a.x, b.x, f), lerp(a.y, b.y, f) + bob, -CAM_Z + 0.9);
    const hero = this.heroShoe!;
    const scale = lerp(a.scale, b.scale, f);
    this.heroRoot.scale.setScalar(scale);
    hero.group.rotation.set(0, lerp(a.ry, b.ry, f) + f * Math.PI * 0.9, lerp(a.rz, b.rz, f));
    const explode = m.cam <= 1 ? smooth(m.cam) : 1 - smooth(m.cam - 1);
    hero.explode(explode);
    // layer focus nudges the highlighted part forward
    if (m.cam > 0.75 && m.cam < 1.25) {
      const { layer, focus } = this.api.lookFocus;
      const push = Math.sin(focus * Math.PI) * 0.28;
      const parts = [hero.parts.upper, hero.parts.sock, hero.parts.footbed, hero.parts.springs, hero.parts.sole];
      parts.forEach((p, i) => { p.position.x = i === layer ? push : 0; });
    } else {
      Object.values(hero.parts).forEach((p) => { p.position.x = 0; });
    }
    this.heroShadow.position.set(this.heroRoot.position.x, -m.cam * h - h * 0.31, -0.6);
    this.heroShadow.scale.setScalar(scale * 0.95);
  }

  private resize = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.api.width = ROOM_H * this.camera.aspect;
    this.api.height = ROOM_H;
    this.rooms.forEach((r) => r.resize());
  };

  private onPointerDown = (e: PointerEvent) => {
    if ((e.target as HTMLElement)?.closest('button, a, input, .ui-layer')) return;
    this.pointerDown = true;
    this.pointerStartX = e.clientX;
    this.pointerStartY = e.clientY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.swipeUsed = false;
    this.canvas.setPointerCapture(e.pointerId);
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.pointerDown) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.api.pointerDeltaX += dx;
    this.api.pointerDeltaY += dy;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    const nx = e.clientX / window.innerWidth;
    const ny = e.clientY / window.innerHeight;
    if (Math.abs(e.clientX - this.pointerStartX) > 24) this.swipeUsed = true;
    const room = this.rooms[this.currentScreen];
    if (room?.pointerMove) room.pointerMove(nx, ny, true);
  };

  private onPointerUp = (e: PointerEvent) => {
    if (!this.pointerDown) return;
    this.pointerDown = false;
    const nx = e.clientX / window.innerWidth;
    const ny = e.clientY / window.innerHeight;
    const room = this.rooms[this.currentScreen];
    if (this.currentScreen === 0 && Math.abs(e.clientX - this.pointerStartX) > 48 && Math.abs(e.clientX - this.pointerStartX) > Math.abs(e.clientY - this.pointerStartY)) {
      const st = useShop.getState();
      st.setActiveShoe(st.activeShoe + (e.clientX < this.pointerStartX ? 1 : -1));
    } else {
      room?.pointerDown?.(nx, ny, mapScroll(window.scrollY / window.innerHeight).cam);
    }
    room?.pointerUp?.();
  };

  private onKey = (e: KeyboardEvent) => {
    if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
    const st = useShop.getState();
    if (this.currentScreen === 0 && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      st.setActiveShoe(st.activeShoe + (e.key === 'ArrowRight' ? 1 : -1));
      return;
    }
    if (this.currentScreen === 2 && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      this.rooms[2].pointerMove?.((e.key === 'ArrowRight' ? -0.06 : 0.06), 0, true);
      return;
    }
    const map: Record<string, number> = { '1': 0, '2': 1, '3': 2, '4': 3, '5': 4, '6': 5, '7': 6, '8': 7 };
    if (map[e.key] !== undefined) scrollToScreen(map[e.key], this.lenis);
    if (e.key === 'Escape') {
      st.setBagOpen(false);
      st.setPortrait(null);
      st.setBallPick(null);
      st.setStoryBack(false);
    }
  };

  private bindEvents(_onScroll?: (m: ScrollMap) => void) {
    window.addEventListener('resize', this.resize);
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('keydown', this.onKey);
  }

  dispose() {
    this.disposed = true;
    gsap.ticker.remove(this.tick);
    this.lenis.destroy();
    window.removeEventListener('resize', this.resize);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('keydown', this.onKey);
    this.rooms.forEach((r) => r.dispose?.());
    this.shoeCache.forEach((s) => s.dispose());
    this.pmrem.dispose();
    this.renderer.dispose();
  }

  goTo(i: number) { scrollToScreen(i, this.lenis); }
}
