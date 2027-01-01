import * as THREE from 'three';
import { SHOES, formatCOP, LAYERS } from '@/data/shoes';
import { useShop } from '@/store/useShop';
import type { StageAPI, Room } from '@/lib/types';
import {
  ROOM_H, createBackdrop, createBigWord, createPlate, worldHeightAt,
  createContactShadow, createPhotoPlane, clamp, lerp, smooth,
} from '@/lib/stageUtils';

function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (amt >= 0) { r += (255 - r) * amt; g += (255 - g) * amt; b += (255 - b) * amt; }
  else { r *= 1 + amt; g *= 1 + amt; b *= 1 + amt; }
  return `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
}
function rgba(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
let ditherTile: HTMLCanvasElement | null = null;
function drawSunDisc(ctx: CanvasRenderingContext2D, color: string, r: number, alpha: number) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const halo = ctx.createRadialGradient(0, 0, r * 0.55, 0, 0, r * 1.9);
  halo.addColorStop(0, rgba(color, 0.5));
  halo.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(0, 0, r * 1.9, 0, Math.PI * 2); ctx.fill();
  const disc = ctx.createRadialGradient(0, 0, r * 0.05, 0, 0, r);
  disc.addColorStop(0, shade(color, 0.28));
  disc.addColorStop(0.72, color);
  disc.addColorStop(1, shade(color, -0.1));
  ctx.fillStyle = disc;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

/** Painted hero backdrop (high-res canvas): room gradient, glowing sun, wet-floor reflection. */
function drawHeroBackground(
  ctx: CanvasRenderingContext2D, w: number, h: number,
  room: string, from: string, to: string, burn: number,
) {
  const hy = h * 0.7;
  const wall = ctx.createLinearGradient(0, 0, 0, hy);
  wall.addColorStop(0, shade(room, 0.1));
  wall.addColorStop(0.75, room);
  wall.addColorStop(1, shade(room, -0.22));
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, w, hy + 1);

  // portrait: keep the sun up-right behind the shoe so the headline stays on the dark wall
  const portrait = w / h < 1;
  const cx = w * (portrait ? 0.8 : 0.63), cy = h * (portrait ? 0.3 : 0.4), r = h * (portrait ? 0.19 : 0.34);
  ctx.save();
  ctx.translate(cx, cy);
  if (burn < 1) {
    drawSunDisc(ctx, from, r, 1);
    ctx.save();
    ctx.beginPath(); ctx.arc(0, 0, r * burn * 1.05, 0, Math.PI * 2); ctx.clip();
    drawSunDisc(ctx, to, r, 1);
    ctx.restore();
  } else {
    drawSunDisc(ctx, to, r, 1);
  }
  ctx.restore();

  // wet floor
  const floorG = ctx.createLinearGradient(0, hy, 0, h);
  floorG.addColorStop(0, shade(room, 0.14));
  floorG.addColorStop(1, shade(room, -0.55));
  ctx.fillStyle = floorG;
  ctx.fillRect(0, hy, w, h - hy);

  ctx.save();
  ctx.beginPath(); ctx.rect(0, hy, w, h - hy); ctx.clip();
  ctx.globalAlpha = 0.5;
  ctx.translate(cx, hy);
  ctx.scale(1, 0.38);
  ctx.translate(-cx, -cy);
  drawSunDisc(ctx, to, r, 1);
  ctx.restore();

  const rand = seeded(7);
  ctx.save();
  ctx.shadowColor = rgba(to, 0.55);
  ctx.shadowBlur = 7;
  for (let i = 0; i < 80; i++) {
    const x = cx + (rand() + rand() - 1) * r * 1.15;
    const len = h * (0.06 + rand() * 0.2);
    ctx.fillStyle = rgba(to, 0.05 + rand() * 0.13);
    ctx.fillRect(x, hy, 1 + rand() * 2.2, len);
  }
  ctx.restore();

  const fade = ctx.createLinearGradient(0, hy, 0, h);
  fade.addColorStop(0, rgba(room, 0));
  fade.addColorStop(1, rgba(room, 0.92));
  ctx.fillStyle = fade;
  ctx.fillRect(0, hy, w, h - hy);
  ctx.fillStyle = rgba(to, 0.3);
  ctx.fillRect(0, hy - 1, w, 2);

  // dither tile to kill banding in the gradients
  if (!ditherTile) {
    ditherTile = document.createElement('canvas');
    ditherTile.width = ditherTile.height = 256;
    const dctx = ditherTile.getContext('2d')!;
    const img = dctx.createImageData(256, 256);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = 118 + Math.floor(Math.random() * 20) - 10;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    dctx.putImageData(img, 0, 0);
  }
  ctx.save();
  ctx.globalAlpha = 0.045;
  ctx.globalCompositeOperation = 'overlay';
  ctx.fillStyle = ctx.createPattern(ditherTile, 'repeat')!;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  const vig = ctx.createRadialGradient(w / 2, h / 2, h * 0.45, w / 2, h / 2, h * 0.95);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);
}

/** Room 0 — Elige: dark room, glowing sun, wet floor. The shoe is the camera-attached hero. */
export function createPickRoom(api: StageAPI): Room {
  const group = new THREE.Group();
  const bg = createBackdrop(SHOES[0].palette.room);
  const canvas = document.createElement('canvas');
  canvas.width = 1600;
  canvas.height = 900;
  const ctx = canvas.getContext('2d')!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: tex, depthWrite: false }),
  );
  mesh.position.z = -2.9;
  mesh.renderOrder = -9;
  group.add(bg.mesh, mesh);

  let lastShoe = -1;
  let burn = 1;
  let prevColor = SHOES[0].palette.sun;
  let lastKey = '';

  const resize = () => {
    const aspect = api.width / api.height;
    const visH = worldHeightAt(-2.9);
    mesh.scale.set(visH * aspect * 1.04, visH * 1.04, 1);
    const ch = Math.round(Math.min(2600, Math.max(700, 1600 / aspect)));
    if (canvas.height !== ch) { canvas.height = ch; lastKey = ''; }
  };
  resize();

  return {
    group,
    resize,
    dispose: () => { tex.dispose(); mesh.material.dispose(); mesh.geometry.dispose(); },
    update: (_t, dt, _cam, _hold, _trans, _active) => {
      const idx = useShop.getState().activeShoe;
      const shoe = SHOES[idx];
      if (idx !== lastShoe) {
        if (lastShoe >= 0) prevColor = SHOES[lastShoe].palette.sun;
        burn = 0;
        lastShoe = idx;
      }
      burn = Math.min(1, burn + dt * 2.2);
      bg.material.color.set(shoe.palette.room);
      const key = `${idx}-${canvas.width}x${canvas.height}-${burn < 1 ? 'anim' : 'done'}`;
      if (burn < 1 || key !== lastKey) {
        drawHeroBackground(ctx, canvas.width, canvas.height, shoe.palette.room, prevColor, shoe.palette.sun, smooth(burn));
        tex.needsUpdate = true;
        lastKey = key;
      }
    },
  };
}

/** Room 1 — Mira: white studio, named plate. Hero shoe explodes into five layers above it. */
export function createLookRoom(api: StageAPI): Room {
  const group = new THREE.Group();
  const bg = createBackdrop('#ffffff');
  group.add(bg.mesh);
  let plate: { group: THREE.Group; dispose: () => void } | null = null;
  let plateShoe = -1;
  const shadow = createContactShadow(0.55);
  group.add(shadow);
  const plateOff = () => (api.width < 6 ? -0.345 : -0.38) * ROOM_H;

  const resize = () => {
    const s = Math.min(api.width / 13.5, 1.05);
    shadow.scale.setScalar(s);
    shadow.position.set(0, plateOff(), -0.6);
    if (plate) plate.group.scale.setScalar(s * 1.08);
  };

  return {
    group,
    resize,
    update: (_t, _dt, cam, hold, _trans, active) => {
      if (!active && Math.abs(cam - 1) > 1.2) return;
      const idx = useShop.getState().chosenShoe;
      if (idx !== plateShoe) {
        if (plate) { group.remove(plate.group); plate.dispose(); }
        plate = createPlate(SHOES[idx]);
        group.add(plate.group);
        plateShoe = idx;
        resize();
      }
      const s = Math.min(api.width / 13.5, 1.05);
      plate!.group.position.set(0, plateOff(), -0.35);
      plate!.group.scale.setScalar(s * 1.08);
      // layer focus based on hold progress
      const layer = clamp(Math.floor(hold * LAYERS.length), 0, LAYERS.length - 1);
      const focus = smooth((hold * LAYERS.length) % 1);
      api.lookFocus = { layer, focus };
    },
    dispose: () => plate?.dispose(),
  };
}

/** Room 2 — Fila: 13 shoes on a bent rail, huge name, self-folding box. */
export function createLineRoom(api: StageAPI): Room {
  const group = new THREE.Group();
  const bg = createBackdrop('#ffffff');
  const big = createBigWord(SHOES[0].name.toUpperCase(), SHOES[0].palette.headline, api.width * 1.2, (api.width * 1.2) / 2.6, -2.4);
  group.add(bg.mesh, big.mesh);

  // bent rail
  const railPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 40; i++) {
    const u = i / 40;
    const x = lerp(-api.width * 0.72, api.width * 0.72, u);
    const y = -0.55 - Math.sin(u * Math.PI) * 0.38 - Math.pow((u - 0.5) * 2, 2) * 0.7;
    railPts.push(new THREE.Vector3(x, y, -0.4));
  }
  const railCurve = new THREE.CatmullRomCurve3(railPts);
  const railGeo = new THREE.TubeGeometry(railCurve, 80, 0.032, 8, false);
  const railMat = new THREE.MeshStandardMaterial({ color: '#17120f', roughness: 0.35, metalness: 0.5 });
  const rail = new THREE.Mesh(railGeo, railMat);
  group.add(rail);

  const carriers = SHOES.map((shoe, i) => {
    const c = new THREE.Group();
    const plate = createPlate(shoe);
    const build = createPhotoPlane(shoe.cutPhoto, 2.6, 1.95);
    build.position.y = 0.42;
    c.userData.carrierIndex = i;
    c.add(plate.group, build);
    group.add(c);
    return { c, build, plate, index: i, hop: 0, lastFront: false };
  });

  // packing box (4 hinged walls + lid + tissue)
  const boxGroup = new THREE.Group();
  boxGroup.visible = false;
  const boxWalls: THREE.Group[] = [];
  const boxMat = new THREE.MeshStandardMaterial({ color: SHOES[0].palette.main, roughness: 0.6, side: THREE.DoubleSide });
  const tissueMat = new THREE.MeshStandardMaterial({ color: '#f7f3ea', roughness: 0.95, side: THREE.DoubleSide });
  const baseGeo = new THREE.PlaneGeometry(3.1, 1.45);
  const base = new THREE.Mesh(baseGeo, boxMat);
  base.rotation.x = -Math.PI / 2;
  const longGeo = new THREE.PlaneGeometry(3.1, 1.05);
  const shortGeo = new THREE.PlaneGeometry(1.45, 1.05);
  for (let k = 0; k < 4; k++) {
    const hinge = new THREE.Group();
    const wall = new THREE.Mesh(k % 2 === 0 ? longGeo : shortGeo, boxMat);
    wall.position.y = k % 2 === 0 ? 0.525 : 0.525;
    hinge.add(wall);
    boxGroup.add(hinge);
    boxWalls.push(hinge);
  }
  const lidGeo = new THREE.PlaneGeometry(3.1, 1.45);
  const lid = new THREE.Mesh(lidGeo, boxMat);
  const tissue = new THREE.Mesh(baseGeo, tissueMat);
  boxGroup.add(lid, tissue);
  group.add(boxGroup);

  let railPos = 0; // continuous index at front
  let target = 0;
  let bump = 0;
  let packStart = -10;
  let lastPack = 0;
  let frontShoe = 0;
  let frontScale = 1;

  const resize = () => {
    const geoW = (big.mesh.geometry as THREE.PlaneGeometry).parameters.width;
    const visW = worldHeightAt(-2.4) * (api.width / ROOM_H);
    const s = (visW * 1.12) / geoW;
    big.mesh.scale.set(s, s, 1);
    big.mesh.position.y = ROOM_H * 0.05;
  };
  resize();

  const setTarget = (i: number) => {
    const n = ((i % SHOES.length) + SHOES.length) % SHOES.length;
    if (n !== target) {
      target = n;
      bump = 1;
    }
  };

  return {
    group,
    resize,
    pointerDown: (nx) => {
      // drag on the rail changes the front shoe
      api.lineDragStart = nx;
      api.lineDragBase = target;
    },
    pointerMove: (nx, down) => {
      if (!down || api.lineDragStart === undefined) return;
      const delta = (nx - api.lineDragStart) * 14;
      const next = Math.round(api.lineDragBase! - delta);
      setTarget(next);
      useShop.getState().setLineTarget(next);
    },
    pointerUp: (nx, ny) => {
      // Tap (not drag) on a shoe or its plate brings it to the front.
      // Raycast alone fails here: the front shoe's transparent photo plane
      // covers its neighbours, so we pick the carrier whose projected
      // centre (shoe + plate) is nearest the tap instead.
      if (api.lineDragStart === undefined) return;
      const moved = Math.abs(nx - api.lineDragStart);
      api.lineDragStart = undefined;
      if (moved > 0.012) return;
      api.scene.updateMatrixWorld(true);
      const tapX = nx * window.innerWidth;
      const tapY = ny * window.innerHeight;
      const v = new THREE.Vector3();
      let best = -1;
      let bestDx = Infinity;
      carriers.forEach((item, i) => {
        item.c.getWorldPosition(v);
        v.y += 0.42 * item.c.scale.y;
        v.project(api.camera);
        const sx = (v.x * 0.5 + 0.5) * window.innerWidth;
        const sy = (-v.y * 0.5 + 0.5) * window.innerHeight;
        const dx = Math.abs(sx - tapX);
        const dy = Math.abs(sy - tapY);
        if (dx < bestDx && dy < window.innerHeight * 0.3) {
          bestDx = dx;
          best = i;
        }
      });
      if (best >= 0 && bestDx < window.innerWidth * 0.09) {
        setTarget(best);
        useShop.getState().setLineTarget(best);
      }
    },
    update: (t, dt, cam, _hold, _trans, active) => {
      if (!active && Math.abs(cam - 2) > 1.2) return;
      const st = useShop.getState();
      if (st.lineTarget !== target) setTarget(st.lineTarget);
      if (st.packing !== lastPack) {
        lastPack = st.packing;
        packStart = t;
      }
      const index = Math.round(target);
      const shoe = SHOES[index];
      big.setWord(shoe.name.toUpperCase(), shoe.palette.headline);
      frontShoe = index;

      // spring towards target, plus landing bump
      railPos = lerp(railPos, target, Math.min(1, dt * 5.5));
      bump = Math.max(0, bump - dt * 2.6);
      const baseScale = api.width < 6 ? 0.42 : Math.min(api.width / 13.5, 1.05);

      carriers.forEach((item, i) => {
        const u = clamp(0.5 + (i - railPos) * 0.072, 0, 1);
        const p = railCurve.getPoint(u);
        const isFront = i === index;
        const hop = isFront ? Math.sin(clamp(bump, 0, 1) * Math.PI) * 0.42 : 0;
        const shake = Math.sin(t * 6 - Math.abs(i - index) * 0.8) * bump * 0.07;
        item.c.position.set(p.x, p.y + 0.42 + hop + shake, p.z + (isFront ? 0.45 : 0));
        item.c.rotation.y = isFront ? bump * Math.PI * 2 : 0;
        const s = baseScale * (isFront ? 1.32 : 0.66);
        item.c.scale.setScalar(s);
        item.plate.group.visible = true;
      });

      // packing timeline
      const packT = t - packStart;
      if (packT >= 0 && packT < 3.1) {
        boxGroup.visible = true;
        boxGroup.position.set(0, -ROOM_H * 0.12, 1.3);
        boxGroup.scale.setScalar(baseScale * 1.15);
        boxMat.color.set(SHOES[st.packingShoe].palette.main);
        const p = clamp(packT / 2.5, 0, 1);
        const fold = smooth(clamp(p / 0.35, 0, 1));
        boxWalls.forEach((h, k) => {
          if (k < 2) {
            h.position.set(0, 0, k === 0 ? -0.725 : 0.725);
            h.rotation.x = (k === 0 ? -1 : 1) * (1 - fold) * Math.PI / 2;
          } else {
            h.position.set(k === 2 ? -1.55 : 1.55, 0, 0);
            h.rotation.y = Math.PI / 2;
            h.rotation.z = (k === 2 ? 1 : -1) * (1 - fold) * Math.PI / 2;
          }
        });
        lid.position.set(0, 1.05 + (1 - smooth(clamp((p - 0.7) / 0.3, 0, 1))) * 0.6, 0);
        lid.rotation.x = (1 - smooth(clamp((p - 0.7) / 0.3, 0, 1))) * -0.7;
        tissue.position.set(0, 0.02, 0);
        tissue.visible = p > 0.25 && p < 0.8;
        if (p > 0.85) {
          const fly = smooth((p - 0.85) / 0.15);
          boxGroup.position.x = lerp(0, api.width * 0.48, fly);
          boxGroup.position.y = lerp(-ROOM_H * 0.12, ROOM_H * 0.46, fly);
          boxGroup.position.z = lerp(1.3, 5.5, fly);
          boxGroup.scale.setScalar(baseScale * lerp(1.15, 0.22, fly));
        }
      } else {
        boxGroup.visible = false;
      }

      api.lineFront = frontShoe;
      useShop.getState().setLineFront(frontShoe);
    },
    dispose: () => {
      carriers.forEach((c) => {
        const m = c.build.material as THREE.MeshBasicMaterial;
        m.map?.dispose(); m.dispose(); c.build.geometry.dispose(); c.plate.dispose();
      });
      railGeo.dispose(); railMat.dispose(); big.dispose();
      boxMat.dispose(); tissueMat.dispose(); baseGeo.dispose(); longGeo.dispose(); shortGeo.dispose(); lidGeo.dispose();
    },
  };
}
