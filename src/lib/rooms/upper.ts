import * as THREE from 'three';
import { SHOES, formatCOP, LAYERS } from '@/data/shoes';
import { useShop } from '@/store/useShop';
import type { StageAPI, Room } from '@/lib/types';
import {
  ROOM_H, createBackdrop, createBigWord, createPlate, createSun, createWetFloor,
  createContactShadow, createPhotoPlane, clamp, lerp, smooth,
} from '@/lib/stageUtils';

/** Room 0 — Elige: dark room, glowing sun, wet floor. The shoe is the camera-attached hero. */
export function createPickRoom(api: StageAPI): Room {
  const group = new THREE.Group();
  const bg = createBackdrop(SHOES[0].palette.room);
  const sun = createSun();
  const floor = createWetFloor();
  group.add(bg.mesh, sun.mesh, floor.mesh);

  let lastShoe = -1;
  let burn = 1;
  let prevColor = SHOES[0].palette.sun;

  const resize = () => {
    const w = api.width;
    sun.mesh.scale.setScalar(Math.min(w / 13.5, 1.1));
    sun.mesh.position.set(w * 0.14, ROOM_H * 0.04, -1.6);
    floor.mesh.scale.set(w * 1.4, ROOM_H * 0.34, 1);
    floor.mesh.position.set(0, -ROOM_H * 0.33, -1.1);
  };
  resize();

  return {
    group,
    resize,
    update: (t, dt, _cam, _hold, _trans, active) => {
      const idx = useShop.getState().activeShoe;
      const shoe = SHOES[idx];
      if (idx !== lastShoe) {
        if (lastShoe >= 0) prevColor = SHOES[lastShoe].palette.sun;
        burn = 0;
        lastShoe = idx;
      }
      burn = Math.min(1, burn + dt * 2.4);
      bg.material.color.set(shoe.palette.room);
      sun.setColors(prevColor, shoe.palette.sun, smooth(burn));
      floor.material.uniforms.uColor.value.set(shoe.palette.sun);
      floor.material.uniforms.uRoom.value.set(shoe.palette.room);
      floor.material.uniforms.uTime.value = t;
      if (active) floor.material.uniforms.uBlock.value = 0.16;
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

  const resize = () => {
    const s = Math.min(api.width / 13.5, 1.05);
    shadow.scale.setScalar(s);
    shadow.position.set(0, -ROOM_H * 0.32, -0.6);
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
      plate!.group.position.set(0, -ROOM_H * 0.32, -0.35);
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
  const big = createBigWord(SHOES[0].name.toUpperCase(), SHOES[0].palette.headline, api.width * 1.2, ROOM_H * 0.86, -2.4);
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
    build.position.y = 0.95;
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
    const w = api.width;
    big.mesh.scale.set(w / 13.5, 1, 1);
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
      const baseScale = Math.min(api.width / 13.5, 1.05);

      carriers.forEach((item, i) => {
        const u = clamp(0.5 + (i - railPos) * 0.072, -0.15, 1.15);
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
