import * as THREE from 'three';
import { SHOES, STORIES, PORTRAIT_IDS, birdPhoto } from '@/data/shoes';
import { useShop } from '@/store/useShop';
import type { StageAPI, Room } from '@/lib/types';
import {
  ROOM_H, createBackdrop, createContactShadow, createBigWord, makeCanvas, canvasTexture,
  createPhotoPlane, worldHeightAt, clamp, lerp, smooth,
} from '@/lib/stageUtils';

/** Room 3 — Camina: a pair walks by itself in whole steps, painting the letters. */
export function createWalkRoom(api: StageAPI): Room {
  const group = new THREE.Group();
  const bg = createBackdrop('#ffffff');
  group.add(bg.mesh);

  const word = createBigWord('CAMINA', '#e7e5e1', api.width * 1.35, (api.width * 1.35) / 4.3, -2.4);
  word.mesh.position.y = ROOM_H * 0.05;
  const paintMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uMap: { value: null }, uPaint: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `
      varying vec2 vUv; uniform sampler2D uMap; uniform float uPaint;
      void main(){
        vec4 c = texture2D(uMap, vUv);
        if (vUv.x > uPaint) discard;
        gl_FragColor = c;
      }
    `,
  });
  const paintWord = createBigWord('CAMINA', SHOES[0].palette.main, api.width * 1.35, (api.width * 1.35) / 4.3, -2.38);
  paintWord.mesh.position.y = ROOM_H * 0.05;
  paintMat.uniforms.uMap.value = (paintWord.mesh.material as THREE.MeshBasicMaterial).map;
  paintWord.mesh.material = paintMat;
  group.add(word.mesh, paintWord.mesh);

  const pair = [createPhotoPlane(SHOES[0].cutPhoto, 2.8, 2.1), createPhotoPlane(SHOES[0].cutPhoto, 2.8, 2.1)];
  const shadows = [createContactShadow(0.45), createContactShadow(0.45)];
  pair.forEach((p, i) => group.add(p, shadows[i]));

  // footprint texture (bird foot + sole print)
  const [fc, fctx] = makeCanvas(128, 256);
  fctx.fillStyle = SHOES[0].palette.main;
  fctx.beginPath();
  fctx.ellipse(64, 150, 34, 72, 0, 0, Math.PI * 2);
  fctx.fill();
  for (let k = -2; k <= 2; k++) {
    fctx.beginPath();
    fctx.ellipse(64 + k * 16, 66 - Math.abs(k) * 6, 6, 16, k * 0.18, 0, Math.PI * 2);
    fctx.fill();
  }
  const footTex = canvasTexture(fc);
  const footMat = new THREE.MeshBasicMaterial({ map: footTex, transparent: true, opacity: 0.75, depthWrite: false });
  const footGeo = new THREE.PlaneGeometry(0.34, 0.68);
  const prints: THREE.Mesh[] = [];
  for (let i = 0; i < 14; i++) {
    const m = new THREE.Mesh(footGeo, footMat);
    m.rotation.x = -Math.PI * 0.42;
    group.add(m);
    prints.push(m);
  }

  let stepsCurrent = 0;
  let lastShoe = 0;
  let jump = 0;

  const resize = () => {
    const geoW = (word.mesh.geometry as THREE.PlaneGeometry).parameters.width;
    const visW = worldHeightAt(-2.4) * (api.width / ROOM_H);
    const s = (visW * 1.12) / geoW;
    word.mesh.scale.set(s, s, 1);
    paintWord.mesh.scale.set(s, s, 1);
  };
  resize();

  return {
    group,
    resize,
    pointerDown: () => { api.stepJump = (api.stepJump || 0) + 1; },
    update: (t, dt, cam, hold, _trans, active) => {
      if (!active && Math.abs(cam - 3) > 1.2) return;
      const st = useShop.getState();
      const idx = st.chosenShoe;
      const shoe = SHOES[idx];
      if (idx !== lastShoe) {
        pair.forEach((p, i) => {
          group.remove(p);
          const m = p.material as THREE.MeshBasicMaterial;
          m.map?.dispose(); m.dispose(); p.geometry.dispose();
          pair[i] = createPhotoPlane(shoe.cutPhoto, 2.8, 2.1);
          group.add(pair[i]);
        });
        // fc / fctx rebuilt with the new shoe colour
        fctx.clearRect(0, 0, 128, 256);
        fctx.fillStyle = shoe.palette.main;
        fctx.beginPath();
        fctx.ellipse(64, 150, 34, 72, 0, 0, Math.PI * 2);
        fctx.fill();
        for (let k = -2; k <= 2; k++) {
          fctx.beginPath();
          fctx.ellipse(64 + k * 16, 66 - Math.abs(k) * 6, 6, 16, k * 0.18, 0, Math.PI * 2);
          fctx.fill();
        }
        footTex.needsUpdate = true;
        paintWord.setWord('CAMINA', shoe.palette.main);
        paintMat.uniforms.uMap.value = (paintWord.mesh.material as THREE.MeshBasicMaterial).map;
        lastShoe = idx;
      }
      const targetSteps = Math.floor(hold * 8);
      stepsCurrent = lerp(stepsCurrent, targetSteps, Math.min(1, dt * 2.2));
      if (Math.abs(stepsCurrent - targetSteps) < 0.01) stepsCurrent = targetSteps;

      if (api.stepJump > 0 && jump === 0) jump = 1;
      if (api.stepJump > 0) {
        jump = Math.max(0, jump - dt * 2.4);
        if (jump === 0) api.stepJump = 0;
      }

      const stride = api.width < 6 ? 0.85 : Math.min(api.width * 0.14, 1.4);
      const baseX = lerp(-api.width * 0.36, api.width * 0.02, stepsCurrent / 8);
      const baseY = -ROOM_H * 0.24;
      const sc = Math.max(0.45, Math.min(api.width / 13.5, 1.0)) * 1.15;

      pair.forEach((p, i) => {
        const phase = (stepsCurrent + i * 0.5) * Math.PI * 2;
        const swing = Math.sin(phase);
        const lift = Math.max(0, Math.sin(phase)) * 0.22;
        const strideLift = Math.abs(swing) * 0.16;
        const jumpY = Math.sin(jump * Math.PI) * 0.75;
        p.position.set(baseX + (i === 0 ? 0 : stride * 0.85) + swing * 0.22, baseY + lift + strideLift + jumpY, i === 0 ? 0.35 : -0.25);
        p.rotation.z = -Math.cos(phase) * 0.12 + swing * 0.05;
        p.scale.set(sc * (i === 0 ? 1 : -1), sc, 1);
        shadows[i].position.set(p.position.x, baseY - 0.28, p.position.z - 0.1);
        shadows[i].scale.setScalar(sc * (1 - lift * 0.5));
      });

      // footprints trail behind
      prints.forEach((m, i) => {
        const visible = i < Math.floor(stepsCurrent * 2);
        m.visible = visible;
        if (!visible) return;
        const x = -api.width * 0.3 + i * (api.width * 0.055);
        m.position.set(x, -ROOM_H * 0.44, -0.8);
        m.rotation.z = (i % 2 ? -1 : 1) * 0.08;
        (m.material as THREE.MeshBasicMaterial).opacity = 0.55;
      });
      paintMat.uniforms.uPaint.value = clamp((stepsCurrent / 8) * 1.05, 0, 1);
      useShop.getState().setStepIndex(Math.floor(stepsCurrent));
    },
    dispose: () => {
      pair.forEach((p) => {
        const m = p.material as THREE.MeshBasicMaterial;
        m.map?.dispose(); m.dispose(); p.geometry.dispose();
      });
      word.dispose(); paintWord.dispose(); paintMat.dispose();
      footTex.dispose(); footMat.dispose(); footGeo.dispose();
    },
  };
}

