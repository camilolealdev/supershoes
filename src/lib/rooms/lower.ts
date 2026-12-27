import * as THREE from 'three';
import { SHOES, STORIES, PORTRAIT_IDS, formatCOP } from '@/data/shoes';
import { useShop } from '@/store/useShop';
import type { StageAPI, Room } from '@/lib/types';
import {
  ROOM_H, createBackdrop, createContactShadow, createBigWord, makeCanvas, canvasTexture,
  clamp, lerp, smooth,
} from '@/lib/stageUtils';
import { createShoe, createShoeSilhouette } from '@/lib/shoeGeometry';

/** Room 3 — Camina: a pair walks by itself in whole steps, painting the letters. */
export function createWalkRoom(api: StageAPI): Room {
  const group = new THREE.Group();
  const bg = createBackdrop('#ffffff');
  group.add(bg.mesh);

  const word = createBigWord('CAMINA', '#e7e5e1', api.width * 1.35, ROOM_H * 0.56, -2.4);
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
  const paintWord = createBigWord('CAMINA', SHOES[0].palette.main, api.width * 1.35, ROOM_H * 0.56, -2.38);
  paintWord.mesh.position.y = ROOM_H * 0.05;
  paintMat.uniforms.uMap.value = (paintWord.mesh.material as THREE.MeshBasicMaterial).map;
  paintWord.mesh.material = paintMat;
  group.add(word.mesh, paintWord.mesh);

  const pair = [createShoe(SHOES[0], 'full'), createShoe(SHOES[0], 'full')];
  pair[1].group.scale.x = -1;
  const shadows = [createContactShadow(0.45), createContactShadow(0.45)];
  pair.forEach((p, i) => {
    p.group.scale.multiplyScalar(0.95);
    group.add(p.group, shadows[i]);
  });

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
    word.mesh.scale.set(api.width / 13.5, 1, 1);
    paintWord.mesh.scale.set(api.width / 13.5, 1, 1);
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
          group.remove(p.group);
          p.dispose();
          pair[i] = createShoe(shoe, 'full');
          pair[i].group.scale.x = i === 0 ? 1 : -1;
          group.add(pair[i].group);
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

      const stride = Math.min(api.width * 0.14, 1.4);
      const baseX = lerp(-api.width * 0.36, api.width * 0.02, stepsCurrent / 8);
      const baseY = -ROOM_H * 0.24;
      const sc = Math.min(api.width / 13.5, 1.0) * 1.15;

      pair.forEach((p, i) => {
        const phase = (stepsCurrent + i * 0.5) * Math.PI * 2;
        const swing = Math.sin(phase);
        const lift = Math.max(0, Math.sin(phase)) * 0.22;
        const strideLift = Math.abs(swing) * 0.16;
        const jumpY = Math.sin(jump * Math.PI) * 0.75;
        p.group.position.set(baseX + (i === 0 ? 0 : stride * 0.85) + swing * 0.22, baseY + lift + strideLift + jumpY, i === 0 ? 0.35 : -0.25);
        p.group.rotation.set(0, -0.12, -Math.cos(phase) * 0.14 + swing * 0.06);
        p.group.scale.set(sc * (i === 0 ? 1 : -1), sc, sc);
        shadows[i].position.set(p.group.position.x, baseY - 0.28, p.group.position.z - 0.1);
        shadows[i].scale.setScalar(sc * (1 - lift * 0.5));
      });

      // footprints trail behind
      prints.forEach((m, i) => {
        const visible = i < Math.floor(stepsCurrent * 2);
        m.visible = visible;
        if (!visible) return;
        const x = -api.width * 0.44 + i * (api.width * 0.075);
        m.position.set(x, -ROOM_H * 0.44, -0.8);
        m.rotation.z = (i % 2 ? -1 : 1) * 0.08;
        (m.material as THREE.MeshBasicMaterial).opacity = 0.55;
      });
      paintMat.uniforms.uPaint.value = clamp((stepsCurrent / 8) * 1.05, 0, 1);
      useShop.getState().setStepIndex(Math.floor(stepsCurrent));
    },
    dispose: () => {
      pair.forEach((p) => p.dispose());
      word.dispose(); paintWord.dispose(); paintMat.dispose();
      footTex.dispose(); footMat.dispose(); footGeo.dispose();
    },
  };
}

