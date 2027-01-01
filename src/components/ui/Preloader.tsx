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
    let navTX: number | null = null;
    let navTY = 32;
    let navScale = 0.16;
    const draw = (now: number) => {
      const t = (now - start) / 1000;
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#17120f';

      // target: the real nav logo (same mark) position, measured on first flip frame
      const navX = navTX ?? 66;
      const navY = navTY;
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
          if (navTX === null) {
            const r = document.querySelector('.brand-logo')?.getBoundingClientRect();
            if (r) {
              navTX = r.left + r.width / 2;
              navTY = r.top + r.height / 2;
              navScale = Math.max(0.12, r.width / 360);
            } else {
              navTX = 66;
            }
          }
          const f = Math.min(1, (t - flipStart) / 0.65);
          const e = f * f * (3 - 2 * f);
          x = lerp(cx - 30, navTX, e);
          y = lerp(cy, navTY, e);
          scale = lerp(1, navScale, e);
          rot = -Math.PI * 2 * e;
          alpha = f > 0.85 ? 1 - (f - 0.85) / 0.15 : 1;
        }
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(x, y + bend * 6);
        ctx.rotate(rot + bend * 0.4);
        ctx.scale(scale, scale);
        // same logo geometry as BrandLogo (224x78), drawn at 360 units wide
        ctx.scale(360 / 224, 360 / 224);
        ctx.translate(-112, -39);
        // tapered wing (two filled feathers), matching BrandLogo
        ctx.beginPath();
        ctx.moveTo(118, 22);
        ctx.quadraticCurveTo(162, 2, 211, 10);
        ctx.quadraticCurveTo(166, 8, 129, 28);
        ctx.quadraticCurveTo(120, 30, 118, 22);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = alpha * 0.75;
        ctx.beginPath();
        ctx.moveTo(134, 29);
        ctx.quadraticCurveTo(169, 14, 203, 17);
        ctx.quadraticCurveTo(171, 21, 140, 33);
        ctx.quadraticCurveTo(134, 33, 134, 29);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.moveTo(10, 46);
        ctx.bezierCurveTo(52, 58, 142, 62, 206, 42);
        ctx.lineTo(200, 34);
        ctx.bezierCurveTo(132, 50, 60, 48, 16, 37);
        ctx.closePath();
        ctx.fill();
        ctx.save();
        ctx.translate(104, 0);
        ctx.transform(1, 0, -0.176, 1, 0, 0);
        ctx.font = '30px "Anton", Impact, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        const tw = ctx.measureText('SUPERBIRD').width || 176;
        ctx.scale(176 / tw, 1);
        ctx.translate(-104, 0);
        ctx.globalAlpha = alpha * build;
        ctx.fillText('SUPERBIRD', 104, 34);
        ctx.font = '14px "Archivo Black", Impact, sans-serif';
        ctx.fillText('S H O E S', 112, 72);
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
