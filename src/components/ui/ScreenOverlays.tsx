'use client';

import { useEffect, useRef, useState } from 'react';
import { BRAND, SHOES, SCREENS, STORIES, LAYERS, BIRD_INFO, formatCOP, birdPhoto, partCutPhoto } from '@/data/shoes';
import { useShop } from '@/store/useShop';
import { useScrollMap } from '@/lib/useScrollMap';
import { scrollToScreen, setScrollLocked } from '@/lib/stage';
import { clamp } from '@/lib/stageUtils';
import { BrandLogo } from '@/components/ui/NavWire';

/** Drag-to-spin turntable using the real product cutout (perspective rotateY). */
function Shoe360({ src, name }: { src: string; name: string }) {
  const [angle, setAngle] = useState(-18);
  const drag = useRef<{ x: number; a: number } | null>(null);
  return (
    <div className="shoe360">
      <div
        className="shoe360-stage"
        onPointerDown={(e) => { drag.current = { x: e.clientX, a: angle }; (e.target as HTMLElement).setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => { if (drag.current) setAngle(clamp(drag.current.a + (e.clientX - drag.current.x) * 0.45, -65, 65)); }}
        onPointerUp={() => { drag.current = null; }}
        onPointerCancel={() => { drag.current = null; }}
        role="img"
        aria-label={`${name}: arrastra para girar el zapato`}
      >
        <div className="shoe360-shadow" style={{ transform: `scaleX(${0.55 + Math.cos((angle * Math.PI) / 180) * 0.45})` }} />
        <img src={src} alt={name} draggable={false} style={{ transform: `rotateY(${angle}deg)` }} />
      </div>
      <div className="shoe360-bar">
        <span>360° · Arrastra para girar</span>
        <button onClick={() => setAngle(-18)} aria-label="Reiniciar vista">⟲ Vista</button>
      </div>
    </div>
  );
}

function Sizes({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <div className="sizes" role="group" aria-label="Tallas">
      {BRAND.sizes.map((s) => (
        <button key={s} className={value === s ? 'active' : ''} onClick={() => onChange(s)}>{s}</button>
      ))}
    </div>
  );
}

export function ScreenOverlays() {
  const m = useScrollMap();
  const st = useShop();
  const shoe = SHOES[st.activeShoe];
  const lineShoe = SHOES[st.lineFront] ?? shoe;
  const portraitShoe = SHOES.find((s) => s.id === st.portrait) ?? SHOES[0];
  const story = STORIES[st.storyIndex];
  const picked = st.ballPick !== null ? SHOES[st.ballPick] : null;
  const [email, setEmail] = useState('');
  const [thanks, setThanks] = useState(false);
  const [showShoeDesc, setShowShoeDesc] = useState(false);
  useEffect(() => { setShowShoeDesc(false); }, [st.portrait]);
  // While a ficha is open the background stays put: the card scrolls itself.
  useEffect(() => {
    const locked = st.portrait !== null || st.ballPick !== null;
    setScrollLocked(locked);
    return () => setScrollLocked(false);
  }, [st.portrait, st.ballPick]);
  const cutLabel = portraitShoe.cut === 'bota' ? 'Bota de caña alta' : portraitShoe.cut === 'alta' ? 'Caña alta' : 'Caña baja';

  const vis = (i: number) => {
    const o = clamp(1 - Math.abs(m.cam - i) * 3, 0, 1);
    return {
      opacity: o,
      // nunca capturar: los botones ya tienen pointer-events:auto por CSS y el
      // resto debe llegar al canvas (arrastre de Fila, giros, toques en Retratos)
      pointerEvents: 'none' as const,
      visibility: o > 0.02 ? ('visible' as const) : ('hidden' as const),
    };
  };
  const layer = clamp(Math.floor(m.hold * LAYERS.length), 0, LAYERS.length - 1);

  return (
    <div className="overlays">
      {/* 0 · ELIGE */}
      <section className="overlay-screen pick" style={vis(0)} aria-hidden={m.room !== 0} inert={m.room !== 0}>
        <div className="pick-copy">
          <p className="eyebrow" style={{ color: shoe.palette.headline }}>{shoe.bird.toUpperCase()}</p>
          <h1 style={{ color: shoe.palette.headline }}>
            <span>{shoe.headline[0]}</span>
            <span>{shoe.headline[1]}</span>
          </h1>
          <div className="pick-cta">
            <button className="pill" style={{ background: shoe.palette.headline, color: '#17120f' }} onClick={() => scrollToScreen(1)}>
              Comprar {shoe.name}
            </button>
            <span className="price-lg">{formatCOP(shoe.price)}</span>
          </div>
          <p className="dry-line">{shoe.line}</p>
        </div>
        <p className="pick-hint">Toca un color o desliza para cambiar el calzado</p>
        <div className="pick-dots">
          <button onClick={() => st.setActiveShoe(st.activeShoe - 1)} aria-label="Anterior">←</button>
          {SHOES.map((s, i) => (
            <button
              key={s.id}
              className={`dot ${i === st.activeShoe ? 'active' : ''}`}
              style={{ background: s.palette.main }}
              onClick={() => st.setActiveShoe(i)}
              aria-label={s.name}
            />
          ))}
          <button onClick={() => st.setActiveShoe(st.activeShoe + 1)} aria-label="Siguiente">→</button>
        </div>
      </section>

      {/* 1 · MIRA */}
      <section className="overlay-screen look" style={vis(1)} aria-hidden={m.room !== 1} inert={m.room !== 1}>
        <div className="look-head">
          <h2>{shoe.name}</h2>
          <p>{shoe.line}</p>
        </div>
        <svg className="layer-arrows" viewBox="0 0 1000 600" preserveAspectRatio="none" aria-hidden="true">
          {LAYERS.map((_, i) => {
            const left = i % 2 === 0;
            const y = (30 + i * 12.5 + 2.5) * 6;
            const x1 = left ? 240 : 760;
            const x2 = left ? 430 : 570;
            return (
              <path
                key={i}
                d={`M ${x1} ${y} C ${left ? 320 : 680} ${y}, ${left ? 360 : 640} ${y - 12}, ${x2} ${y - 12}`}
                fill="none"
                stroke={layer === i ? shoe.palette.main : '#17120f'}
                strokeWidth={layer === i ? 2.6 : 1.4}
                opacity={layer === i ? 1 : 0.45}
              />
            );
          })}
        </svg>
        <ul className="layer-list">
          {LAYERS.map((l, i) => (
            <li key={l.key} className={`${i % 2 === 0 ? 'left' : 'right'} ${layer === i ? 'active' : ''}`} style={{ top: `${30 + i * 12.5}%` }}>
              <h3>{l.name}</h3>
              <p>{l.desc}</p>
            </li>
          ))}
        </ul>
        <div className="part-photo">
          <img src={partCutPhoto(SHOES[st.chosenShoe].id, LAYERS[layer].key)} alt={`Detalle de ${LAYERS[layer].name.toLowerCase()} del ${SHOES[st.chosenShoe].name}`} />
          <span>{LAYERS[layer].name}</span>
        </div>
        <div className="look-buy">
          <div className="look-price">{formatCOP(shoe.price)}</div>
          <Sizes value={st.size} onChange={st.setSize} />
          <button className="pill black" onClick={() => st.addToBag(st.chosenShoe, st.size)}>
            Agregar al bolso <span>/ Talla {st.size}</span>
          </button>
          <div className="look-actions">
            <button className="pill outline" onClick={() => scrollToScreen(2)}>Cerrar capas</button>
          </div>
        </div>
      </section>

      {/* 2 · FILA */}
      <section className="overlay-screen line" style={vis(2)} aria-hidden={m.room !== 2} inert={m.room !== 2}>
        <div className="line-buy">
          <div className="line-price">{formatCOP(lineShoe.price)}</div>
          <p>Toca tu talla y lo empacamos.</p>
          <Sizes value={st.size} onChange={st.setSize} />
          <button className="pill black small" onClick={() => st.addToBag(st.lineFront, st.size)}>Empacar {lineShoe.name}</button>
        </div>
        <div className="line-desc">{lineShoe.line}</div>
        <div className="dial">
          <span>FILA</span>
          <input
            type="range" min={0} max={SHOES.length - 1} value={st.lineFront}
            onChange={(e) => {
              st.setLineTarget(Number(e.target.value));
            }}
            aria-label="Mover la fila de zapatos"
          />
        </div>
      </section>

      {/* 3 · CAMINA */}
      <section className="overlay-screen walk" style={vis(3)} aria-hidden={m.room !== 3} inert={m.room !== 3}>
        <p className="walk-note">Nadie dentro todavía.<br />Sigue bajando, ellos siguen caminando.</p>
        <button className="pill outline" onClick={() => scrollToScreen(0)}>Elegir otro par</button>
      </section>

      {/* 4 · BOLA */}
      <section className="overlay-screen ball" style={vis(4)} aria-hidden={m.room !== 4} inert={m.room !== 4}>
        {picked && (
          <div className="ball-pick-card" data-lenis-prevent>
            <img className="card-photo" src={picked.photo} alt={picked.name} />
            <p className="eyebrow">{picked.bird.toUpperCase()}</p>
            <h2>{picked.name}</h2>
            <p className="dry-line">{picked.line}</p>
            <div className="price-lg">{formatCOP(picked.price)}</div>
            <Sizes value={st.size} onChange={st.setSize} />
            <div className="ball-pick-actions">
              <button className="pill black" onClick={() => st.addToBag(st.ballPick!, st.size)}>Comprar ahora</button>
              <button className="pill outline" onClick={() => st.setBallPick(null)}>Volver</button>
            </div>
          </div>
        )}
        <div className="pillbar">
          <button
            className="round-plus"
            onClick={() => st.setBallMode(st.ballMode === 'sphere' ? 'wall' : 'sphere')}
            aria-label="Acercar o alejar"
          >{st.ballMode === 'sphere' ? '+' : '−'}</button>
          {([
            ['todo', 'Todo'], ['botas', 'Botas'], ['baratas', 'Menos de $280.000'],
            ['altas', 'Altas'], ['bajas', 'Bajas'],
          ] as const).map(([key, label]) => (
            <button key={key} className={st.ballFilter === key ? 'active' : ''} onClick={() => st.setBallFilter(key)}>{label}</button>
          ))}
        </div>
      </section>

      {/* 5 · RETRATOS */}
      <section className="overlay-screen portraits" style={vis(5)} aria-hidden={m.room !== 5} inert={m.room !== 5}>
        {!st.portrait ? (
          <div className="portraits-head">
            <h2>Retratos<br />de familia</h2>
            <p>Trece parientes, trece retratos.<br />Toca un marco para conocerlo.</p>
          </div>
        ) : (
          <div className="portrait-card" data-lenis-prevent>
            <img className="card-photo" src={birdPhoto(st.portrait!)} alt={portraitShoe.bird} />
            <p className="eyebrow" style={{ color: portraitShoe.birdColor ?? '#17120f' }}>{portraitShoe.bird.toUpperCase()}</p>
            <h2>{portraitShoe.name}</h2>
            <p className="portrait-fact">{portraitShoe.birdFact}</p>
            {BIRD_INFO[portraitShoe.id] && (
              <>
                <div className="bird-stats">
                  <div><span>Hábitat</span><strong>{BIRD_INFO[portraitShoe.id].habitat}</strong></div>
                  <div><span>Dieta</span><strong>{BIRD_INFO[portraitShoe.id].diet}</strong></div>
                  <div><span>Tamaño</span><strong>{BIRD_INFO[portraitShoe.id].size}</strong></div>
                </div>
                <p className="portrait-more">{BIRD_INFO[portraitShoe.id].more}</p>
              </>
            )}
            <button className="pill outline small desc-toggle" onClick={() => setShowShoeDesc((v) => !v)} aria-expanded={showShoeDesc}>
              {showShoeDesc ? 'Ocultar descripción' : 'Ver descripción del calzado'} {showShoeDesc ? '▲' : '▼'}
            </button>
            <div className={`shoe-desc ${showShoeDesc ? 'open' : ''}`}>
              <div className="shoe-desc-inner">
                <img src={portraitShoe.cutPhoto} alt={portraitShoe.name} />
                <div>
                  <p className="shoe-desc-line">{portraitShoe.line}</p>
                  <p className="shoe-desc-meta">{cutLabel} · Patrón {portraitShoe.pattern} · {formatCOP(portraitShoe.price)}</p>
                </div>
              </div>
            </div>
            <Shoe360 src={portraitShoe.cutPhoto} name={portraitShoe.name} />
            <div className="price-lg">{formatCOP(portraitShoe.price)}</div>
            <Sizes value={st.size} onChange={st.setSize} />
            <div className="ball-pick-actions">
              <button className="pill black" onClick={() => st.addToBag(SHOES.findIndex((s) => s.id === st.portrait), st.size)}>Comprar {portraitShoe.name} · Talla {st.size}</button>
              <button className="pill outline" onClick={() => st.setPortrait(null)}>Volver a la pared</button>
            </div>
          </div>
        )}
      </section>

      {/* 6 · HISTORIAS */}
      <section className="overlay-screen stories" style={vis(6)} aria-hidden={m.room !== 6} inert={m.room !== 6}>
        <div className="stories-head">
          <h2>Guardado<br />en una caja</h2>
        </div>
        <p className="stories-note">Baja por las fotos. Cada una tiene una historia al dorso.</p>
        <div className={`story-card ${st.storyBack ? 'is-back' : ''}`}>
          <div className="story-face story-front" style={{ backgroundImage: `linear-gradient(180deg, transparent 55%, rgba(0,0,0,0.55)), url(${story.photo})` }}>
            <span className="story-caption">{story.caption}</span>
          </div>
          <div className="story-face story-back">
            <span className="eyebrow" style={{ color: story.color }}>{story.title.toUpperCase()}</span>
            <p>{story.body}</p>
          </div>
        </div>
        <div className="story-controls">
          <div className="story-arrows">
            <button onClick={() => { st.setStoryIndex((st.storyIndex + STORIES.length - 1) % STORIES.length); st.setStoryBack(false); }} aria-label="Foto anterior">←</button>
            <button onClick={() => { st.setStoryIndex((st.storyIndex + 1) % STORIES.length); st.setStoryBack(false); }} aria-label="Foto siguiente">→</button>
          </div>
          <button className="pill black" onClick={() => st.setStoryBack(!st.storyBack)}>
            {st.storyBack ? 'Ver la foto' : 'Leer el reverso'}
          </button>
        </div>
      </section>

      {/* 7 · NIDO */}
      <section className="overlay-screen nest" style={vis(7)} aria-hidden={m.room !== 7} inert={m.room !== 7}>
        <div className="nest-news">
          <h3>Aves nuevas, por correo</h3>
          <form onSubmit={(e) => { e.preventDefault(); setThanks(true); }}>
            <input
              type="email" required placeholder="tu@correo.com" value={email}
              onChange={(e) => setEmail(e.target.value)} aria-label="Correo electrónico"
            />
            <button type="submit" className="pill black small">Avisarme</button>
          </form>
          {thanks && <p className="thanks">Gracias. Ya te guardamos un lugar en el nido.</p>}
        </div>
        <button className="pill outline drop-another" onClick={() => st.dropAnother()}>Soltar otro zapato</button>
        <footer className="nest-footer">
          <div className="foot-brand">
            <BrandLogo color="#17120f" />
            <p>{BRAND.origin}<br />Precios en pesos colombianos (COP).</p>
          </div>
          <nav className="foot-col foot-explore" aria-label="Explorar">
            <h4>Explora</h4>
            <div className="foot-links">
              {SCREENS.map((s, i) => (
                <button key={s.id} onClick={() => scrollToScreen(i)}>{s.label}</button>
              ))}
            </div>
          </nav>
          <div className="foot-col">
            <h4>Ayuda</h4>
            <span>Envío a toda Colombia</span>
            <span>Cambios en 30 días (demo)</span>
            <a href="mailto:hola@superbird.co">hola@superbird.co</a>
          </div>
          <div className="foot-col foot-legal">
            <h4>Legal</h4>
            <span>© 2026 Superbird Shoes · Demo sin cobro real</span>
            <a href="https://github.com/alagappan567/shoe-showcase" target="_blank" rel="noreferrer">Concepto Roost (CC BY)</a>
            <button onClick={() => scrollToScreen(0)}>Volver arriba ↑</button>
          </div>
        </footer>
      </section>
    </div>
  );
}
