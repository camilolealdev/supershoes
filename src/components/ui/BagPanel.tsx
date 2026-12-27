'use client';

import { useState } from 'react';
import { SHOES, formatCOP } from '@/data/shoes';
import { useShop, bagTotal } from '@/store/useShop';

export function BagPanel() {
  const open = useShop((s) => s.bagOpen);
  const bag = useShop((s) => s.bag);
  const setBagOpen = useShop((s) => s.setBagOpen);
  const changeQty = useShop((s) => s.changeQty);
  const [done, setDone] = useState(false);

  if (!open) return null;
  const total = bagTotal(bag);

  return (
    <div className="bag-backdrop" onClick={() => setBagOpen(false)}>
      <aside className="bag-panel ui-layer" onClick={(e) => e.stopPropagation()} aria-label="Tu bolso">
        <div className="bag-head">
          <h2>Tu bolso</h2>
          <button onClick={() => setBagOpen(false)} aria-label="Cerrar">✕</button>
        </div>
        {bag.length === 0 ? (
          <p className="bag-empty">Todavía no hay pares. Elige uno y te acompaña.</p>
        ) : (
          <ul className="bag-list">
            {bag.map((item) => {
              const shoe = SHOES.find((s) => s.id === item.shoeId)!;
              return (
                <li key={item.key}>
                  <div className="bag-dot" style={{ background: shoe.palette.main }} />
                  <div className="bag-info">
                    <strong>{shoe.name}</strong>
                    <span>Talla {item.size} · {formatCOP(shoe.price)}</span>
                  </div>
                  <div className="bag-qty">
                    <button onClick={() => changeQty(item.key, -1)} aria-label="Quitar uno">−</button>
                    <span>{item.qty}</span>
                    <button onClick={() => changeQty(item.key, 1)} aria-label="Agregar uno">+</button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <div className="bag-foot">
          <div className="bag-total"><span>Total</span><strong>{formatCOP(total)}</strong></div>
          <button
            className="pill black"
            disabled={bag.length === 0}
            onClick={() => { setDone(true); setTimeout(() => setDone(false), 2600); }}
          >
            {done ? 'Gracias, esto es una demo' : 'Finalizar compra'}
          </button>
          <small>Envío a toda Colombia · Demo sin cobro real</small>
        </div>
      </aside>
    </div>
  );
}
