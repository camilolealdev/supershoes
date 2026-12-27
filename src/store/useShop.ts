'use client';

import { create } from 'zustand';
import { SHOES, type ScreenId } from '@/data/shoes';

export interface BagItem {
  key: string;
  shoeId: string;
  size: number;
  qty: number;
}

interface ShopState {
  activeShoe: number;      // shoe shown in Elige / Mira
  chosenShoe: number;      // shoe that flies down the page
  size: number;
  screen: number;          // 0..7
  screenId: ScreenId;
  bag: BagItem[];
  bagOpen: boolean;
  packing: number;         // timestamp trigger for packing animation
  packingShoe: number;
  packingSize: number;
  ballMode: 'sphere' | 'wall' | 'pick';
  ballFilter: 'todo' | 'botas' | 'baratas' | 'altas' | 'bajas';
  ballPick: number | null;
  portrait: string | null;
  storyIndex: number;
  storyBack: boolean;
  stepIndex: number;
  lineTarget: number;
  lineFront: number;
  nestDrop: number;
  reducedMotion: boolean;

  setActiveShoe: (i: number) => void;
  chooseShoe: (i: number) => void;
  setSize: (n: number) => void;
  setScreen: (i: number) => void;
  setBagOpen: (v: boolean) => void;
  addToBag: (shoeIndex?: number, size?: number) => void;
  changeQty: (key: string, delta: number) => void;
  setBallMode: (m: 'sphere' | 'wall' | 'pick') => void;
  setBallFilter: (f: 'todo' | 'botas' | 'baratas' | 'altas' | 'bajas') => void;
  setBallPick: (i: number | null) => void;
  setPortrait: (id: string | null) => void;
  setStoryIndex: (i: number) => void;
  setStoryBack: (v: boolean) => void;
  setStepIndex: (i: number) => void;
  setLineTarget: (i: number) => void;
  setLineFront: (i: number) => void;
  dropAnother: () => void;
  setReducedMotion: (v: boolean) => void;
}

export const useShop = create<ShopState>((set, get) => ({
  activeShoe: 0,
  chosenShoe: 0,
  size: 38,
  screen: 0,
  screenId: 'elige',
  bag: [],
  bagOpen: false,
  packing: 0,
  packingShoe: 0,
  packingSize: 38,
  ballMode: 'sphere',
  ballFilter: 'todo',
  ballPick: null,
  portrait: null,
  storyIndex: 0,
  storyBack: false,
  stepIndex: 0,
  lineTarget: 0,
  lineFront: 0,
  nestDrop: 0,
  reducedMotion: false,

  setActiveShoe: (i) => {
    const n = ((i % SHOES.length) + SHOES.length) % SHOES.length;
    set({ activeShoe: n, chosenShoe: n });
  },
  chooseShoe: (i) => set({ chosenShoe: i, activeShoe: i }),
  setSize: (size) => set({ size }),
  setScreen: (i) => set({ screen: i, screenId: (['elige','mira','fila','camina','bola','retratos','historias','nido'] as ScreenId[])[i] ?? 'elige' }),
  setBagOpen: (bagOpen) => set({ bagOpen }),
  addToBag: (shoeIndex, size) => {
    const s = get();
    const idx = shoeIndex ?? s.chosenShoe;
    const sz = size ?? s.size;
    const shoe = SHOES[idx];
    const key = `${shoe.id}-${sz}`;
    const bag = [...s.bag];
    const found = bag.find((b) => b.key === key);
    if (found) found.qty += 1;
    else bag.push({ key, shoeId: shoe.id, size: sz, qty: 1 });
    set({ bag, packing: Date.now(), packingShoe: idx, packingSize: sz });
  },
  changeQty: (key, delta) =>
    set((s) => ({
      bag: s.bag
        .map((b) => (b.key === key ? { ...b, qty: b.qty + delta } : b))
        .filter((b) => b.qty > 0),
    })),
  setBallMode: (ballMode) => set({ ballMode }),
  setBallFilter: (ballFilter) => set({ ballFilter }),
  setBallPick: (ballPick) => set({ ballPick }),
  setPortrait: (portrait) => set({ portrait }),
  setStoryIndex: (storyIndex) => set({ storyIndex }),
  setStoryBack: (storyBack) => set({ storyBack }),
  setStepIndex: (stepIndex) => set({ stepIndex }),
  setLineTarget: (lineTarget) => set({ lineTarget }),
  setLineFront: (lineFront) => set((s) => (s.lineFront === lineFront ? s : { lineFront })),
  dropAnother: () => set((s) => ({ nestDrop: s.nestDrop + 1 })),
  setReducedMotion: (reducedMotion) => set({ reducedMotion }),
}));

export const bagCount = (bag: BagItem[]): number => bag.reduce((n, b) => n + b.qty, 0);
export const bagTotal = (bag: BagItem[]): number =>
  bag.reduce((sum, b) => sum + (SHOES.find((s) => s.id === b.shoeId)?.price ?? 0) * b.qty, 0);