/** Room 4 — Bola: a ball of light shoes that opens into a flat wall. */
export function createBallRoom(api: StageAPI): Room {
  const group = new THREE.Group();
  const [bc, bctx] = makeCanvas(1024, 1024);
  // warm mid-grey backdrop so the white Garza (and other pale shoes) read clearly
  const bgGrad = bctx.createRadialGradient(512, 512, 120, 512, 512, 760);
  bgGrad.addColorStop(0, '#eae4d8');
  bgGrad.addColorStop(1, '#d9d1c1');
  bctx.fillStyle = bgGrad;
  bctx.fillRect(0, 0, 1024, 1024);
  bctx.strokeStyle = 'rgba(23,18,15,0.14)';
  bctx.lineWidth = 1.5;
  for (let i = 0; i < 16; i++) {
    bctx.beginPath();
    bctx.ellipse(512 + Math.sin(i) * 90, 512 + Math.cos(i * 1.3) * 70, 90 + i * 34, 60 + i * 27, i * 0.12, 0, Math.PI * 2);
    bctx.stroke();
  }
  const bgTex = canvasTexture(bc);
  const bg = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: bgTex, depthWrite: false }),
  );
  bg.position.z = -3;
  bg.renderOrder = -10;
  group.add(bg);

  const COUNT = 130;
  const PER = COUNT / SHOES.length;
  const planeGeo = new THREE.PlaneGeometry(2.6, 1.95);
  const insts = SHOES.map((s, idx) => {
    const mat = new THREE.MeshBasicMaterial({
      transparent: true, alphaTest: 0.02, side: THREE.DoubleSide, depthWrite: false,
    });
    const im = new THREE.InstancedMesh(planeGeo, mat, PER);
    im.visible = false;
    im.position.y = -0.3;
    new THREE.TextureLoader().load(s.cutPhoto, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      mat.map = tex;
      mat.needsUpdate = true;
      im.visible = true;
    });
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.userData.shoeIndex = idx;
    group.add(im);
    return im;
  });

  const entries = Array.from({ length: COUNT }, (_, i) => {
    const phi = Math.acos(1 - 2 * (i + 0.5) / COUNT);
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;
    const sphere = new THREE.Vector3(
      Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta),
    ).multiplyScalar(2.1);
    const col = i % 12;
    const row = Math.floor(i / 12);
    const wall = new THREE.Vector3((col - 5.5) * 0.72, (3.5 - row) * 0.66, 0);
    return { sphere, wall, shoeIndex: i % SHOES.length, local: Math.floor(i / SHOES.length), scale: 0.28 };
  });

  const dummy = new THREE.Object3D();
  let k = 0;
  let rotY = 0;
  let rotX = 0;
  let wallOffX = 0;
  let wallOffY = 0;
  let filterFade = 0;
  let lastFilter = 'todo';
  let pickedBuild: THREE.Mesh | null = null;
  let pickedIndex: number | null = -1;
  let ballDown: { x: number; y: number } | null = null;

  const pickedGroup = new THREE.Group();
  group.add(pickedGroup);

  const resize = () => {
    // oversized to the visible height at z=-3 so no black bands show top/bottom
    const bh = worldHeightAt(-3) * 1.08;
    bg.scale.set(bh * 2.2, bh, 1);
  };
  resize();

  const matches = (shoeIndex: number, f: string) => {
    const s = SHOES[shoeIndex];
    if (f === 'botas') return s.cut === 'bota';
    if (f === 'altas') return s.cut !== 'baja';
    if (f === 'bajas') return s.cut === 'baja';
    if (f === 'baratas') return s.price < 280000;
    return true;
  };

  return {
    group,
    resize,
    pointerDown: (nx, ny) => {
      // Remember the press; the pick happens on release (tap), so starting
      // a drag to spin the ball never opens a card by accident.
      ballDown = { x: nx, y: ny };
    },
    pointerUp: (nx, ny) => {
      if (!ballDown) return;
      const moved = Math.hypot(nx - ballDown.x, ny - ballDown.y);
      ballDown = null;
      if (moved > 0.02) return;
      const st = useShop.getState();
      if (st.ballPick !== null) return;
      api.scene.updateMatrixWorld(true);
      api.raycaster.setFromCamera(new THREE.Vector2(nx * 2 - 1, -(ny * 2 - 1)), api.camera);
      const hits = api.raycaster.intersectObjects(insts.filter((m) => m.visible));
      if (hits.length) api.setBallPick(hits[0].object.userData.shoeIndex as number);
    },
    pointerMove: (_nx, _ny, down) => {
      if (!down) return;
      const st = useShop.getState();
      if (st.ballMode === 'wall') {
        wallOffX += api.pointerDeltaX * 0.008;
        wallOffY -= api.pointerDeltaY * 0.008;
      } else {
        rotY += api.pointerDeltaX * 0.008;
        rotX = clamp(rotX + api.pointerDeltaY * 0.006, -0.9, 0.9);
      }
    },
    update: (t, dt, cam, _hold, _trans, active) => {
      if (!active && Math.abs(cam - 4) > 1.2) return;
      const st = useShop.getState();
      const targetK = st.ballMode === 'sphere' ? 0 : 1;
      k = lerp(k, targetK, Math.min(1, dt * 4));
      if (st.ballFilter !== lastFilter) { filterFade = 1; lastFilter = st.ballFilter; }
      filterFade = Math.max(0, filterFade - dt * 2);
      const sc = Math.min(1.1, Math.max(0.55, api.width / 13.5));
      // entries' sphere vectors already carry radius 2.1; this scales them (kept inside the viewport)
      const sphereR = 0.82 * sc;

      for (let i = 0; i < COUNT; i++) {
        const e = entries[i];
        const ok = matches(e.shoeIndex, st.ballFilter);
        const p = e.sphere.clone().multiplyScalar(sphereR).applyEuler(new THREE.Euler(rotX, rotY + t * (st.ballMode === 'sphere' ? 0.07 : 0), 0));
        const wx = ((e.wall.x + wallOffX + 4.5) % 9 + 9) % 9 - 4.5;
        const wy = ((e.wall.y + wallOffY + 2.4) % 5 + 5) % 5 - 2.4;
        const wallP = new THREE.Vector3(wx * sc, wy * sc, 0);
        dummy.position.lerpVectors(p, wallP, k);
        dummy.rotation.set(0, 0, lerp(-0.12 + Math.sin(t + i) * 0.03, 0, k));
        const fade = ok ? 1 : Math.max(0.08, 1 - filterFade);
        dummy.scale.setScalar(e.scale * sc * 1.15 * fade * (1 + filterFade * (ok ? 0.08 : -0.2)));
        dummy.updateMatrix();
        insts[e.shoeIndex].setMatrixAt(e.local, dummy.matrix);
      }
      insts.forEach((im) => { im.instanceMatrix.needsUpdate = true; });

      const pick = st.ballPick;
      if (pick !== pickedIndex) {
        if (pickedBuild) {
          pickedGroup.remove(pickedBuild);
          const m = pickedBuild.material as THREE.MeshBasicMaterial;
          m.map?.dispose(); m.dispose(); pickedBuild.geometry.dispose();
        }
        pickedIndex = pick;
        pickedBuild = pick === null ? null : createPhotoPlane(SHOES[pick].cutPhoto, 3.4, 2.55);
        if (pickedBuild) pickedGroup.add(pickedBuild);
      }
      pickedGroup.visible = pick !== null;
      if (pick !== null) {
        pickedGroup.position.set(0, -ROOM_H * 0.04, 2.2);
        pickedGroup.scale.setScalar(sc * 1.15);
        pickedGroup.rotation.z = Math.sin(t * 0.6) * 0.04;
      }
    },
    dispose: () => {
      planeGeo.dispose();
      insts.forEach((im) => {
        const m = im.material as THREE.MeshBasicMaterial;
        m.map?.dispose(); m.dispose();
      });
      bgTex.dispose();
      (bg.material as THREE.Material).dispose(); bg.geometry.dispose();
      if (pickedBuild) {
        const m = pickedBuild.material as THREE.MeshBasicMaterial;
        m.map?.dispose(); m.dispose(); pickedBuild.geometry.dispose();
      }
    },
  };
}

