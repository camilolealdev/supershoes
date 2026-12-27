'use client';

import { useEffect, useRef, useState } from 'react';
import { SCREENS, SHOES, formatCOP } from '@/data/shoes';
import { useShop, bagCount } from '@/store/useShop';
import { useScrollMap } from '@/lib/useScrollMap';
import { scrollToScreen } from '@/lib/stage';

export function BrandLogo({ color = '#17120f' }: { color?: string }) {
  return (
    <svg viewBox="0 0 180 62" className="brand-logo" role="img" aria-label="Supershoes">
      <path d="M8 44 C28 56 118 60 170 39 L163 31 C110 49 32 45 12 34 Z" fill={color} />
      <text x="88" y="34" textAnchor="middle" fill={color} fontFamily="Anton, Impact, sans-serif" fontSize="27" letterSpacing="-1.4" transform="skewX(-12) translate(18,0)">SUPERSHOES</text>
      <path d="M134 14 L140 4 M143 16 L152 8 M151 19 L162 14" stroke={color} strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

function Bird({ color = '#e2304a' }: { color?: string }) {
  return (
    <svg viewBox="0 0 44 34" className="wire-bird" aria-hidden="true">
      <path d="M6 24 C10 12 22 8 33 13 L42 10 L35 18 C34 26 25 30 16 28 L9 31 L11 25 Z" fill={color} />
      <circle cx="29" cy="15" r="1.8" fill="#fff" />
      <path d="M16 28 L13 34 M22 28 L21 34" stroke={color} strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export function NavWire() {
  const m = useScrollMap();
  const bag = useShop((s) => s.bag);
  const setBagOpen = useShop((s) => s.setBagOpen);
  const [menuOpen, setMenuOpen] = useState(false);
  const [pluck, setPluck] = useState(0);
  const active = Math.round(Math.min(7, Math.max(0, m.cam)));
  const dark = m.cam < 0.55;
  const color = dark ? '#f9e9df' : '#17120f';
  const prevActive = useRef(active);

  useEffect(() => {
    if (prevActive.current !== active) {
      prevActive.current = active;
      setPluck(1);
      const id = setInterval(() => setPluck((p) => Math.max(0, p - 0.08)), 32);
      return () => clearInterval(id);
    }
  }, [active]);

  const count = bagCount(bag);
  const total = bag.reduce((s, b) => s + (SHOES.find((x) => x.id === b.shoeId)?.price ?? 0) * b.qty, 0);

  // wire points with sag + pluck oscillation
  const sag = 14 + pluck * 10;
  const wirePath = `M 100 28 Q ${500} ${28 + sag} 1440 28`;

  return (
    <header className={`nav-wire ${dark ? 'is-dark' : ''}`}>
      <button className="nav-logo-btn" onClick={() => scrollToScreen(0)} aria-label="Ir al inicio">
        <BrandLogo color={dark ? '#f9e9df' : '#17120f'} />
      </button>

      <svg className="nav-svg" viewBox="0 0 1500 70" preserveAspectRatio="none" aria-hidden="true">
        <path d={wirePath} fill="none" stroke={color} strokeWidth="1.6" opacity="0.75" />
        <line x1="0" y1="28" x2="100" y2="28" stroke={color} strokeWidth="1.6" opacity="0.75" />
        <line x1="1440" y1="28" x2="1500" y2="28" stroke={color} strokeWidth="1.6" opacity="0.75" />
      </svg>

      <nav className="nav-words" aria-label="Secciones">
        {SCREENS.map((s, i) => (
          <button
            key={s.id}
            className={`nav-word ${active === i ? 'active' : ''}`}
            style={{ color }}
            onClick={() => { setMenuOpen(false); scrollToScreen(i); }}
          >
            {s.label}
          </button>
        ))}
      </nav>

      <div
        className="nav-bird"
        style={{
          left: `${8 + (active / 7) * 80}%`,
          transform: `translateX(-50%) translateY(${-Math.sin(pluck * Math.PI) * 12}px)`,
        }}
      >
        <Bird />
      </div>

      <button className="nav-bag" onClick={() => setBagOpen(true)} aria-label={`Bolso, ${count} pares`}>
        <svg viewBox="0 0 40 46" width="34" height="40">
          <path d="M11 14 L11 10 A9 9 0 0 1 29 10 L29 14" fill="none" stroke={color} strokeWidth="3" />
          <path d="M5 14 L35 14 L32 43 L8 43 Z" fill={color} />
        </svg>
        <span>{count}</span>
      </button>

      <button className="nav-menu-btn" style={{ color }} onClick={() => setMenuOpen((v) => !v)} aria-label="Menú">
        {menuOpen ? '✕' : '☰'}
      </button>

      {menuOpen && (
        <div className="nav-mobile-sheet">
          {SCREENS.map((s, i) => (
            <button key={s.id} onClick={() => { setMenuOpen(false); scrollToScreen(i); }}>
              {s.label}
            </button>
          ))}
        </div>
      )}

      {count > 0 && <div className="nav-bag-hint" style={{ color }}>{formatCOP(total)}</div>}
    </header>
  );
}