/** Room 4 — Bola: a ball of light shoes that opens into a flat wall. */
export function createBallRoom(api: StageAPI): Room {
  const group = new THREE.Group();
  const [bc, bctx] = makeCanvas(1024, 1024);
  bctx.fillStyle = '#f3f3f0';
  bctx.fillRect(0, 0, 1024, 1024);
  bctx.strokeStyle = 'rgba(23,18,15,0.09)';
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
  const geo = createShoeSilhouette();
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.58, metalness: 0.04 });
  const inst = new THREE.InstancedMesh(geo, mat, COUNT);
  inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(inst);

  const entries = Array.from({ length: COUNT }, (_, i) => {
    const phi = Math.acos(1 - 2 * (i + 0.5) / COUNT);
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;
    const sphere = new THREE.Vector3(
      Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta),
    ).multiplyScalar(2.1);
    const col = i % 12;
    const row = Math.floor(i / 12);
    const wall = new THREE.Vector3((col - 5.5) * 0.72, (3.5 - row) * 0.66, 0);
    return { sphere, wall, shoeIndex: i % SHOES.length, scale: 0.28 };
  });

  const dummy = new THREE.Object3D();
  const c = new THREE.Color();
  let k = 0;
  let rotY = 0;
  let rotX = 0;
  let wallOffX = 0;
  let wallOffY = 0;
  let filterFade = 0;
  let lastFilter = 'todo';
  let pickedBuild: ReturnType<typeof createShoe> | null = null;
  let pickedIndex: number | null = -1;

  const pickedGroup = new THREE.Group();
  group.add(pickedGroup);

  const resize = () => {
    bg.scale.set(ROOM_H * 5, ROOM_H * 1.2, 1);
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
      const st = useShop.getState();
      if (st.ballPick !== null) return;
      api.raycaster.setFromCamera(new THREE.Vector2(nx * 2 - 1, -(ny * 2 - 1)), api.camera);
      const hits = api.raycaster.intersectObject(inst);
      if (hits.length && hits[0].instanceId !== undefined) {
        const idx = entries[hits[0].instanceId].shoeIndex;
        api.setBallPick(idx);
      }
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
      const sc = Math.min(api.width / 13.5, 1.1);
      const sphereR = 2.1 * sc;

      for (let i = 0; i < COUNT; i++) {
        const e = entries[i];
        const ok = matches(e.shoeIndex, st.ballFilter);
        const p = e.sphere.clone().multiplyScalar(sphereR).applyEuler(new THREE.Euler(rotX, rotY + t * (st.ballMode === 'sphere' ? 0.07 : 0), 0));
        const wx = ((e.wall.x + wallOffX + 4.5) % 9 + 9) % 9 - 4.5;
        const wy = ((e.wall.y + wallOffY + 2.4) % 5 + 5) % 5 - 2.4;
        const wallP = new THREE.Vector3(wx * sc, wy * sc, 0);
        dummy.position.lerpVectors(p, wallP, k);
        dummy.rotation.set(
          lerp(-0.35 + Math.sin(t + i) * 0.04, 0, k),
          lerp(Math.atan2(p.x, p.z + 0.001) + Math.PI / 2, 0, k),
          0,
        );
        const fade = ok ? 1 : Math.max(0.08, 1 - filterFade);
        dummy.scale.setScalar(e.scale * sc * fade * (1 + filterFade * (ok ? 0.08 : -0.2)));
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
        c.set(st.ballPick === e.shoeIndex ? '#ffffff' : ok ? SHOES[e.shoeIndex].palette.main : '#c9c9c9');
        inst.setColorAt(i, c);
      }
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;

      const pick = st.ballPick;
      if (pick !== pickedIndex) {
        if (pickedBuild) { pickedGroup.remove(pickedBuild.group); pickedBuild.dispose(); }
        pickedIndex = pick;
        pickedBuild = pick === null ? null : createShoe(SHOES[pick], 'full');
        if (pickedBuild) {
          pickedBuild.group.scale.setScalar(sc * 1.65);
          pickedGroup.add(pickedBuild.group);
        }
      }
      pickedGroup.visible = pick !== null;
      if (pick !== null) {
        pickedGroup.position.set(0, -ROOM_H * 0.04, 2.2);
        pickedGroup.rotation.y = Math.sin(t * 0.6) * 0.35;
      }
    },
    dispose: () => {
      geo.dispose(); mat.dispose(); bgTex.dispose();
      (bg.material as THREE.Material).dispose(); bg.geometry.dispose();
      pickedBuild?.dispose();
    },
  };
}

