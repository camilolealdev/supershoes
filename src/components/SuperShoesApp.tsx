'use client';

import { useEffect, useRef, useState } from 'react';
import { SCREENS, STORIES } from '@/data/shoes';
import { useShop } from '@/store/useShop';
import { ShoeStage } from '@/lib/stage';
import { useScrollMap } from '@/lib/useScrollMap';
import { clamp } from '@/lib/stageUtils';
import { Preloader } from '@/components/ui/Preloader';
import { NavWire } from '@/components/ui/NavWire';
import { BagPanel } from '@/components/ui/BagPanel';
import { ScreenOverlays } from '@/components/ui/ScreenOverlays';

const NOOP = () => {};

export function SuperShoesApp() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<ShoeStage | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const m = useScrollMap();

  useEffect(() => {
    if (!canvasRef.current) return;
    let stage: ShoeStage | null = null;
    try {
      stage = new ShoeStage(canvasRef.current);
      stageRef.current = stage;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
    const id = setTimeout(() => {
      (window as unknown as { __supershoesReady?: boolean }).__supershoesReady = true;
      setReady(true);
    }, 520);
    return () => { clearTimeout(id); stage?.dispose(); stageRef.current = null; };
  }, []);

  // Stories: every push of the wheel brings the next photo forward
  useEffect(() => {
    if (m.room !== 6) return;
    const idx = clamp(Math.floor(m.hold * STORIES.length), 0, STORIES.length - 1);
    if (useShop.getState().storyIndex !== idx) useShop.getState().setStoryIndex(idx);
  }, [m.room, m.hold]);

  return (
    <>
      <canvas ref={canvasRef} className="stage-canvas" aria-label="Escena 3D de Superbird Shoes" />
      <main className="scroll-track" aria-label="Recorrido Superbird Shoes">
        {SCREENS.map((s) => (
          <section key={s.id} id={s.id} className="screen-slot" style={{ height: `${s.height * 100}vh` }} aria-label={s.label} />
        ))}
      </main>
      <NavWire />
      <ScreenOverlays />
      <BagPanel />
      {!ready && <div className="first-frame-hint">SUPERBIRD SHOES · Elige un zapato y te acompaña.</div>}
      {error && <div className="stage-error">No se pudo iniciar la escena 3D: {error}</div>}
      <Preloader onDone={NOOP} />
    </>
  );
}
