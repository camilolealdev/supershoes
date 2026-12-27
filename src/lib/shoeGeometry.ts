import * as THREE from 'three';
import { SHOES, type Shoe } from '@/data/shoes';

const LEN = 2.5; // heel -1.25 -> toe +1.25
const X0 = -1.25;
const NX = 34;
const NTH = 18;

function interp(points: [number, number][], t: number): number {
  if (t <= points[0][0]) return points[0][1];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, av] = points[i];
    const [b, bv] = points[i + 1];
    if (t <= b) {
      const u = (t - a) / (b - a || 1);
      const s = u * u * (3 - 2 * u);
      return av + (bv - av) * s;
    }
  }
  return points[points.length - 1][1];
}

const WIDTH_PTS: [number, number][] = [
  [0, 0.001], [0.03, 0.22], [0.10, 0.31], [0.22, 0.33],
  [0.40, 0.34], [0.60, 0.47], [0.78, 0.45], [0.91, 0.33],
  [0.97, 0.17], [1, 0.001],
];

const SOLE_TOP_PTS: [number, number][] = [
  [0, 0.18], [0.5, 0.19], [0.8, 0.2], [1, 0.16],
];

const BASE_TOP_PTS: [number, number][] = [
  [0, 0.24], [0.05, 0.72], [0.15, 0.92], [0.28, 0.86],
  [0.42, 0.70], [0.58, 0.57], [0.78, 0.43], [0.92, 0.29], [1, 0.19],
];

const BOOT_PTS: [number, number][] = [
  [0, 0.28], [0.04, 1.18], [0.09, 1.48], [0.24, 1.44],
  [0.32, 1.18], [0.39, 0.80], [0.48, 0.68], [0.62, 0.56],
  [0.80, 0.42], [0.94, 0.28], [1, 0.19],
];

const HIGH_PTS: [number, number][] = [
  [0, 0.26], [0.04, 0.98], [0.10, 1.18], [0.25, 1.12],
  [0.34, 0.88], [0.44, 0.69], [0.60, 0.56], [0.80, 0.42],
  [0.94, 0.28], [1, 0.19],
];

export function footprintWidth(t: number): number {
  return interp(WIDTH_PTS, t);
}

export function soleBottom(t: number): number {
  const toe = Math.max(0, (t - 0.78) / 0.22);
  const heel = Math.max(0, (0.08 - t) / 0.08);
  return 0.05 * toe * toe + 0.015 * heel * heel;
}

export function soleTop(t: number): number {
  return interp(SOLE_TOP_PTS, t) + soleBottom(t);
}

export function upperTop(shoe: Shoe, t: number): number {
  const pts = shoe.cut === 'bota' ? BOOT_PTS : shoe.cut === 'alta' ? HIGH_PTS : BASE_TOP_PTS;
  return interp(pts, t);
}

