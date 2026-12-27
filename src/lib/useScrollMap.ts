'use client';

import { useEffect, useState } from 'react';
import { mapScroll, type ScrollMap } from '@/lib/stage';

export function useScrollMap(): ScrollMap {
  const [m, setM] = useState<ScrollMap>({ cam: 0, room: 0, hold: 0, trans: 0, p: 0 });
  useEffect(() => {
    let lastCam = -1;
    let lastHold = -1;
    const onScroll = (e: Event) => {
      const next = (e as CustomEvent<ScrollMap>).detail;
      if (Math.abs(next.cam - lastCam) > 0.015 || Math.abs(next.hold - lastHold) > 0.04) {
        lastCam = next.cam;
        lastHold = next.hold;
        setM(next);
      }
    };
    window.addEventListener('supershoes:scroll', onScroll);
    setM(mapScroll(window.scrollY / window.innerHeight));
    return () => window.removeEventListener('supershoes:scroll', onScroll);
  }, []);
  return m;
}
