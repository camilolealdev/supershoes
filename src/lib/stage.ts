import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import gsap from 'gsap';
import Lenis from 'lenis';
import { SHOES, SCREENS, LAYERS, partCutPhoto } from '@/data/shoes';
import { useShop } from '@/store/useShop';
import {
  CAM_Z, FOV, ROOM_H, createLightRig, createContactShadow, createPhotoPlane, lerp, smooth, clamp,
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

/** Lock/unlock page scroll while a modal card (Retratos/Bola/bolso) is open,
 *  so the card keeps its own scrolling and never scrolls away underneath. */
export function setScrollLocked(locked: boolean): void {
  const lenis = (window as unknown as { __supershoesLenis?: Lenis }).__supershoesLenis;
  if (lenis) {
    if (locked) lenis.stop(); else lenis.start();
  }
  document.documentElement.classList.toggle('ui-scroll-locked', locked);
}

export function scrollToScreen(i: number, lenis?: Lenis | null): void {
  const target = STARTS[clamp(i, 0, SCREENS.length - 1)] * window.innerHeight;
  const active = lenis ?? (window as unknown as { __supershoesLenis?: Lenis }).__supershoesLenis;
  // navigating away closes any open ficha and releases the scroll lock
  const st = useShop.getState();
  if (st.portrait !== null) st.setPortrait(null);
  if (st.ballPick !== null) st.setBallPick(null);
  if (active) { active.start(); active.scrollTo(target, { duration: 1.15 }); }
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
  private heroPhoto: THREE.Mesh | null = null;
  private layerRoot: THREE.Group;
  private layerPhotos: THREE.Mesh[] = [];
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
    this.scene.background = new THREE.Color('#efe9df');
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

    // real product photo travels with the camera (screen-space straight line)
    this.heroRoot = new THREE.Group();
    this.camera.add(this.heroRoot);
    this.heroShadow = createContactShadow(0.5);
    this.scene.add(this.heroShadow);
    this.layerRoot = new THREE.Group();
    this.camera.add(this.layerRoot);
    this.layerPhotos = LAYERS.map((l) => {
      const p = createPhotoPlane(partCutPhoto(SHOES[0].id, l.key), 2.1, 1.58);
      this.layerRoot.add(p);
      return p;
    });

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
    (window as unknown as { __supershoesLenis?: Lenis }).__supershoesLenis = this.lenis;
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

    // only draw one or two rooms in view; at rest (integer cam) neighbours
    // are fully hidden so no strip of the next/previous room bleeds in
    for (let i = 0; i < this.rooms.length; i++) {
      const active = Math.abs(m.cam - i) < 1.0;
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
    this.heroShadow.visible = visible && m.cam < 0.6;
    this.layerRoot.visible = m.cam > 0.45 && m.cam < 1.55;
    if (!visible && !this.layerRoot.visible) return;
    if (index !== this.heroIndex) {
      if (this.heroPhoto) {
        this.heroRoot.remove(this.heroPhoto);
        (this.heroPhoto.material as THREE.MeshBasicMaterial).map?.dispose();
        (this.heroPhoto.material as THREE.MeshBasicMaterial).dispose();
        this.heroPhoto.geometry.dispose();
      }
      this.heroPhoto = createPhotoPlane(SHOES[index].cutPhoto, 1, 0.75);
      this.heroRoot.add(this.heroPhoto);
      this.heroIndex = index;
      // reload Mira layer photos tinted for the newly chosen shoe
      const loader = new THREE.TextureLoader();
      this.layerPhotos.forEach((p, i) => {
        const mat = p.material as THREE.MeshBasicMaterial;
        const old = mat.map;
        loader.load(partCutPhoto(SHOES[index].id, LAYERS[i].key), (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          mat.map = tex;
          mat.needsUpdate = true;
          old?.dispose();
        });
      });
    }
    const w = this.api.width;
    const h = this.api.height;
    const pickW = Math.min(w * 0.72, h * 0.94);
    const lineW = Math.min(w * 0.54, h * 0.74);
    const f = m.cam <= 1 ? smooth(m.cam) : smooth(m.cam - 1);
    const a = m.cam <= 1 ? { x: w * 0.19, y: w / h < 1 ? -h * 0.1 : h * 0.03, pw: pickW } : { x: 0, y: -h * 0.04, pw: pickW * 0.55 };
    const b = m.cam <= 1 ? { x: 0, y: -h * 0.04, pw: pickW * 0.55 } : { x: 0, y: -h * 0.05, pw: lineW };
    const bob = m.cam < 0.9 ? Math.sin(t * 1.1) * 0.05 : 0;
    this.heroRoot.position.set(lerp(a.x, b.x, f), lerp(a.y, b.y, f) + bob, -CAM_Z + 0.9);
    const pw = lerp(a.pw, b.pw, f);
    this.heroRoot.scale.set(pw, pw, 1);
    const photoMat = this.heroPhoto!.material as THREE.MeshBasicMaterial;
    const heroAlpha = m.cam <= 1
      ? 1 - smooth((m.cam - 0.42) / 0.38)
      : 1 - smooth((m.cam - 1.5) / 0.45);
    photoMat.opacity = clamp(heroAlpha, 0, 1);
    this.heroPhoto!.rotation.z = lerp(-0.05, 0, f);

    // five real part photos spread apart in Mira, following the scroll
    const explode = m.cam <= 1 ? smooth((m.cam - 0.55) / 0.45) : 1 - smooth((m.cam - 1.05) / 0.45);
    const layerAlpha = m.cam <= 1
      ? smooth((m.cam - 0.5) / 0.4)
      : 1 - smooth((m.cam - 1.05) / 0.4);
    const layerY = [0.24, 0.125, 0.01, -0.105, -0.22];
    // specific per-shoe slices are already side-profile horizontal, toe right
    const { layer, focus } = this.api.lookFocus;
    this.layerPhotos.forEach((p, i) => {
      const mat = p.material as THREE.MeshBasicMaterial;
      mat.opacity = clamp(layerAlpha, 0, 1);
      const lw = Math.min(w * 0.24, h * 0.3) * (i === layer ? 1 + Math.sin(focus * Math.PI) * 0.08 : 1);
      const asp = (p.userData.imgAspect as number) || 1.33;
      const dh = Math.min(0.98, lw / asp);
      p.scale.set((dh * asp) / 2.1, dh / 1.58, 1);
      p.position.set(i === layer ? Math.sin(focus * Math.PI) * 0.22 : 0, layerY[i] * h * explode + h * 0.03 * (1 - explode), -CAM_Z + 1.15);
    });

    this.heroShadow.position.set(this.heroRoot.position.x, -m.cam * h - h * 0.31, -0.6);
    this.heroShadow.scale.setScalar(pw * 0.55);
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
    const nx = e.clientX / window.innerWidth;
    const ny = e.clientY / window.innerHeight;
    this.rooms[this.currentScreen]?.pointerDown?.(nx, ny, mapScroll(window.scrollY / window.innerHeight).cam);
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
    }
    room?.pointerUp?.(nx, ny);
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
    delete (window as unknown as { __supershoesLenis?: Lenis }).__supershoesLenis;
    this.lenis.destroy();
    window.removeEventListener('resize', this.resize);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('keydown', this.onKey);
    this.rooms.forEach((r) => r.dispose?.());
    this.layerPhotos.forEach((p) => {
      (p.material as THREE.MeshBasicMaterial).map?.dispose();
      (p.material as THREE.MeshBasicMaterial).dispose();
      p.geometry.dispose();
    });
    this.pmrem.dispose();
    this.renderer.dispose();
  }

  goTo(i: number) { scrollToScreen(i, this.lenis); }
}