/** Room 5 — Retratos: a gallery wall of lacquered frames, one per shoe. */
export function createPortraitsRoom(api: StageAPI): Room {
  const group = new THREE.Group();
  const bg = createBackdrop('#f4f0e8');
  group.add(bg.mesh);

  const shapes = ['arch', 'round', 'rect'] as const;
  const layout: [number, number, number, 'arch' | 'round' | 'rect'][] = PORTRAIT_IDS.map((_, i) => {
    const col = i % 5;
    const row = Math.floor(i / 5);
    return [
      -0.2 + col * 0.155 + (row === 1 ? 0.015 : 0),
      0.22 - row * 0.26,
      0.54 + ((i * 7) % 3) * 0.035,
      shapes[i % 3],
    ] as [number, number, number, 'arch' | 'round' | 'rect'];
  });

  const frames = PORTRAIT_IDS.map((id, i) => {
    const shoe = SHOES.find((s) => s.id === id)!;
    const fg = new THREE.Group();
    const [posX, posY, scale, shape] = layout[i];
    fg.position.set(posX * api.width, posY * ROOM_H, 0);

    const filmMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const loader = new THREE.TextureLoader();
    loader.load(birdPhoto(id), (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      filmMat.map = tex;
      filmMat.needsUpdate = true;
    });
    const film = new THREE.Mesh(new THREE.PlaneGeometry(shape === 'round' ? 1.65 : 1.55, 1.95), filmMat);
    film.position.z = -0.08;
    fg.add(film);

    const frameMat = new THREE.MeshStandardMaterial({ color: shoe.palette.main, roughness: 0.28, metalness: 0.15 });
    const border = new THREE.Mesh(
      new THREE.RingGeometry(shape === 'round' ? 0.96 : 0.92, shape === 'round' ? 1.14 : 1.1, 48),
      frameMat,
    );
    border.scale.set(1, 1.18, 1);
    border.position.z = 0.02;
    fg.add(border);

    // lacquer outer box (rounded look via bevel-like layered planes)
    const back = new THREE.Mesh(new THREE.PlaneGeometry(2.25, 2.7), frameMat);
    back.position.z = -0.14;
    fg.add(back);

    // beads around frame
    const beadGeo = new THREE.SphereGeometry(0.026, 6, 6);
    const beadMat = new THREE.MeshStandardMaterial({ color: shoe.palette.sun, roughness: 0.25, metalness: 0.6 });
    for (let b = 0; b < 36; b++) {
      const a = (b / 36) * Math.PI * 2;
      const bead = new THREE.Mesh(beadGeo, beadMat);
      bead.position.set(Math.cos(a) * 0.97, Math.sin(a) * 1.14, 0.04);
      fg.add(bead);
    }

    // hanging string
    const wire = new THREE.Mesh(new THREE.PlaneGeometry(0.012, 0.45), new THREE.MeshBasicMaterial({ color: '#17120f' }));
    wire.position.set(0, 1.52, -0.02);
    fg.add(wire);

    const build = createPhotoPlane(shoe.cutPhoto, 1.65, 1.24);
    build.position.set(0.05, -1.02, 0.5);
    fg.add(build);

    const shadow = createContactShadow(0.35);
    shadow.position.set(0.05, -1.32, 0.3);
    shadow.scale.setScalar(0.7);
    fg.add(shadow);

    // museum label under the frame: shoe name + bird common name
    const [lc, lctx] = makeCanvas(512, 128);
    lctx.textAlign = 'center';
    lctx.fillStyle = '#17120f';
    lctx.font = '52px "Anton", Impact, sans-serif';
    lctx.fillText(shoe.name.toUpperCase(), 256, 52);
    lctx.font = '600 27px "Space Grotesk", Arial, sans-serif';
    lctx.fillStyle = shoe.palette.main;
    lctx.fillText(shoe.bird, 256, 94);
    const labelTex = canvasTexture(lc);
    const label = new THREE.Mesh(
      new THREE.PlaneGeometry(1.85, 0.46),
      new THREE.MeshBasicMaterial({ map: labelTex, transparent: true }),
    );
    label.position.set(0, -1.58, 0.32);
    fg.add(label);

    const hit = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.75), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.z = 0.25;
    fg.add(hit);

    group.add(fg);
    return { id, shoe, fg, film, build, label, hit, baseX: posX * api.width, baseY: posY * ROOM_H, baseScale: scale };
  });

  return {
    group,
    resize: () => {
      const narrow = api.width < 6;
      const factor = narrow ? 0.8 : Math.min(api.width / 13.5, 1.05);
      frames.forEach((f, i) => {
        if (narrow) {
          // 3 columns on phones so every frame stays tappable and clear of the headline
          const col = i % 3;
          const row = Math.floor(i / 3);
          f.baseX = ((-0.27 + col * 0.27) * api.width) / factor;
          f.baseY = (0.12 - row * 0.125) * ROOM_H;
        } else {
          f.baseX = (layout[i][0] * api.width) / factor;
          f.baseY = layout[i][1] * ROOM_H;
        }
        f.fg.position.x = f.baseX * factor;
        f.fg.position.y = f.baseY;
        f.fg.scale.setScalar(Math.min(api.width / 13.5, 1.05) * f.baseScale * (narrow ? 1.9 : 1));
      });
    },
    pointerDown: (nx, ny) => {
      api.raycaster.setFromCamera(new THREE.Vector2(nx * 2 - 1, -(ny * 2 - 1)), api.camera);
      const hits = api.raycaster.intersectObjects(frames.map((f) => f.hit));
      if (hits.length) {
        const f = frames.find((fr) => fr.hit === hits[0].object);
        if (f) api.setPortrait(f.id);
      }
    },
    update: (t, _dt, cam, _hold, _trans, active) => {
      if (!active && Math.abs(cam - 5) > 1.2) return;
      const st = useShop.getState();
      frames.forEach((f, i) => {
        const selected = st.portrait === f.id;
        const dimmed = st.portrait !== null && !selected;
        const s = Math.min(api.width / 13.5, 1.05) * f.baseScale * (api.width < 6 ? 1.9 : 1) * (selected ? 1.55 : 1);
        const tx = selected ? 0 : f.baseX * (api.width < 6 ? 0.8 : Math.min(api.width / 13.5, 1.05));
        const ty = selected ? 0.1 * ROOM_H : f.baseY;
        f.fg.position.x = lerp(f.fg.position.x, tx, 0.09);
        f.fg.position.y = lerp(f.fg.position.y, ty, 0.09);
        f.fg.position.z = lerp(f.fg.position.z, selected ? 2.5 : 0, 0.09);
        f.fg.scale.setScalar(lerp(f.fg.scale.x, s, 0.09));
        f.fg.rotation.z = Math.sin(t * 0.7 + i) * 0.015;
        f.fg.visible = !dimmed;
      });
      frames.forEach((f, i) => {
        f.film.position.x = Math.sin(t * 0.5 + i) * 0.035;
        f.film.position.y = Math.sin(t * 0.8 + i) * 0.015;
      });
    },
    dispose: () => frames.forEach((f) => {
      const fm = f.film.material as THREE.MeshBasicMaterial;
      fm.map?.dispose(); fm.dispose();
      const bm = f.build.material as THREE.MeshBasicMaterial;
      bm.map?.dispose(); bm.dispose(); f.build.geometry.dispose();
      const lm = f.label.material as THREE.MeshBasicMaterial;
      lm.map?.dispose(); lm.dispose(); f.label.geometry.dispose();
    }),
  };
}

