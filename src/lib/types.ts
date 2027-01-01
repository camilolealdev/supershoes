import * as THREE from 'three';

export interface StageAPI {
  camera: THREE.PerspectiveCamera;
  scene: THREE.Scene;
  renderer: THREE.WebGLRenderer;
  width: number;   // visible world width at z = 0
  height: number;  // ROOM_H (one viewport)
  raycaster: THREE.Raycaster;
  reducedMotion: boolean;
  lookFocus: { layer: number; focus: number };
  lineFront: number;
  lineDragStart?: number;
  lineDragBase?: number;
  pointerDeltaX: number;
  pointerDeltaY: number;
  setBallPick: (index: number | null) => void;
  setPortrait: (id: string | null) => void;
  setStoryIndex: (i: number) => void;
  stepJump: number;
}

export interface Room {
  group: THREE.Group;
  resize: () => void;
  update: (t: number, dt: number, cam: number, hold: number, trans: number, active: boolean) => void;
  pointerDown?: (nx: number, ny: number, cam: number) => void;
  pointerMove?: (nx: number, ny: number, down: boolean) => void;
  pointerUp?: (nx: number, ny: number) => void;
  dispose?: () => void;
}