/** Room 5 — Retratos: five lacquered frames with living bird portraits. */
export function createPortraitsRoom(api: StageAPI): Room {
  const group = new THREE.Group();
  const bg = createBackdrop('#ffffff');
  group.add(bg.mesh);

  const layout: [number, number, number, 'arch' | 'round' | 'rect'][] = [
    [-0.34, -0.20, 0.92, 'rect'],
    [-0.09, 0.04, 1.12, 'arch'],
    [0.16, 0.12, 1.08, 'round'],
    [0.36, -0.02, 1.02, 'arch'],
    [0.09, -0.26, 0.96, 'rect'],
  ];

  const frames = PORTRAIT_IDS.map((id, i) => {
    const shoe = SHOES.find((s) => s.id === id)!;
    const fg = new THREE.Group();
    const [posX, posY, scale, shape] = layout[i];
    fg.position.set(posX * api.width, posY * ROOM_H, 0);

    const [c, ctx] = makeCanvas(256, 320);
    const tex = canvasTexture(c);
    const filmMat = new THREE.MeshBasicMaterial({ map: tex });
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

    const build = createShoe(shoe, 'light');
    build.group.scale.setScalar(0.58);
    build.group.position.set(0.05, -1.16, 0.5);
    build.group.rotation.y = -0.22;
    fg.add(build.group);

    const shadow = createContactShadow(0.35);
    shadow.position.set(0.05, -1.32, 0.3);
    shadow.scale.setScalar(0.7);
    fg.add(shadow);

    const hit = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.75), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.z = 0.25;
    fg.add(hit);

    group.add(fg);
    return { id, shoe, fg, c, ctx, tex, build, hit, baseX: posX * api.width, baseY: posY * ROOM_H, baseScale: scale };
  });

  const drawBird = (f: typeof frames[number], t: number) => {
    const { ctx: x, shoe } = f;
    const w = 256, h = 320;
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#c8d6d0');
    g.addColorStop(0.55, shoe.palette.sun + '55');
    g.addColorStop(1, '#3b332d');
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
    // blurred foliage
    x.globalAlpha = 0.22;
    for (let i = 0; i < 14; i++) {
      x.fillStyle = i % 2 ? '#2d5a3d' : '#d9b36c';
      x.beginPath();
      x.ellipse((i * 47 + Math.sin(t * 0.3 + i) * 8) % w, (i * 73) % h, 40, 18, i, 0, Math.PI * 2);
      x.fill();
    }
    x.globalAlpha = 1;
    // stylized bird silhouette
    const bob = Math.sin(t * 1.4 + shoe.name.length) * 5;
    x.save();
    x.translate(128 + Math.sin(t * 0.5) * 6, 150 + bob);
    x.fillStyle = shoe.palette.main;
    x.beginPath(); x.ellipse(0, 20, 54, 68, -0.2, 0, Math.PI * 2); x.fill();
    x.beginPath(); x.arc(6, -58, 32, 0, Math.PI * 2); x.fill();
    // beak
    x.fillStyle = shoe.palette.sun;
    x.beginPath(); x.moveTo(24, -62); x.lineTo(78, -44 + Math.sin(t * 2) * 3); x.lineTo(24, -38); x.closePath(); x.fill();
    // eye
    x.fillStyle = '#fff';
    x.beginPath(); x.arc(16, -66, 6, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#17120f';
    x.beginPath(); x.arc(17, -66, 3, 0, Math.PI * 2); x.fill();
    // wing motion
    x.fillStyle = shoe.palette.accent;
    x.save();
    x.rotate(Math.sin(t * 2.2) * 0.12);
    x.beginPath(); x.ellipse(-22, 22, 32, 52, -0.35, 0, Math.PI * 2); x.fill();
    x.restore();
    x.restore();
    // film grain / vignette
    const v = x.createRadialGradient(128, 160, 40, 128, 160, 190);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(0,0,0,0.35)');
    x.fillStyle = v;
    x.fillRect(0, 0, w, h);
    f.tex.needsUpdate = true;
  };

  let lastDraw = 0;

  return {
    group,
    resize: () => {
      frames.forEach((f) => {
        f.fg.position.x = f.baseX * (api.width / 13.5);
        f.fg.scale.setScalar(Math.min(api.width / 13.5, 1.05) * f.baseScale);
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
        const s = Math.min(api.width / 13.5, 1.05) * f.baseScale * (selected ? 1.55 : 1);
        const tx = selected ? 0 : f.baseX * Math.min(api.width / 13.5, 1.05);
        const ty = selected ? 0.1 * ROOM_H : f.baseY;
        f.fg.position.x = lerp(f.fg.position.x, tx, 0.09);
        f.fg.position.y = lerp(f.fg.position.y, ty, 0.09);
        f.fg.position.z = lerp(f.fg.position.z, selected ? 2.5 : 0, 0.09);
        f.fg.scale.setScalar(lerp(f.fg.scale.x, s, 0.09));
        f.fg.rotation.z = Math.sin(t * 0.7 + i) * 0.015;
        f.fg.visible = !dimmed;
      });
      if (t - lastDraw > 0.08) {
        lastDraw = t;
        frames.forEach((f) => drawBird(f, t));
      }
    },
    dispose: () => frames.forEach((f) => { f.tex.dispose(); f.build.dispose(); }),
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
  lid.position.set(3.6, 0.9, -1.3);
  lid.rotation.z = -0.35;
  box.add(front, title, side, lid);
  box.position.set(0, -ROOM_H * 0.22, 0.2);
  group.add(box);

  const tissue = new THREE.Mesh(
    new THREE.PlaneGeometry(6.2, 0.45),
    new THREE.MeshStandardMaterial({ color: '#f8f5ef', roughness: 0.95, side: THREE.DoubleSide }),
  );
  tissue.position.set(0, 0.72, -0.15);
  box.add(tissue);

  const cards = STORIES.map((_, i) => {
    const [c, x] = makeCanvas(256, 320);
    x.fillStyle = '#ffffff';
    x.fillRect(0, 0, 256, 320);
    const g = x.createLinearGradient(0, 24, 256, 270);
    g.addColorStop(0, STORIES[i].color);
    g.addColorStop(1, '#1b1715');
    x.fillStyle = g;
    x.fillRect(18, 20, 220, 232);
    x.globalAlpha = 0.25;
    for (let k = 0; k < 12; k++) {
      x.fillStyle = k % 2 ? '#ffffff' : '#000000';
      x.fillRect(18 + (k * 37) % 210, 20 + (k * 61) % 220, 60, 4);
    }
    x.globalAlpha = 1;
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9, 2.4),
      new THREE.MeshBasicMaterial({ map: canvasTexture(c), side: THREE.DoubleSide }),
    );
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
  const big = createBigWord('SUPERSHOES', '#e8503a', api.width * 1.3, ROOM_H * 0.5, -2.6);
  big.mesh.position.y = ROOM_H * 0.12;
  group.add(bg.mesh, big.mesh);

  const COUNT = 26;
  const geo = createShoeSilhouette();
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.55 });
  const inst = new THREE.InstancedMesh(geo, mat, COUNT);
  inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(inst);
  const dummy = new THREE.Object3D();
  const c = new THREE.Color();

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
    c.set(SHOES[i].palette.main);
    inst.setColorAt(n, c);
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    dropCount = n + 1;
  };

  return {
    group,
    resize: () => {
      big.mesh.scale.set(api.width / 13.5, 1, 1);
    },
    pointerDown: (nx, ny) => {
      if (!world) return;
      api.raycaster.setFromCamera(new THREE.Vector2(nx * 2 - 1, -(ny * 2 - 1)), api.camera);
      const hits = api.raycaster.intersectObject(inst);
      if (hits.length && hits[0].instanceId !== undefined) {
        const i = hits[0].instanceId;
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
      const sc = Math.min(api.width / 13.5, 1.05);
      bodies.forEach((b, i) => {
        const p = b.translation();
        const r = b.rotation();
        dummy.position.set(p.x, p.y, p.z);
        dummy.quaternion.set(r.x, r.y, r.z, r.w);
        dummy.scale.setScalar(sc * 0.62);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      });
      inst.count = bodies.length;
      inst.instanceMatrix.needsUpdate = true;
    },
    dispose: () => { geo.dispose(); mat.dispose(); big.dispose(); world?.free(); },
  };
}