/** Room 6 — Historias: a shoebox full of photo cards, one story per push. */
export function createStoriesRoom(api: StageAPI): Room {
  const group = new THREE.Group();
  const bg = createBackdrop('#ffffff');
  group.add(bg.mesh);

  const boxMat = new THREE.MeshStandardMaterial({ color: STORIES[0].color, roughness: 0.55, side: THREE.DoubleSide });
  const [tc, tctx] = makeCanvas(1024, 256);
  const tex = canvasTexture(tc);
  const titleMat = new THREE.MeshBasicMaterial({ map: tex });
  const box = new THREE.Group();
  const front = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.35), boxMat);
  const title = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 1.25), titleMat);
  title.position.z = 0.01;
  const side = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.35), boxMat);
  side.rotation.y = Math.PI / 2;
  side.position.set(3.2, 0, -0.8);
  const lid = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 2.0), boxMat);
  lid.position.set(0.2, 0.85, -1.0);
  lid.rotation.set(-1.15, 0, -0.05);
  box.add(front, title, side, lid);
  box.position.set(0, -ROOM_H * 0.22, 0.2);
  group.add(box);

  const tissue = new THREE.Mesh(
    new THREE.PlaneGeometry(6.2, 0.45),
    new THREE.MeshStandardMaterial({ color: '#f8f5ef', roughness: 0.95, side: THREE.DoubleSide }),
  );
  tissue.position.set(0, 0.72, -0.15);
  box.add(tissue);

  const loader = new THREE.TextureLoader();
  const cards = STORIES.map((s, i) => {
    const mat = new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide });
    loader.load(s.photo, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      mat.map = tex;
      mat.needsUpdate = true;
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 2.4), mat);
    mesh.position.set((i - 2.5) * 0.55, 1.35, -0.6 - Math.abs(i - 2.5) * 0.15);
    mesh.rotation.z = (i - 2.5) * -0.06;
    box.add(mesh);
    return mesh;
  });

  const setTitle = (i: number) => {
    const s = STORIES[i];
    tctx.clearRect(0, 0, 1024, 256);
    tctx.fillStyle = s.color;
    tctx.fillRect(0, 0, 1024, 256);
    tctx.fillStyle = '#fff6ec';
    tctx.font = '700 74px "Anton", Arial, sans-serif';
    tctx.textBaseline = 'middle';
    tctx.fillText(s.title.toUpperCase().slice(0, 32), 42, 130);
    tex.needsUpdate = true;
    boxMat.color.set(s.color);
  };
  setTitle(0);

  let lastIndex = 0;
  return {
    group,
    resize: () => box.scale.setScalar(Math.min(api.width / 13.5, 1.05)),
    update: (t, _dt, cam, _hold, _trans, active) => {
      if (!active && Math.abs(cam - 6) > 1.2) return;
      const idx = useShop.getState().storyIndex;
      if (idx !== lastIndex) { setTitle(idx); lastIndex = idx; }
      cards.forEach((card, i) => {
        const focus = i === idx;
        card.position.y = lerp(card.position.y, focus ? 1.95 + Math.sin(t * 1.4) * 0.05 : 1.25, 0.08);
        card.scale.setScalar(lerp(card.scale.x, focus ? 1.22 : 0.92, 0.08));
        card.position.z = lerp(card.position.z, focus ? 0.45 : -0.7 - Math.abs(i - idx) * 0.12, 0.08);
      });
    },
    dispose: () => { tex.dispose(); boxMat.dispose(); titleMat.dispose(); },
  };
}

