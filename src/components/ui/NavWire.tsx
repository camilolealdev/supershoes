'use client';

import { useEffect, useRef, useState } from 'react';
import { SCREENS, SHOES, formatCOP } from '@/data/shoes';
import { useShop, bagCount } from '@/store/useShop';
import { useScrollMap } from '@/lib/useScrollMap';
import { scrollToScreen } from '@/lib/stage';

export function BrandLogo({ color = '#17120f', compact = false }: { color?: string; compact?: boolean }) {
  return (
    <svg viewBox={compact ? '0 0 224 64' : '0 0 224 78'} className="brand-logo" role="img" aria-label="Superbird Shoes">
      {/* tapered wing sweeping over BIRD: two feathers, pointed tip */}
      <path d="M118 22 Q162 2 211 10 Q166 8 129 28 Q120 30 118 22 Z" fill={color} />
      <path d="M134 29 Q169 14 203 17 Q171 21 140 33 Q134 33 134 29 Z" fill={color} opacity="0.75" />
      <text
        x="104" y="34" textAnchor="middle" fill={color}
        fontFamily="Anton, Impact, sans-serif" fontSize="30"
        textLength="176" lengthAdjust="spacingAndGlyphs"
        transform="translate(104 0) skewX(-10) translate(-104 0)"
      >
        SUPERBIRD
      </text>
      <path d="M10 46 C52 58 142 62 206 42 L200 34 C132 50 60 48 16 37 Z" fill={color} />
      {!compact && (
        <text
          x="112" y="72" textAnchor="middle" fill={color} opacity="0.85"
          fontFamily="'Archivo Black', Impact, sans-serif" fontSize="14" letterSpacing="7"
        >
          SHOES
        </text>
      )}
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
  const dark = m.cam < 0.88;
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

  // wire points with a gentle centered sag + pluck oscillation
  const sag = 8 + pluck * 8;
  const wirePath = `M 190 28 Q 750 ${28 + sag} 1440 28`;

  return (
    <header className={`nav-wire ${dark ? 'is-dark' : ''}`}>
      <button className="nav-logo-btn" onClick={() => scrollToScreen(0)} aria-label="Ir al inicio">
        <BrandLogo compact color={dark ? '#f9e9df' : '#17120f'} />
      </button>

      <svg className="nav-svg" viewBox="0 0 1500 70" preserveAspectRatio="none" aria-hidden="true">
        <path d={wirePath} fill="none" stroke={color} strokeWidth="1.6" opacity="0.75" vectorEffect="non-scaling-stroke" />
        <line x1="150" y1="28" x2="192" y2="28" stroke={color} strokeWidth="1.6" opacity="0.75" vectorEffect="non-scaling-stroke" />
        <line x1="1440" y1="28" x2="1500" y2="28" stroke={color} strokeWidth="1.6" opacity="0.75" vectorEffect="non-scaling-stroke" />
      </svg>

      <nav className="nav-words" aria-label="Secciones">
        {SCREENS.map((s, i) => (
          <button
            key={s.id}
            className={`nav-word ${active === i ? 'active' : ''}`}
            style={{ color, left: `calc(18% + ${i} * (74% / 7))` }}
            onClick={() => { setMenuOpen(false); scrollToScreen(i); }}
          >
            {s.label}
          </button>
        ))}
      </nav>

      <div
        className="nav-bird"
        style={{
          left: `calc(18% + ${active} * (74% / 7))`,
          transform: `translateX(-58%) translateY(${-Math.sin(pluck * Math.PI) * 4}px)`,
        }}
      >
        <Bird />
      </div>

      <button className="nav-bag" onClick={() => setBagOpen(true)} aria-label={`Bolso, ${count} pares`}>
        <svg viewBox="0 0 40 46" width="34" height="40">
          <path d="M11 14 L11 10 A9 9 0 0 1 29 10 L29 14" fill="none" stroke={color} strokeWidth="3" />
          <path d="M5 14 L35 14 L32 43 L8 43 Z" fill={color} />
        </svg>
        <span key={count}>{count}</span>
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