/** Build a closed lofted mesh from cross-section rings along X. */
function loft(
  xFrom: number,
  xTo: number,
  yBottom: (t: number) => number,
  yTop: (t: number) => number,
  width: (t: number) => number,
  widthScale = 1,
  flatBottom = true,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const ringSize = NTH + 1;

  for (let i = 0; i <= NX; i++) {
    const t = xFrom + (xTo - xFrom) * (i / NX);
    const x = X0 + LEN * t;
    const w = width(t) * widthScale;
    const yb = yBottom(t);
    const yt = Math.max(yb + 0.01, yTop(t));
    const h = yt - yb;
    for (let j = 0; j <= NTH; j++) {
      const th = (j / NTH) * Math.PI * 2;
      const z = w * Math.cos(th);
      const s = 0.5 + 0.5 * Math.sin(th);
      const y = yb + h * (flatBottom ? Math.pow(s, 0.72) : s);
      positions.push(x, y, z);
      uvs.push(t, j / NTH);
    }
  }
  for (let i = 0; i < NX; i++) {
    for (let j = 0; j < NTH; j++) {
      const a = i * ringSize + j;
      const b = (i + 1) * ringSize + j;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  // caps
  const startCenter = positions.length / 3;
  positions.push(X0 + LEN * xFrom, (yBottom(xFrom) + yTop(xFrom)) / 2, 0);
  uvs.push(xFrom, 0.5);
  const endCenter = positions.length / 3;
  positions.push(X0 + LEN * xTo, (yBottom(xTo) + yTop(xTo)) / 2, 0);
  uvs.push(xTo, 0.5);
  for (let j = 0; j < NTH; j++) {
    indices.push(startCenter, j + 1, j);
    const last = NX * ringSize;
    indices.push(endCenter, last + j, last + j + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function makeTexture(shoe: Shoe): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = shoe.palette.main;
  ctx.fillRect(0, 0, 512, 512);

  const { accent, main } = shoe.palette;
  switch (shoe.pattern) {
    case 'rayas': {
      ctx.fillStyle = accent;
      for (let i = -512; i < 1024; i += 78) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + 34, 0);
        ctx.lineTo(i + 34 + 210, 512);
        ctx.lineTo(i + 210, 512);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case 'dientes': {
      ctx.strokeStyle = accent;
      ctx.lineWidth = 26;
      ctx.lineJoin = 'miter';
      for (let row = -40; row < 600; row += 96) {
        ctx.beginPath();
        for (let x = -40; x <= 560; x += 64) {
          const y = row + ((x / 64) % 2 === 0 ? 0 : 48);
          if (x === -40) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      break;
    }
    case 'bloques': {
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(210, 0);
      ctx.lineTo(150, 512);
      ctx.lineTo(0, 512);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(230, 0, 95, 512);
      ctx.globalAlpha = 1;
      break;
    }
    case 'rombos': {
      ctx.strokeStyle = accent;
      ctx.lineWidth = 10;
      for (let i = -512; i < 1024; i += 64) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 512, 512); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(i, 512); ctx.lineTo(i + 512, 0); ctx.stroke();
      }
      break;
    }
    case 'malla': {
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.55;
      for (let y = 0; y < 512; y += 14) {
        for (let x = 0; x < 512; x += 14) {
          ctx.beginPath();
          ctx.arc(x + (y % 28 ? 7 : 0), y, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      break;
    }
    default: {
      // leather grain
      ctx.globalAlpha = 0.06;
      for (let i = 0; i < 1800; i++) {
        ctx.fillStyle = i % 2 ? '#ffffff' : '#000000';
        ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
      }
      ctx.globalAlpha = 1;
      break;
    }
  }
  // fine grain over every pattern
  ctx.globalAlpha = 0.05;
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = i % 2 ? '#ffffff' : '#000000';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 1.5, 1.5);
  }
  ctx.globalAlpha = 1;
  // subtle seam stitching band
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(0, 386);
  ctx.bezierCurveTo(170, 368, 340, 396, 512, 372);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

let grainMap: THREE.CanvasTexture | null = null;
function getGrainMap(): THREE.CanvasTexture {
  if (grainMap) return grainMap;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(256, 256);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 118 + Math.round((Math.random() - 0.5) * 70);
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  // fine leather pores
  ctx.globalAlpha = 0.35;
  for (let k = 0; k < 900; k++) {
    ctx.fillStyle = k % 2 ? '#ffffff' : '#000000';
    ctx.beginPath();
    ctx.arc(Math.random() * 256, Math.random() * 256, 0.8 + Math.random() * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  grainMap = new THREE.CanvasTexture(c);
  grainMap.wrapS = grainMap.wrapT = THREE.RepeatWrapping;
  grainMap.repeat.set(4, 3);
  return grainMap;
}

function tube(points: THREE.Vector3[], radius: number, material: THREE.Material, seg = 14): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points);
  return new THREE.Mesh(new THREE.TubeGeometry(curve, seg, radius, 6, false), material);
}

export interface ShoeBuild {
  group: THREE.Group;
  parts: {
    upper: THREE.Group;
    sock: THREE.Group;
    footbed: THREE.Group;
    springs: THREE.Group;
    sole: THREE.Group;
  };
  explode: (amount: number) => void;
  dispose: () => void;
}

const geometriesCache = new Map<string, {
  upper: THREE.BufferGeometry;
  sock: THREE.BufferGeometry;
  footbed: THREE.BufferGeometry;
  sole: THREE.BufferGeometry;
}>();

function baseGeometries(shoe: Shoe) {
  const key = shoe.cut;
  if (!geometriesCache.has(key)) {
    geometriesCache.set(key, {
      upper: loft(0.01, 0.99, (t) => soleTop(t) - 0.025, (t) => upperTop(shoe, t), footprintWidth, 0.93),
      sock: loft(0.04, 0.92, (t) => soleTop(t) + 0.02, (t) => upperTop(shoe, t) - 0.06, footprintWidth, 0.78),
      footbed: loft(0.04, 0.96, (t) => soleTop(t) - 0.01, (t) => soleTop(t) + 0.075, footprintWidth, 0.87),
      sole: loft(0.005, 0.995, soleBottom, soleTop, footprintWidth, 1.0),
    });
  }
  return geometriesCache.get(key)!;
}

export function createShoe(shoe: Shoe, detail: 'full' | 'light' = 'full'): ShoeBuild {
  const group = new THREE.Group();
  const geos = baseGeometries(shoe);
  const disposables: (THREE.BufferGeometry | THREE.Material | THREE.Texture)[] = [];

  const grain = detail === 'full' ? getGrainMap() : null;
  const upperMat = new THREE.MeshPhysicalMaterial({
    color: detail === 'light' ? shoe.palette.main : '#ffffff',
    map: detail === 'full' ? makeTexture(shoe) : null,
    bumpMap: grain,
    bumpScale: 0.022,
    roughness: 0.48,
    metalness: 0.02,
    clearcoat: 0.22,
    clearcoatRoughness: 0.46,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: shoe.palette.sole,
    bumpMap: grain,
    bumpScale: 0.012,
    roughness: 0.72,
    metalness: 0.02,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: shoe.palette.accent, roughness: 0.72,
  });
  const sockMat = new THREE.MeshStandardMaterial({
    color: shoe.palette.main, bumpMap: grain, bumpScale: 0.015, roughness: 0.86,
  });
  const footbedMat = new THREE.MeshStandardMaterial({
    color: '#f3eee4', roughness: 0.88,
  });
  const springMat = new THREE.MeshStandardMaterial({
    color: shoe.palette.sun, roughness: 0.55, metalness: 0.1,
  });
  const laceMat = new THREE.MeshStandardMaterial({
    color: shoe.palette.lace, roughness: 0.9,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: '#c8c2b6', roughness: 0.3, metalness: 0.85,
  });
  disposables.push(upperMat, soleMat, accentMat, sockMat, footbedMat, springMat, laceMat, metalMat);
  if (upperMat.map) disposables.push(upperMat.map);

  const upper = new THREE.Group();
  const sock = new THREE.Group();
  const footbed = new THREE.Group();
  const springs = new THREE.Group();
  const sole = new THREE.Group();
  group.add(sole, springs, footbed, sock, upper);

  const upperMesh = new THREE.Mesh(geos.upper, upperMat);
  upperMesh.castShadow = true;
  upperMesh.receiveShadow = true;
  upper.add(upperMesh);

  const soleMesh = new THREE.Mesh(geos.sole, soleMat);
  soleMesh.castShadow = true;
  soleMesh.receiveShadow = true;
  sole.add(soleMesh);

  const sockMesh = new THREE.Mesh(geos.sock, sockMat);
  sock.add(sockMesh);
  const footbedMesh = new THREE.Mesh(geos.footbed, footbedMat);
  footbed.add(footbedMesh);

  // ribbed cushioning
  const ribGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.12, 8);
  disposables.push(ribGeo);
  for (let i = 0; i < 13; i++) {
    const t = 0.1 + (i / 12) * 0.8;
    const x = X0 + LEN * t;
    const w = footprintWidth(t) * 0.78;
    for (const side of [-1, 1]) {
      const rib = new THREE.Mesh(ribGeo, springMat);
      rib.position.set(x, soleTop(t) + 0.07, side * w * 0.65);
      springs.add(rib);
    }
  }

  if (detail === 'full') {
    // dark interior + padded collar at the ankle opening
    const tCollar = 0.16;
    const cx = X0 + LEN * tCollar;
    const cy = upperTop(shoe, tCollar) - 0.02;
    const cw = footprintWidth(tCollar) * 0.62;
    const interiorGeo = new THREE.CircleGeometry(1, 24);
    const interior = new THREE.Mesh(interiorGeo, new THREE.MeshBasicMaterial({ color: '#191513' }));
    interior.rotation.x = -Math.PI / 2;
    interior.scale.set(0.42, cw, 1);
    interior.position.set(cx, cy + 0.005, 0);
    upper.add(interior);
    disposables.push(interiorGeo, interior.material as THREE.Material);

    const collarPoints: THREE.Vector3[] = [];
    for (let i = 0; i <= 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      collarPoints.push(new THREE.Vector3(cx + Math.cos(a) * 0.42, cy + 0.025 + Math.sin(a * 2) * 0.012, Math.sin(a) * cw));
    }
    const collar = tube(collarPoints, shoe.cut === 'baja' ? 0.055 : 0.08, accentMat, 32);
    collar.castShadow = true;
    upper.add(collar);
    disposables.push(collar.geometry);

    // tongue
    const tongueGeo = new THREE.PlaneGeometry(0.44, 0.75, 6, 8);
    const pos = tongueGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      pos.setZ(i, -0.06 * Math.cos((y / 0.75) * Math.PI));
    }
    tongueGeo.computeVertexNormals();
    const tongue = new THREE.Mesh(tongueGeo, sockMat);
    tongue.rotation.set(-Math.PI * 0.36, 0, -0.25);
    tongue.position.set(-0.28, upperTop(shoe, 0.38) + 0.02, 0);
    upper.add(tongue);
    disposables.push(tongueGeo);

    // laces + eyelets
    const eyeletGeo = new THREE.TorusGeometry(0.036, 0.011, 6, 12);
    disposables.push(eyeletGeo);
    const rows = 5;
    for (let r = 0; r < rows; r++) {
      const t = 0.36 + r * 0.068;
      const x = X0 + LEN * t;
      const y = upperTop(shoe, t) + 0.012;
      const z = footprintWidth(t) * 0.42;
      for (const side of [-1, 1]) {
        const eye = new THREE.Mesh(eyeletGeo, metalMat);
        eye.position.set(x, y, side * z);
        eye.rotation.x = Math.PI / 2;
        upper.add(eye);
      }
      if (r < rows - 1) {
        const t2 = 0.36 + (r + 1) * 0.068;
        const x2 = X0 + LEN * t2;
        const y2 = upperTop(shoe, t2) + 0.025;
        const z2 = footprintWidth(t2) * 0.42;
        for (const side of [-1, 1]) {
          const lace = tube([
            new THREE.Vector3(x, y, side * z),
            new THREE.Vector3((x + x2) / 2, (y + y2) / 2 + 0.035, 0),
            new THREE.Vector3(x2, y2, -side * z2),
          ], 0.017, laceMat, 10);
          upper.add(lace);
          disposables.push(lace.geometry);
        }
      }
    }

    // stitch line along the sole seam (both sides)
    for (const side of [-1, 1]) {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 18; i++) {
        const t = 0.04 + (i / 18) * 0.92;
        pts.push(new THREE.Vector3(X0 + LEN * t, soleTop(t) + 0.035, side * footprintWidth(t) * 0.95));
      }
      const stitch = tube(pts, 0.008, new THREE.MeshBasicMaterial({ color: '#fff9ee' }), 28);
      upper.add(stitch);
      disposables.push(stitch.geometry, stitch.material as THREE.Material);
    }

    // tread blocks under sole
    const treadGeo = new THREE.BoxGeometry(0.09, 0.02, 0.16);
    disposables.push(treadGeo);
    for (let i = 0; i < 11; i++) {
      const t = 0.1 + (i / 10) * 0.8;
      const block = new THREE.Mesh(treadGeo, accentMat);
      block.position.set(X0 + LEN * t, soleBottom(t) + 0.004, 0);
      sole.add(block);
    }

    // big strap for high-top / boot
    if (shoe.cut !== 'baja') {
      const t = 0.24;
      const x = X0 + LEN * t;
      const w = footprintWidth(t) * 1.02;
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 20; i++) {
        const a = (i / 20) * Math.PI * 2;
        pts.push(new THREE.Vector3(x, soleTop(t) + 0.52 + Math.cos(a) * 0.11, Math.sin(a) * w));
      }
      const strap = tube(pts, 0.075, accentMat, 28);
      upper.add(strap);
      disposables.push(strap.geometry);
    }
  }

  // plate under the shoe (used in Look / Line)
  const plateGeo = new THREE.CylinderGeometry(1.55, 1.58, 0.12, 64);
  const plateMat = new THREE.MeshStandardMaterial({
    color: shoe.palette.plate, roughness: 0.5, metalness: 0.05,
  });
  const plate = new THREE.Mesh(plateGeo, plateMat);
  plate.position.set(0, -0.08, 0);
  plate.receiveShadow = true;
  plate.visible = false;
  group.add(plate);
  disposables.push(plateGeo, plateMat);

  const showLayers = (a: number) => {
    upper.position.y = a * 1.85;
    sock.position.y = a * 1.12;
    footbed.position.y = a * 0.62;
    springs.position.y = a * 0.28;
    sole.position.y = 0;
    const open = a > 0.03;
    sock.visible = open;
    footbed.visible = open;
    springs.visible = open;
  };
  showLayers(0);
  group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; }
  });

  return {
    group,
    parts: { upper, sock, footbed, springs, sole },
    explode: showLayers,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}

/** One merged low-poly shoe silhouette for InstancedMesh walls (Ball / Nest). */
export function createShoeSilhouette(): THREE.BufferGeometry {
  const shoe = SHOES[0];
  const upper = loft(0.01, 0.99, (t) => soleTop(t) - 0.02, (t) => upperTop(shoe, t), footprintWidth, 0.93);
  const sole = loft(0.005, 0.995, soleBottom, soleTop, footprintWidth, 1.0);
  // merge manually via simple concatenation of non-indexed geometry
  const a = upper.toNonIndexed();
  const b = sole.toNonIndexed();
  const pa = a.getAttribute('position').array as Float32Array;
  const pb = b.getAttribute('position').array as Float32Array;
  const merged = new Float32Array(pa.length + pb.length);
  merged.set(pa, 0);
  merged.set(pb, pa.length);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(merged, 3));
  geo.computeVertexNormals();
  upper.dispose(); sole.dispose(); a.dispose(); b.dispose();
  return geo;
}
