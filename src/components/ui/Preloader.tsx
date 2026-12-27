'use client';

import { useEffect, useRef, useState } from 'react';

export function Preloader({ onDone }: { onDone: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const seen = sessionStorage.getItem('supershoes-intro');
    if (reduced || seen) {
      const id = setTimeout(() => { setGone(true); onDone(); }, 260);
      return () => clearTimeout(id);
    }
    const canvas = canvasRef.current!;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = window.innerWidth * dpr;
    canvas.height = window.innerHeight * dpr;
    const ctx = canvas.getContext('2d')!;
    ctx.scale(dpr, dpr);
    const W = window.innerWidth;
    const H = window.innerHeight;
    const cx = W * 0.5;
    const cy = H * 0.52;
    const start = performance.now();
    const shorten = (window as unknown as { __supershoesReady?: boolean }).__supershoesReady;

    let raf = 0;
    const draw = (now: number) => {
      const t = (now - start) / 1000;
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#17120f';

      // target: nav logo position
      const navX = 66;
      const navY = 38;
      const ready = (window as unknown as { __supershoesReady?: boolean }).__supershoesReady ?? shorten;
      const walkStart = 1.05;
      const flipStart = 1.45;

      let x = cx;
      let y = cy;
      let scale = 1;
      let rot = 0;
      let bend = 0;
      let alpha = 1;

      if (t < 0.38) {
        // ink drop falls and splashes into a sole
        const u = t / 0.38;
        const dropY = H * 0.08 + (cy + 20 - H * 0.08) * u * u;
        ctx.beginPath();
        ctx.ellipse(cx, dropY, 11, 22 - u * 8, 0, 0, Math.PI * 2);
        ctx.fill();
        if (u > 0.75) {
          const s = (u - 0.75) / 0.25;
          ctx.globalAlpha = Math.max(0, 1 - s);
          for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2;
            ctx.beginPath();
            ctx.arc(cx + Math.cos(a) * 90 * s, cy + 18 + Math.sin(a) * 22 * s, 4 * (1 - s), 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
        }
      } else {
        const build = Math.min(1, (t - 0.38) / 0.62);
        if (t >= walkStart && ready) {
          const step = Math.min(1, (t - walkStart) / 0.4);
          bend = Math.sin(step * Math.PI) * 0.18;
          x -= step * 30;
          y -= Math.sin(step * Math.PI) * 10;
        }
        if (t >= flipStart && ready) {
          const f = Math.min(1, (t - flipStart) / 0.65);
          const e = f * f * (3 - 2 * f);
          x = lerp(cx - 30, navX, e);
          y = lerp(cy, navY, e);
          scale = lerp(1, 0.16, e);
          rot = -Math.PI * 2 * e;
          alpha = f > 0.85 ? 1 - (f - 0.85) / 0.15 : 1;
        }
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(x, y);
        ctx.rotate(rot);
        ctx.scale(scale, scale);
        // sole outline bending at the ball of the foot
        ctx.beginPath();
        ctx.moveTo(-175, 36);
        ctx.bezierCurveTo(-120, 66 + bend * 40, 90, 68 - bend * 30, 185, 24);
        ctx.lineTo(172, 10);
        ctx.bezierCurveTo(60, 44 - bend * 20, -100, 44 + bend * 30, -168, 20);
        ctx.closePath();
        ctx.fill();
        // logo letters forming a shoe
        ctx.save();
        ctx.translate(0, -12 + bend * 10);
        ctx.transform(1, 0, -0.18 + bend * 0.3, 1, 0, 0);
        ctx.font = '900 56px "Anton", Impact, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.globalAlpha = build;
        ctx.fillText('SUPERSHOES', 0, 0);
        ctx.restore();
        ctx.restore();
      }

      const end = ready ? 2.25 : Math.min(3.2, t + 0.4);
      if (t < end) raf = requestAnimationFrame(draw);
      else {
        sessionStorage.setItem('supershoes-intro', '1');
        setGone(true);
        onDone();
      }
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [onDone]);

  if (gone) return null;
  return <canvas ref={canvasRef} className="preloader-canvas" aria-hidden="true" />;
}

function lerp(a: number, b: number, t: number) { return a + (b - a) * t; }
