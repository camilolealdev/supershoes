# SUPERSHOES

**Elige un zapato y te acompaña.**

Tienda 3D de una sola página, en español y con precios en pesos colombianos (COP). Adaptación conceptual de [Roost](https://github.com/alagappan567/shoe-showcase): un solo canvas de WebGL, ocho habitaciones, trece zapatos nombrados después de aves presentes en Colombia y un zapato que viaja contigo de arriba abajo sin cortes.

## Marca

- **Nombre:** SUPERSHOES
- **Idea:** trece zapatos inspirados en aves de Colombia (Colombia tiene la mayor diversidad de aves del mundo). Cada par tiene dos titulares cortos, una frase seca y una paleta propia.
- **Voz:** directa, seca, sin rodeos. «Rojo se afirma.», «Amarillo sin permiso.», «Nadie dentro todavía.»
- **Precios:** $199.000 – $379.000 COP. Tallas 36–41.
- **Demo:** no se cobra nada ni se envía nada; el bolso y el formulario son demostrativos.

## Recorrido (8 pantallas)

| # | Nombre | Qué pasa |
|---|---|---|
| 0 | **Elige** | Cuarto oscuro, un sol que cambia de color desde el centro, piso mojado. Desliza, flechas o puntos para elegir. |
| 1 | **Mira** | El zapato elegido baja y se abre en cinco capas: Corte, Forro, Plantilla, Amortiguación, Suela. |
| 2 | **Fila** | Los trece zapatos sobre un riel curvado, con el nombre delantero en letras gigantes. Toca una talla y la caja se arma sola y vuela al bolso. |
| 3 | **Camina** | Un par camina solo, a pasos enteros, dejando huellas y pintando las letras. |
| 4 | **Bola** | Toda la tienda en una bola de zapatos que se abre en muro infinito; filtros y compra directa. |
| 5 | **Retratos** | Cinco marcos con retratos animados de aves y el zapato de cada una asomándose. Toca para entrar. |
| 6 | **Historias** | Una caja con seis fotos y consejos reales al dorso (secar zapatos mojados, nudos de cordones, olor…). |
| 7 | **Nido** | Todos los zapatos caen sobre SUPERSHOES con física real (Rapier); se pueden agarrar y lanzar. |

## Stack

Next.js 15 · React 19 · three.js (directo) · GSAP · Lenis · Rapier · zustand · CSS plano.

Los productos se muestran con sus fotografías reales recortadas con transparencia (generadas sobre fondo magenta y recortadas por clave de color, ver `scripts/keyout.mjs`): el zapato «héroe» viaja entre pantallas como plano de foto en tres.js, igual que en la Fila, en el paseo, en la Bola y en el Nido. No hay backend.

## Arquitectura

- `src/data/shoes.ts` — catálogo, paletas, precios COP, titulares, historias, datos de aves.
- `src/store/useShop.ts` — tienda zustand (zapato elegido, talla, bolso, pantalla, filtros).
- `src/lib/stage.ts` — un único `WebGLRenderer`, cámara que recorre las habitaciones en una columna vertical, Lenis + GSAP ticker, zapato «héroe» anclado a la cámara para el vuelo entre pantallas.
- `public/images/` — fotos de producto, aves, historias y capas; los `*-cut.webp` son los recortes transparentes usados en escena.
- `src/lib/rooms/` — las ocho habitaciones; solo se dibujan las una o dos visibles.
- `src/components/ui/` — precarga, menú en alambre con pajarraco, panel del bolso y capas HTML de cada pantalla.

## Arrancar

```bash
npm install
npm run dev
```

Abre `http://localhost:3000`. `npm run build` compila para producción.

## Créditos

Concepto y estructura narrativa inspirados en **Roost** (`alagappan567/shoe-showcase`, documentación abierta). Fotografías generadas por IA para esta demo, recortadas transparentes para la escena 3D; sin materiales de terceros incorporados.

## Imágenes

- `public/images/shoes/` — 13 fotos de producto (una por zapato).
- `public/images/birds/` — 5 retratos de aves para «Retratos de familia».
- `public/images/stories/` — 6 fotografías para «Historias».
- `public/images/parts/` — 5 detalles de las capas del zapato para «Mira».

Todas son fotografías generadas por IA (estudio / editorial) para esta demo, sin materiales de terceros incorporados.

`SUPERSHOES · Hecho para caminar, no para posar.`
