import * as THREE from 'three';
import { formatCOP, type Shoe } from '@/data/shoes';

export const CAM_Z = 11;
export const FOV = 38;
export const ROOM_H = 2 * CAM_Z * Math.tan((FOV * Math.PI) / 360); // exact 1 viewport at z=0

export function worldWidth(aspect: number): number {
  return ROOM_H * aspect;
}

export function worldHeightAt(z: number): number {
  return 2 * (CAM_Z - z) * Math.tan((FOV * Math.PI) / 360);
}

export function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

export function canvasTexture(c: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Full-viewport background plane for a room (placed at z = -3). */
export function createBackdrop(color: string, z = -3): {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
} {
  const material = new THREE.MeshBasicMaterial({ color, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  // 6% oversize so no black hairline ever shows during room transitions
  mesh.scale.set(worldHeightAt(z) * 3, worldHeightAt(z) * 1.06, 1);
  mesh.position.z = z;
  mesh.renderOrder = -10;
  return { mesh, material };
}

let shadowTex: THREE.CanvasTexture | null = null;
export function getShadowTexture(): THREE.CanvasTexture {
  if (shadowTex) return shadowTex;
  const [c, ctx] = makeCanvas(256, 256);
  const g = ctx.createRadialGradient(128, 128, 8, 128, 128, 124);
  g.addColorStop(0, 'rgba(23,18,15,0.42)');
  g.addColorStop(0.45, 'rgba(23,18,15,0.18)');
  g.addColorStop(1, 'rgba(23,18,15,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  shadowTex = canvasTexture(c);
  return shadowTex;
}

export function createContactShadow(opacity = 0.8): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    map: getShadowTexture(), transparent: true, opacity, depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.6), mat);
  mesh.rotation.x = -Math.PI * 0.47;
  return mesh;
}

/** Round plate with repeated shoe name + COP price around the rim. */
export function createPlate(shoe: Shoe): { group: THREE.Group; dispose: () => void } {
  const group = new THREE.Group();
  const [c, ctx] = makeCanvas(1024, 128);
  ctx.fillStyle = shoe.palette.plate;
  ctx.fillRect(0, 0, 1024, 128);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = '700 44px Arial, sans-serif';
  ctx.textBaseline = 'middle';
  const label = `${shoe.name.toUpperCase()}   ${formatCOP(shoe.price)}   `;
  for (let x = 10; x < 1024; x += 380) ctx.fillText(label, x, 66);
  const tex = canvasTexture(c);
  const rimGeo = new THREE.CylinderGeometry(1.62, 1.66, 0.14, 64, 1, true);
  const rimMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, side: THREE.DoubleSide });
  const rim = new THREE.Mesh(rimGeo, rimMat);
  rim.position.y = -0.07;
  const topGeo = new THREE.CircleGeometry(1.62, 64);
  const topMat = new THREE.MeshStandardMaterial({ color: shoe.palette.plate, roughness: 0.45 });
  const top = new THREE.Mesh(topGeo, topMat);
  top.rotation.x = -Math.PI / 2;
  top.position.y = 0.002;
  const bottomGeo = new THREE.CircleGeometry(1.66, 64);
  const bottom = new THREE.Mesh(bottomGeo, topMat);
  bottom.rotation.x = Math.PI / 2;
  bottom.position.y = -0.14;
  group.add(rim, top, bottom);
  return {
    group,
    dispose: () => { tex.dispose(); rimGeo.dispose(); rimMat.dispose(); topGeo.dispose(); topMat.dispose(); bottomGeo.dispose(); },
  };
}

/** Huge name behind the shoes, rendered to a plane in the room. */
export function createBigWord(
  text: string,
  color: string,
  width: number,
  height: number,
  z = -2.4,
): { mesh: THREE.Mesh; setWord: (text: string, color: string) => void; dispose: () => void } {
  const [c, ctx] = makeCanvas(2048, 512);
  const tex = canvasTexture(c);
  const geo = new THREE.PlaneGeometry(width, height);
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.z = z;
  const setWord = (word: string, col: string) => {
    ctx.clearRect(0, 0, 2048, 512);
    ctx.font = '900 400px "Anton", "Arial Narrow", Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(23,18,15,0.07)';
    ctx.fillText(word, 1030, 272);
    ctx.fillStyle = col;
    ctx.fillText(word, 1020, 262);
    tex.needsUpdate = true;
  };
  setWord(text, color);
  return {
    mesh,
    setWord,
    dispose: () => { tex.dispose(); geo.dispose(); mat.dispose(); },
  };
}

/** Unlit photo cutout plane so the product looks exactly like its real photograph. */
export function createPhotoPlane(url: string, w = 1, h = 0.75): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(w, h);
  const mat = new THREE.MeshBasicMaterial({
    transparent: true,
    alphaTest: 0.02,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 4;
  mesh.visible = false;
  new THREE.TextureLoader().load(url, (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    mat.map = tex;
    mat.needsUpdate = true;
    const img = tex.image as HTMLImageElement;
    if (img?.width && img?.height) mesh.userData.imgAspect = img.width / img.height;
    mesh.visible = true;
  });
  return mesh;
}

/** Lightweight studio light rig attached to the camera. */
export function createLightRig(camera: THREE.PerspectiveCamera): THREE.Group {
  const rig = new THREE.Group();
  const key = new THREE.DirectionalLight(0xfff6ea, 2.9);
  key.position.set(4.5, 7, 10);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -9;
  key.shadow.camera.right = 9;
  key.shadow.camera.top = 7;
  key.shadow.camera.bottom = -7;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 32;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  const target = new THREE.Object3D();
  target.position.set(0, 0, -11);
  rig.add(target);
  key.target = target;
  const fill = new THREE.DirectionalLight(0xdfe8ff, 0.85);
  fill.position.set(-6, 2, 6);
  const rim = new THREE.DirectionalLight(0xffffff, 0.9);
  rim.position.set(1, -2, -8);
  rig.add(key, fill, rim, new THREE.AmbientLight(0xffffff, 0.42));
  camera.add(rig);
  return rig;
}

export function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}
export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
export function smooth(t: number): number {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}