/** Room 7 — Nido: real Rapier physics, a pile of every shoe on the brand name. */
export function createNestRoom(api: StageAPI): Room {
  const group = new THREE.Group();
  const bg = createBackdrop('#ffffff');
  const big = createBigWord('SUPERBIRD', '#e8503a', api.width * 1.3, (api.width * 1.3) / 4, -2.6);
  big.mesh.position.y = ROOM_H * 0.12;
  group.add(bg.mesh, big.mesh);

  const COUNT = 26;
  const shoeMeshes = Array.from({ length: COUNT }, (_, n) => {
    const m = createPhotoPlane(SHOES[n % SHOES.length].cutPhoto, 2.6, 1.95);
    m.visible = false;
    group.add(m);
    return m;
  });

  // ponytail: loose typing here; compat package exports mismatch its bundled .d.ts
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let R: any = null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let world: any = null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let bodies: any[] = [];
  let loading = false;
  let readyAt = -1;
  let grabbed: number | null = null;
  let grabPrev = new THREE.Vector3();
  let grabVel = new THREE.Vector3();
  let dropCount = 0;
  let lastNestDrop = 0;

  const initPhysics = async () => {
    if (loading || world) return;
    loading = true;
    try {
      const mod = await import('@dimforge/rapier3d-compat');
      R = mod.default ?? mod;
      await R.init();
      world = new R.World({ x: 0, y: -11, z: 0 });
      const ground = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(0, -2.6, 0));
      world.createCollider(R.ColliderDesc.cuboid(12, 0.2, 3), ground);
      const wall = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(0, 0, -1.1));
      world.createCollider(R.ColliderDesc.cuboid(12, 5, 0.2), wall);
      // letters as solid ledges
      for (let i = -4; i <= 4; i++) {
        const b = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(i * 1.35, -0.65, -1.4));
        world.createCollider(R.ColliderDesc.cuboid(0.5, 0.9, 0.3), b);
      }
      readyAt = -1;
    } finally {
      loading = false;
    }
  };

  const spawnOne = (n: number) => {
    if (!R || !world || n >= COUNT) return;
    const i = n % SHOES.length;
    const sc = Math.min(api.width / 13.5, 1.05) * 0.62;
    const x = (Math.random() - 0.5) * 4.5;
    const y = 2.6 + Math.random() * 1.2 + (n > SHOES.length ? 1.2 : 0);
    const body = world.createRigidBody(
      R.RigidBodyDesc.dynamic().setTranslation(x, y, 0.2).setRotation({ x: 0, y: 0, z: 0, w: 1 }),
    );
    world.createCollider(R.ColliderDesc.cuboid(0.75 * sc, 0.28 * sc, 0.25 * sc), body);
    bodies.push(body);
    shoeMeshes[n].visible = true;
    dropCount = n + 1;
  };

  return {
    group,
    resize: () => {
      const geoW = (big.mesh.geometry as THREE.PlaneGeometry).parameters.width;
      const s = (api.width * (api.width < 6 ? 0.92 : 1.22)) / geoW;
      big.mesh.scale.set(s, s, 1);
      big.mesh.position.y = ROOM_H * 0.12 + (api.width < 6 ? 1.1 : 0);
    },
    pointerDown: (nx, ny) => {
      if (!world) return;
      api.raycaster.setFromCamera(new THREE.Vector2(nx * 2 - 1, -(ny * 2 - 1)), api.camera);
      const hits = api.raycaster.intersectObjects(shoeMeshes.filter((m) => m.visible));
      if (hits.length) {
        const i = shoeMeshes.indexOf(hits[0].object as THREE.Mesh);
        if (bodies[i]) {
          grabbed = i;
          bodies[i].setBodyType(2, true); // kinematicPositionBased
          grabPrev.copy(hits[0].point);
          grabVel.set(0, 0, 0);
          return;
        }
      }
      // tap floor -> jump nearby shoes
      bodies.forEach((b) => {
        const p = b.translation();
        const dist = Math.hypot(p.x - (nx - 0.5) * api.width, p.y + 1.6);
        if (dist < 3) b.applyImpulse({ x: (p.x - (nx - 0.5) * api.width) * 0.8, y: 9, z: 0 }, true);
      });
    },
    pointerMove: (nx, ny, down) => {
      if (grabbed === null || !down || !world) return;
      const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.2);
      const p = new THREE.Vector3();
      api.raycaster.setFromCamera(new THREE.Vector2(nx * 2 - 1, -(ny * 2 - 1)), api.camera);
      if (api.raycaster.ray.intersectPlane(plane, p)) {
        grabVel.copy(p).sub(grabPrev).multiplyScalar(30);
        grabPrev.copy(p);
        bodies[grabbed].setNextKinematicTranslation({ x: p.x, y: p.y, z: 0.2 });
      }
    },
    pointerUp: () => {
      if (grabbed !== null && bodies[grabbed]) {
        bodies[grabbed].setBodyType(0, true); // dynamic
        bodies[grabbed].setLinvel({ x: grabVel.x, y: grabVel.y, z: 0 }, true);
      }
      grabbed = null;
    },
    update: (t, _dt, cam, _hold, _trans, active) => {
      if (!active && cam < 5) return;
      if (cam > 5.2) void initPhysics();
      const st = useShop.getState();
      if (st.nestDrop > lastNestDrop && world) {
        const add = st.nestDrop - lastNestDrop;
        lastNestDrop = st.nestDrop;
        for (let k = 0; k < add && dropCount < COUNT; k++) spawnOne(dropCount);
      }
      if (!world || !R) return;
      if (readyAt < 0) readyAt = t;
      if (dropCount === 0 && t - readyAt > 0.4) {
        for (let k = 0; k < SHOES.length; k++) spawnOne(k);
      }
      world.step();
      const sc = Math.min(api.width / 13.5, 1.05) * 0.62;
      bodies.forEach((b, i) => {
        const p = b.translation();
        const r = b.rotation();
        const m = shoeMeshes[i];
        m.position.set(p.x, p.y + (api.width < 6 ? 1.1 : 0), p.z);
        m.quaternion.set(r.x, r.y, r.z, r.w);
        m.scale.setScalar(sc);
      });
      shoeMeshes.forEach((m, i) => { m.visible = i < bodies.length; });
    },
    dispose: () => {
      shoeMeshes.forEach((m) => {
        const mat = m.material as THREE.MeshBasicMaterial;
        mat.map?.dispose(); mat.dispose(); m.geometry.dispose();
      });
      big.dispose(); world?.free();
    },
  };
}
