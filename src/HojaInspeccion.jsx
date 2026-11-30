import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import 'bootstrap/dist/css/bootstrap.min.css';

/**
 * Categorias de averia disponibles en recepcion.
 * Colores sobrios con alto contraste sobre fondo claro y oscuro.
 */
export const CATEGORIAS_AVERIA = [
  {
    id: 'golpe',
    etiqueta: 'Golpe',
    codigo: 'G',
    color: '#b45309',
    fondo: 'rgba(217, 119, 6, 0.24)',
    borde: '#b45309',
    descripcion: 'Abolladura o hundimiento en lámina o defensa',
  },
  {
    id: 'rayon',
    etiqueta: 'Rayón',
    codigo: 'R',
    color: '#1d4ed8',
    fondo: 'rgba(37, 99, 235, 0.22)',
    borde: '#1d4ed8',
    descripcion: 'Desgaste superficial, tallón o corte en pintura',
  },
  {
    id: 'faltante',
    etiqueta: 'Faltante',
    codigo: 'FA',
    color: '#334155',
    fondo: 'rgba(71, 85, 105, 0.24)',
    borde: '#334155',
    descripcion: 'Pieza ausente, moldura, tapón o accesorio',
  },
  {
    id: 'fuga',
    etiqueta: 'Fuga',
    codigo: 'FU',
    color: '#0f766e',
    fondo: 'rgba(13, 148, 136, 0.24)',
    borde: '#0f766e',
    descripcion: 'Escurrimiento de aceite, refrigerante o fluido',
  },
  {
    id: 'fractura',
    etiqueta: 'Fractura',
    codigo: 'FR',
    color: '#b91c1c',
    fondo: 'rgba(220, 38, 38, 0.24)',
    borde: '#b91c1c',
    descripcion: 'Grieta o rotura en cristal, mica o plástico',
  },
];

/**
 * Modelos de carroceria disponibles para el plano vectorial de 5 vistas.
 */
export const MODELOS_VEHICULO = [
  { id: 'sedan', etiqueta: 'Sedán' },
  { id: 'hatchback', etiqueta: 'Hatchback' },
  { id: 'cupe', etiqueta: 'Cupé' },
  { id: 'descapotable', etiqueta: 'Descapotable' },
  { id: 'crossover', etiqueta: 'Crossover' },
  { id: 'suv', etiqueta: 'SUV' },
  { id: 'pickup', etiqueta: 'Pick-up' },
  { id: 'minivan', etiqueta: 'Minivan' },
  { id: 'furgoneta', etiqueta: 'Furgoneta' },
];

const NIVELES_COMBUSTIBLE_RAPIDOS = [
  { porcentaje: 0, etiqueta: 'E' },
  { porcentaje: 25, etiqueta: '1/4' },
  { porcentaje: 50, etiqueta: '1/2' },
  { porcentaje: 75, etiqueta: '3/4' },
  { porcentaje: 100, etiqueta: 'F' },
];

const MAPA_CATEGORIAS = Object.fromEntries(
  CATEGORIAS_AVERIA.map((cat) => [cat.id, cat])
);

const MAPA_MODELOS = Object.fromEntries(
  MODELOS_VEHICULO.map((mod) => [mod.id, mod])
);

const TAMANO_MINIMO = 2.6; // Porcentaje inicial compacto respecto al ancho del diagrama
const TAMANO_MAXIMO = 18.0; // Porcentaje maximo respecto al ancho del diagrama
const VELOCIDAD_CRECIMIENTO_POR_SEGUNDO = 6.5; // Puntos porcentuales por segundo
const TIEMPO_PULSACION_LARGA_MS = 500;
const UMBRAL_DESPLAZAMIENTO_PX = 14;

const VEHICULO_POR_DEFECTO = {
  ordenServicio: '',
  placas: '',
  vehiculo: '',
  asesor: '',
};

function limitar(valor, min, max) {
  return Math.min(Math.max(valor, min), max);
}

function redondear(valor) {
  return Math.round(valor * 100) / 100;
}

function formatearEtiquetaCombustible(porcentaje) {
  const coincidencia = NIVELES_COMBUSTIBLE_RAPIDOS.find(
    (item) => Math.abs(item.porcentaje - porcentaje) <= 2
  );
  if (coincidencia) return coincidencia.etiqueta;
  return `${porcentaje}%`;
}

function detectarVistaPorCoordenadas(xPct, yPct) {
  if (yPct < 26) {
    return xPct < 50 ? 'Frontal' : 'Trasera';
  }
  if (yPct < 53) {
    return 'Superior';
  }
  if (yPct < 76.5) {
    return 'Lateral Izquierda';
  }
  return 'Lateral Derecha';
}

function crearIdMarca() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `avg-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `avg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Configuracion parametrica de geometria para cada carroceria en las 5 vistas.
 * Mantiene los mismos cuadrantes en viewBox 880x860 para conservar precision porcentual.
 */
const GEOMETRIA_MODELOS = {
  sedan: {
    frontal: { techoY: 54, techoInset: 36, parabrisasBottomY: 106, cuerpoBottomY: 180, parrillaH: 24, sinTecho: false, rieles: false },
    trasera: { techoY: 54, techoInset: 36, cristalBottomY: 106, cuerpoBottomY: 180, tipo: 'sedan' },
    superior: { frenteX: 130, atrasX: 750, mediaAncho: 76, cofreFinX: 294, parabrisasFinX: 372, techoFinX: 556, medallonFinX: 634, tipo: 'sedan' },
    lateral: {
      tipo: 'sedan',
      wheel1X: 226,
      wheel2X: 652,
      wheelY: 138,
      wheelR: 35,
      bodyBottomY: 134,
      cuerpoPath: 'M 118 134 C 110 124 112 100 124 88 L 266 74 L 356 34 L 546 34 L 664 74 L 748 80 C 760 86 764 108 760 134 L 695 134 A 43 43 0 0 0 609 134 L 269 134 A 43 43 0 0 0 183 134 Z',
      ventanas: [
        'M 366 42 L 456 42 L 456 78 L 306 78 Z',
        'M 466 42 L 540 42 L 622 78 L 466 78 Z',
      ],
      cortesPuerta: [
        'M 304 78 L 296 132',
        'M 461 40 L 461 132',
        'M 594 78 L 602 126',
      ],
      manijas: [
        { x: 424, y: 90 },
        { x: 556, y: 90 },
      ],
      espejo: { x: 330, y: 68 },
      faro: 'M 119 92 L 154 88 L 148 104 L 116 106 Z',
      calavera: 'M 756 84 L 728 88 L 734 106 L 761 104 Z',
      rielesTecho: false,
      cladding: false,
    },
  },
  hatchback: {
    frontal: { techoY: 52, techoInset: 34, parabrisasBottomY: 106, cuerpoBottomY: 180, parrillaH: 24, sinTecho: false, rieles: false },
    trasera: { techoY: 52, techoInset: 32, cristalBottomY: 112, cuerpoBottomY: 180, tipo: 'hatchback' },
    superior: { frenteX: 146, atrasX: 730, mediaAncho: 76, cofreFinX: 288, parabrisasFinX: 368, techoFinX: 606, medallonFinX: 690, tipo: 'hatchback' },
    lateral: {
      tipo: 'hatchback',
      wheel1X: 238,
      wheel2X: 626,
      wheelY: 138,
      wheelR: 34,
      bodyBottomY: 134,
      cuerpoPath: 'M 136 134 C 128 124 130 100 144 88 L 270 76 L 358 34 L 592 34 L 712 82 C 724 90 728 112 722 134 L 668 134 A 42 42 0 0 0 584 134 L 280 134 A 42 42 0 0 0 196 134 Z',
      ventanas: [
        'M 368 42 L 460 42 L 460 78 L 308 78 Z',
        'M 470 42 L 580 42 L 664 78 L 470 78 Z',
      ],
      cortesPuerta: [
        'M 306 78 L 298 132',
        'M 465 40 L 465 132',
        'M 596 78 L 604 126',
      ],
      manijas: [
        { x: 428, y: 90 },
        { x: 556, y: 90 },
      ],
      espejo: { x: 332, y: 68 },
      faro: 'M 138 92 L 172 88 L 166 104 L 135 106 Z',
      calavera: 'M 718 86 L 690 88 L 696 108 L 724 106 Z',
      rielesTecho: false,
      cladding: false,
    },
  },
  cupe: {
    frontal: { techoY: 64, techoInset: 42, parabrisasBottomY: 112, cuerpoBottomY: 182, parrillaH: 22, sinTecho: false, rieles: false },
    trasera: { techoY: 64, techoInset: 42, cristalBottomY: 110, cuerpoBottomY: 182, tipo: 'cupe' },
    superior: { frenteX: 126, atrasX: 754, mediaAncho: 74, cofreFinX: 318, parabrisasFinX: 396, techoFinX: 540, medallonFinX: 644, tipo: 'cupe' },
    lateral: {
      tipo: 'cupe',
      wheel1X: 226,
      wheel2X: 652,
      wheelY: 138,
      wheelR: 35,
      bodyBottomY: 135,
      cuerpoPath: 'M 116 135 C 108 126 112 104 126 92 L 296 78 L 392 42 L 542 42 L 682 76 L 752 84 C 764 90 766 112 760 135 L 695 135 A 43 43 0 0 0 609 135 L 269 135 A 43 43 0 0 0 183 135 Z',
      ventanas: [
        'M 400 50 L 526 50 L 526 82 L 332 82 Z',
        'M 534 50 L 638 78 L 534 82 Z',
      ],
      cortesPuerta: [
        'M 326 82 L 316 132',
        'M 526 82 L 536 132',
      ],
      manijas: [
        { x: 486, y: 94 },
      ],
      espejo: { x: 358, y: 74 },
      faro: 'M 119 96 L 160 90 L 154 106 L 116 108 Z',
      calavera: 'M 758 88 L 724 90 L 730 106 L 762 104 Z',
      rielesTecho: false,
      cladding: false,
    },
  },
  descapotable: {
    frontal: { techoY: 64, techoInset: 40, parabrisasBottomY: 110, cuerpoBottomY: 182, parrillaH: 22, sinTecho: true, rieles: false },
    trasera: { techoY: 66, techoInset: 40, cristalBottomY: 108, cuerpoBottomY: 182, tipo: 'descapotable' },
    superior: { frenteX: 132, atrasX: 748, mediaAncho: 74, cofreFinX: 304, parabrisasFinX: 344, techoFinX: 580, medallonFinX: 598, tipo: 'descapotable' },
    lateral: {
      tipo: 'descapotable',
      wheel1X: 226,
      wheel2X: 652,
      wheelY: 138,
      wheelR: 35,
      bodyBottomY: 135,
      cuerpoPath: 'M 116 135 C 108 126 112 104 126 92 L 304 82 L 364 46 L 374 46 L 324 84 L 584 82 L 752 84 C 764 90 766 112 760 135 L 695 135 A 43 43 0 0 0 609 135 L 269 135 A 43 43 0 0 0 183 135 Z',
      ventanas: [],
      asientosAbiertos: true,
      cortesPuerta: [
        'M 326 84 L 316 132',
        'M 526 84 L 536 132',
      ],
      manijas: [
        { x: 486, y: 94 },
      ],
      espejo: { x: 346, y: 74 },
      faro: 'M 119 96 L 160 90 L 154 106 L 116 108 Z',
      calavera: 'M 758 88 L 724 90 L 730 106 L 762 104 Z',
      rielesTecho: false,
      cladding: false,
    },
  },
  crossover: {
    frontal: { techoY: 46, techoInset: 34, parabrisasBottomY: 102, cuerpoBottomY: 178, parrillaH: 26, sinTecho: false, rieles: true },
    trasera: { techoY: 46, techoInset: 32, cristalBottomY: 106, cuerpoBottomY: 178, tipo: 'crossover' },
    superior: { frenteX: 132, atrasX: 748, mediaAncho: 78, cofreFinX: 286, parabrisasFinX: 364, techoFinX: 590, medallonFinX: 676, tipo: 'crossover' },
    lateral: {
      tipo: 'crossover',
      wheel1X: 226,
      wheel2X: 652,
      wheelY: 136,
      wheelR: 37,
      bodyBottomY: 128,
      cuerpoPath: 'M 118 128 C 110 118 112 94 126 82 L 264 68 L 352 24 L 578 24 L 698 72 L 748 78 C 760 86 764 108 758 128 L 696 128 A 44 44 0 0 0 608 128 L 270 128 A 44 44 0 0 0 182 128 Z',
      ventanas: [
        'M 362 32 L 456 32 L 456 72 L 302 72 Z',
        'M 466 32 L 568 32 L 664 72 L 466 72 Z',
      ],
      cortesPuerta: [
        'M 300 72 L 292 126',
        'M 461 30 L 461 126',
        'M 596 72 L 604 120',
      ],
      manijas: [
        { x: 424, y: 84 },
        { x: 556, y: 84 },
      ],
      espejo: { x: 328, y: 62 },
      faro: 'M 121 86 L 158 82 L 152 98 L 118 100 Z',
      calavera: 'M 754 82 L 722 86 L 728 104 L 759 102 Z',
      rielesTecho: true,
      cladding: true,
    },
  },
  suv: {
    frontal: { techoY: 36, techoInset: 26, parabrisasBottomY: 96, cuerpoBottomY: 174, parrillaH: 30, sinTecho: false, rieles: true },
    trasera: { techoY: 36, techoInset: 24, cristalBottomY: 102, cuerpoBottomY: 174, tipo: 'suv' },
    superior: { frenteX: 124, atrasX: 756, mediaAncho: 82, cofreFinX: 282, parabrisasFinX: 356, techoFinX: 656, medallonFinX: 716, tipo: 'suv' },
    lateral: {
      tipo: 'suv',
      wheel1X: 222,
      wheel2X: 656,
      wheelY: 136,
      wheelR: 39,
      bodyBottomY: 122,
      cuerpoPath: 'M 116 122 C 110 112 112 84 124 72 L 268 64 L 344 16 L 652 16 L 742 68 C 756 76 760 100 756 122 L 702 122 A 46 46 0 0 0 610 122 L 268 122 A 46 46 0 0 0 176 122 Z',
      ventanas: [
        'M 352 24 L 456 24 L 456 66 L 298 66 Z',
        'M 466 24 L 584 24 L 584 66 L 466 66 Z',
        'M 594 24 L 646 24 L 714 66 L 594 66 Z',
      ],
      cortesPuerta: [
        'M 296 66 L 288 120',
        'M 461 22 L 461 120',
        'M 590 66 L 598 116',
      ],
      manijas: [
        { x: 422, y: 78 },
        { x: 552, y: 78 },
      ],
      espejo: { x: 322, y: 56 },
      faro: 'M 120 76 L 160 74 L 154 92 L 118 92 Z',
      calavera: 'M 752 74 L 722 76 L 726 98 L 757 96 Z',
      rielesTecho: true,
      cladding: true,
    },
  },
  pickup: {
    frontal: { techoY: 36, techoInset: 26, parabrisasBottomY: 96, cuerpoBottomY: 172, parrillaH: 32, sinTecho: false, rieles: false },
    trasera: { techoY: 36, techoInset: 28, cristalBottomY: 94, cuerpoBottomY: 172, tipo: 'pickup' },
    superior: { frenteX: 118, atrasX: 762, mediaAncho: 82, cofreFinX: 268, parabrisasFinX: 332, techoFinX: 468, medallonFinX: 492, tipo: 'pickup' },
    lateral: {
      tipo: 'pickup',
      wheel1X: 214,
      wheel2X: 656,
      wheelY: 136,
      wheelR: 40,
      bodyBottomY: 120,
      cuerpoPath: 'M 110 120 C 106 108 108 80 120 68 L 254 62 L 322 16 L 484 16 L 492 64 L 758 66 C 766 74 768 100 764 120 L 704 120 A 47 47 0 0 0 608 120 L 262 120 A 47 47 0 0 0 166 120 Z',
      ventanas: [
        'M 330 24 L 404 24 L 404 62 L 284 62 Z',
        'M 414 24 L 476 24 L 480 62 L 414 62 Z',
      ],
      cortesPuerta: [
        'M 282 62 L 274 118',
        'M 409 22 L 409 118',
        'M 492 64 L 492 118',
      ],
      manijas: [
        { x: 374, y: 74 },
        { x: 454, y: 74 },
      ],
      espejo: { x: 304, y: 52 },
      faro: 'M 114 72 L 154 70 L 148 88 L 112 88 Z',
      calavera: 'M 760 72 L 732 72 L 734 94 L 764 94 Z',
      rielesTecho: false,
      cladding: true,
    },
  },
  minivan: {
    frontal: { techoY: 36, techoInset: 24, parabrisasBottomY: 98, cuerpoBottomY: 178, parrillaH: 26, sinTecho: false, rieles: true },
    trasera: { techoY: 36, techoInset: 24, cristalBottomY: 106, cuerpoBottomY: 178, tipo: 'minivan' },
    superior: { frenteX: 124, atrasX: 756, mediaAncho: 82, cofreFinX: 246, parabrisasFinX: 338, techoFinX: 668, medallonFinX: 724, tipo: 'minivan' },
    lateral: {
      tipo: 'minivan',
      wheel1X: 222,
      wheel2X: 652,
      wheelY: 138,
      wheelR: 34,
      bodyBottomY: 132,
      cuerpoPath: 'M 118 132 C 110 120 112 96 126 84 L 234 64 L 322 18 L 672 18 L 748 72 C 758 84 762 110 756 132 L 694 132 A 42 42 0 0 0 610 132 L 264 132 A 42 42 0 0 0 180 132 Z',
      ventanas: [
        'M 328 26 L 414 26 L 414 68 L 270 68 Z',
        'M 424 26 L 576 26 L 576 68 L 424 68 Z',
        'M 586 26 L 664 26 L 722 68 L 586 68 Z',
      ],
      cortesPuerta: [
        'M 268 68 L 260 130',
        'M 419 24 L 419 130',
        'M 581 24 L 581 124',
        'M 586 84 L 728 84',
      ],
      manijas: [
        { x: 386, y: 80 },
        { x: 444, y: 80 },
      ],
      espejo: { x: 294, y: 58 },
      faro: 'M 122 88 L 158 82 L 152 98 L 118 100 Z',
      calavera: 'M 754 78 L 724 80 L 728 102 L 758 100 Z',
      rielesTecho: true,
      cladding: false,
    },
  },
  furgoneta: {
    frontal: { techoY: 28, techoInset: 20, parabrisasBottomY: 94, cuerpoBottomY: 178, parrillaH: 26, sinTecho: false, rieles: false },
    trasera: { techoY: 28, techoInset: 20, cristalBottomY: 96, cuerpoBottomY: 178, tipo: 'furgoneta' },
    superior: { frenteX: 118, atrasX: 762, mediaAncho: 84, cofreFinX: 214, parabrisasFinX: 292, techoFinX: 734, medallonFinX: 742, tipo: 'furgoneta' },
    lateral: {
      tipo: 'furgoneta',
      wheel1X: 216,
      wheel2X: 652,
      wheelY: 138,
      wheelR: 36,
      bodyBottomY: 128,
      cuerpoPath: 'M 116 128 C 110 116 112 88 124 76 L 204 60 L 288 12 L 732 12 C 748 14 756 32 758 64 L 760 128 L 696 128 A 44 44 0 0 0 608 128 L 260 128 A 44 44 0 0 0 172 128 Z',
      ventanas: [
        'M 294 22 L 368 22 L 368 64 L 240 64 Z',
      ],
      cortesPuerta: [
        'M 238 64 L 232 126',
        'M 374 18 L 374 126',
        'M 588 18 L 588 126',
        'M 380 82 L 746 82',
      ],
      manijas: [
        { x: 342, y: 76 },
        { x: 404, y: 76 },
      ],
      espejo: { x: 266, y: 54 },
      faro: 'M 120 82 L 154 78 L 148 96 L 116 96 Z',
      calavera: 'M 758 78 L 734 78 L 736 106 L 760 106 Z',
      rielesTecho: false,
      cladding: true,
    },
  },
};


/**
 * Paleta de interfaz. Solo afecta la presentacion; no forma parte del payload.
 */
const TINTA = '#15202b';

/**
 * Estilos del componente. Inspirados en la orden de recepcion impresa del taller:
 * ficha con celdas, lamina tecnica con cajetin y un unico acento de senalizacion.
 */
const ESTILOS_COMPONENTE = `
  .mecano-shell {
    --m-fondo: #e6eaed;
    --m-papel: #ffffff;
    --m-papel-2: #f5f7f9;
    --m-tinta: #15202b;
    --m-tinta-2: #2b3a48;
    --m-acero: #5b6b7a;
    --m-linea: #c9d2da;
    --m-linea-suave: #dfe5ea;
    --m-senal: #ffc72c;
    --m-senal-tinta: #3b2c00;
    --m-peligro: #b42318;
    --m-ok: #1f7a4d;
    --m-r-sm: 4px;
    --m-r-md: 8px;
    --m-r-lg: 12px;
    --m-display: "Barlow Condensed", "Arial Narrow", "Roboto Condensed", system-ui, sans-serif;
    --m-texto: "Barlow", system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif;

    background-color: var(--m-fondo);
    color: var(--m-tinta);
    min-height: 100vh;
    font-family: var(--m-texto);
    font-size: 15px;
    line-height: 1.45;
    font-variant-numeric: tabular-nums;
  }

  .mecano-shell :focus-visible {
    outline: 3px solid var(--m-tinta);
    outline-offset: 2px;
  }

  .mecano-num {
    font-family: var(--m-display);
    font-variant-numeric: tabular-nums;
    letter-spacing: 0.01em;
  }

  /* ---------- Barra superior ---------- */
  .mecano-topbar {
    background-color: var(--m-tinta);
    color: #e9eef2;
    position: sticky;
    top: 0;
    z-index: 30;
    border-bottom: 3px solid var(--m-senal);
  }

  .mecano-topbar-inner {
    display: flex;
    align-items: center;
    gap: 1rem;
    padding: 0.6rem 0;
    flex-wrap: wrap;
  }

  .mecano-marca {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    margin-right: auto;
    min-width: 0;
  }

  .mecano-logo {
    font-family: var(--m-display);
    font-weight: 800;
    font-size: 1.55rem;
    line-height: 1;
    letter-spacing: 0.02em;
    color: #ffffff;
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
  }

  .mecano-logo-mark {
    width: 22px;
    height: 22px;
    background:
      repeating-linear-gradient(135deg, var(--m-senal) 0 5px, var(--m-tinta) 5px 10px);
    border-radius: 3px;
    box-shadow: inset 0 0 0 2px var(--m-senal);
  }

  .mecano-titulo {
    font-family: var(--m-display);
    font-weight: 500;
    font-size: 1.15rem;
    color: #b9c5cf;
    margin: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .mecano-modo {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    font-size: 0.8rem;
    font-weight: 600;
    padding: 0.2rem 0.6rem;
    border-radius: 999px;
    background-color: rgba(255, 255, 255, 0.08);
    color: #dbe3e9;
    white-space: nowrap;
  }

  .mecano-modo::before {
    content: '';
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background-color: #4ade80;
  }

  .mecano-modo.is-lectura::before {
    background-color: #9aa8b4;
  }

  .mecano-acciones {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-wrap: wrap;
  }

  .mecano-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.45rem;
    min-height: 40px;
    padding: 0 0.9rem;
    border-radius: var(--m-r-md);
    border: 1px solid transparent;
    font-family: var(--m-texto);
    font-size: 0.9rem;
    font-weight: 600;
    line-height: 1;
    cursor: pointer;
    touch-action: manipulation;
    transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
    white-space: nowrap;
  }

  .mecano-btn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .mecano-btn-fantasma {
    background-color: transparent;
    border-color: rgba(255, 255, 255, 0.22);
    color: #e9eef2;
  }

  .mecano-btn-fantasma:hover {
    border-color: rgba(255, 255, 255, 0.5);
    background-color: rgba(255, 255, 255, 0.06);
  }

  .mecano-btn-fantasma.is-on {
    background-color: #e9eef2;
    color: var(--m-tinta);
    border-color: #e9eef2;
  }

  .mecano-btn-peligro-oscuro {
    background-color: transparent;
    border-color: rgba(252, 165, 165, 0.45);
    color: #fecaca;
  }

  .mecano-btn-peligro-oscuro:hover {
    background-color: rgba(248, 113, 113, 0.12);
  }

  .mecano-btn-peligro {
    background-color: var(--m-peligro);
    color: #ffffff;
  }

  .mecano-btn-peligro:hover {
    background-color: #912018;
  }

  .mecano-btn-senal {
    background-color: var(--m-senal);
    color: var(--m-senal-tinta);
    font-weight: 700;
  }

  .mecano-btn-senal:hover {
    background-color: #ffd45c;
  }

  .mecano-shell .mecano-topbar :focus-visible {
    outline-color: var(--m-senal);
  }

  .mecano-btn-claro {
    background-color: var(--m-papel);
    border-color: var(--m-linea);
    color: var(--m-tinta-2);
    min-height: 34px;
    padding: 0 0.7rem;
    font-size: 0.82rem;
  }

  .mecano-btn-claro:hover:not(:disabled) {
    border-color: var(--m-acero);
  }

  .mecano-btn-claro.is-on {
    background-color: var(--m-tinta);
    border-color: var(--m-tinta);
    color: #ffffff;
  }

  .mecano-btn-icono {
    min-height: 34px;
    min-width: 34px;
    padding: 0 0.5rem;
    background-color: transparent;
    border-color: var(--m-linea);
    color: var(--m-acero);
  }

  .mecano-btn-icono:hover:not(:disabled) {
    color: var(--m-peligro);
    border-color: #f1a7a0;
    background-color: #fff5f4;
  }

  /* ---------- Ficha de recepcion ---------- */
  .mecano-ficha {
    background-color: var(--m-papel);
    border: 1px solid var(--m-linea);
    border-radius: var(--m-r-md);
    display: grid;
    grid-template-columns: 1fr 1fr 1.6fr 1fr 1.4fr;
    overflow: hidden;
  }

  .mecano-celda {
    display: flex;
    flex-direction: column;
    padding: 0.5rem 0.85rem 0.55rem;
    border-right: 1px solid var(--m-linea-suave);
    min-width: 0;
    transition: background-color 0.15s ease;
  }

  .mecano-celda:last-child {
    border-right: 0;
  }

  .mecano-celda:focus-within {
    background-color: #fffbea;
    box-shadow: inset 0 -3px 0 var(--m-senal);
  }

  .mecano-celda label {
    font-size: 0.76rem;
    font-weight: 500;
    color: var(--m-acero);
    margin: 0 0 0.1rem;
  }

  .mecano-celda input {
    border: 0;
    background: transparent;
    padding: 0;
    font-family: var(--m-display);
    font-size: 1.2rem;
    font-weight: 600;
    color: var(--m-tinta);
    width: 100%;
    min-width: 0;
    outline: none;
  }

  .mecano-celda input::placeholder {
    color: #aab6c0;
    font-weight: 500;
  }

  .mecano-celda input[readonly] {
    color: var(--m-tinta-2);
  }

  .mecano-celda-km {
    display: flex;
    align-items: baseline;
    gap: 0.3rem;
  }

  .mecano-celda-km span {
    font-family: var(--m-display);
    color: var(--m-acero);
    font-size: 0.95rem;
  }

  .mecano-mayus {
    text-transform: uppercase;
  }

  @media (max-width: 991.98px) {
    .mecano-ficha {
      grid-template-columns: repeat(2, 1fr);
    }
    .mecano-celda {
      border-bottom: 1px solid var(--m-linea-suave);
    }
    .mecano-celda:nth-child(2n) {
      border-right: 0;
    }
    .mecano-celda-ancha {
      grid-column: 1 / -1;
      border-bottom: 0;
    }
  }

  /* ---------- Paneles ---------- */
  .mecano-panel {
    background-color: var(--m-papel);
    border: 1px solid var(--m-linea);
    border-radius: var(--m-r-lg);
  }

  .mecano-panel-cab {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    padding: 0.85rem 1rem 0.6rem;
  }

  .mecano-h2 {
    font-family: var(--m-display);
    font-size: 1.3rem;
    font-weight: 700;
    line-height: 1.1;
    margin: 0;
    color: var(--m-tinta);
  }

  .mecano-sub {
    font-size: 0.82rem;
    color: var(--m-acero);
    margin: 0;
  }

  /* ---------- Herramientas ---------- */
  .mecano-herramientas {
    padding: 0.9rem 1rem 1rem;
    border-bottom: 1px solid var(--m-linea-suave);
  }

  .mecano-paleta {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 0.4rem;
  }

  .mecano-tool {
    position: relative;
    display: flex;
    align-items: center;
    gap: 0.55rem;
    min-height: 48px;
    padding: 0.35rem 0.55rem;
    border: 1px solid var(--m-linea);
    border-radius: var(--m-r-md);
    background-color: var(--m-papel);
    color: var(--m-tinta-2);
    text-align: left;
    cursor: pointer;
    touch-action: manipulation;
    transition: border-color 0.15s ease, background-color 0.15s ease;
  }

  .mecano-tool:hover:not(:disabled) {
    border-color: var(--m-acero);
  }

  .mecano-tool:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .mecano-tool.is-active {
    background-color: var(--m-tinta);
    border-color: var(--m-tinta);
    color: #ffffff;
  }

  .mecano-tool.is-active::after {
    content: '';
    position: absolute;
    left: 10px;
    right: 10px;
    bottom: -1px;
    height: 3px;
    border-radius: 3px 3px 0 0;
    background-color: var(--m-senal);
  }

  .mecano-tecla {
    flex-shrink: 0;
    min-width: 30px;
    height: 30px;
    padding: 0 0.3rem;
    border-radius: 6px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-family: var(--m-display);
    font-weight: 700;
    font-size: 0.95rem;
    color: #ffffff;
    box-shadow: inset 0 -2px 0 rgba(0, 0, 0, 0.25);
  }

  .mecano-tool-texto {
    display: flex;
    flex-direction: column;
    min-width: 0;
    line-height: 1.15;
  }

  .mecano-tool-nombre {
    font-weight: 600;
    font-size: 0.9rem;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .mecano-tool-cuenta {
    font-size: 0.75rem;
    opacity: 0.7;
  }

  .mecano-ayuda {
    margin: 0.55rem 0 0;
    font-size: 0.84rem;
    color: var(--m-acero);
    min-height: 1.2em;
  }

  .mecano-ayuda strong {
    color: var(--m-tinta-2);
    font-weight: 600;
  }

  .mecano-carrocerias {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem;
  }

  .mecano-carroceria {
    flex-shrink: 0;
    min-height: 34px;
    padding: 0 0.75rem;
    border-radius: 999px;
    border: 1px solid var(--m-linea);
    background-color: var(--m-papel-2);
    color: var(--m-tinta-2);
    font-size: 0.85rem;
    font-weight: 500;
    cursor: pointer;
    touch-action: manipulation;
  }

  .mecano-carroceria:hover:not(:disabled) {
    border-color: var(--m-acero);
  }

  .mecano-carroceria:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .mecano-carroceria.is-active {
    background-color: var(--m-tinta);
    border-color: var(--m-tinta);
    color: #ffffff;
    font-weight: 600;
  }

  @media (max-width: 767.98px) {
    .mecano-paleta {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }

  @media (max-width: 420px) {
    .mecano-paleta {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  /* ---------- Lamina tecnica ---------- */
  .mecano-lamina {
    margin: 1rem;
    border: 2px solid var(--m-tinta);
    border-radius: var(--m-r-sm);
    background-color: var(--m-papel);
    overflow: hidden;
  }

  .mecano-canvas-wrapper {
    position: relative;
    width: 100%;
    aspect-ratio: 880 / 860;
    background-color: #fbfcfd;
    background-image:
      linear-gradient(rgba(91, 107, 122, 0.13) 1px, transparent 1px),
      linear-gradient(90deg, rgba(91, 107, 122, 0.13) 1px, transparent 1px),
      linear-gradient(rgba(91, 107, 122, 0.06) 1px, transparent 1px),
      linear-gradient(90deg, rgba(91, 107, 122, 0.06) 1px, transparent 1px);
    background-size: 10% 10%, 10% 10%, 2% 2%, 2% 2%;
    overflow: hidden;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    cursor: crosshair;
  }

  .mecano-canvas-wrapper.is-readonly {
    cursor: default;
  }

  .mecano-svg {
    display: block;
    width: 100%;
    height: 100%;
    pointer-events: none;
    user-select: none;
  }

  .mecano-svg .mecano-svg-titulo {
    font-family: var(--m-display);
  }

  .mecano-svg .mecano-svg-ref {
    font-family: var(--m-texto);
  }

  .mecano-cajetin {
    display: grid;
    grid-template-columns: 1.3fr 1fr 1fr 1.4fr;
    border-top: 2px solid var(--m-tinta);
    font-size: 0.78rem;
  }

  .mecano-cajetin > div {
    padding: 0.35rem 0.65rem 0.4rem;
    border-right: 1px solid var(--m-tinta);
    min-width: 0;
  }

  .mecano-cajetin > div:last-child {
    border-right: 0;
  }

  .mecano-cajetin span {
    display: block;
    color: var(--m-acero);
    line-height: 1.2;
  }

  .mecano-cajetin strong {
    display: block;
    font-family: var(--m-display);
    font-size: 1.05rem;
    font-weight: 600;
    color: var(--m-tinta);
    line-height: 1.2;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  @media (max-width: 575.98px) {
    .mecano-lamina {
      margin: 0.6rem;
    }
    .mecano-cajetin {
      grid-template-columns: 1fr 1fr;
    }
    .mecano-cajetin > div:nth-child(2) {
      border-right: 0;
    }
    .mecano-cajetin > div:nth-child(-n + 2) {
      border-bottom: 1px solid var(--m-tinta);
    }
  }

  /* ---------- Marcadores ---------- */
  .mecano-marker {
    position: absolute;
    transform: translate(-50%, -50%);
    aspect-ratio: 1 / 1;
    min-width: 20px;
    min-height: 20px;
    border-radius: 9999px;
    border: 2px solid;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    transition: box-shadow 0.12s ease;
    z-index: 2;
    cursor: pointer;
  }

  .mecano-marker::after {
    content: '';
    position: absolute;
    inset: -6px;
    border-radius: 9999px;
  }

  .mecano-marker.is-selected {
    z-index: 4;
    box-shadow: 0 0 0 2px #ffffff, 0 0 0 5px var(--m-senal), 0 0 0 6px var(--m-tinta);
  }

  .mecano-marker.is-holding-delete {
    animation: mecano-hold-pulse 0.5s linear forwards;
  }

  @keyframes mecano-hold-pulse {
    0% { box-shadow: 0 0 0 0 rgba(180, 35, 24, 0.4); }
    100% { box-shadow: 0 0 0 9px rgba(180, 35, 24, 0.12); }
  }

  .mecano-marker-draft {
    position: absolute;
    transform: translate(-50%, -50%);
    aspect-ratio: 1 / 1;
    min-width: 20px;
    min-height: 20px;
    border-radius: 9999px;
    border: 2px dashed;
    pointer-events: none;
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 5;
  }

  .mecano-marker-num {
    font-family: var(--m-display);
    font-size: 0.78rem;
    font-weight: 700;
    line-height: 1;
    color: #ffffff;
    background-color: var(--m-tinta);
    border-radius: 9999px;
    min-width: 17px;
    height: 17px;
    padding: 0 4px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    pointer-events: none;
  }

  .mecano-delete-popover {
    position: absolute;
    z-index: 15;
    background-color: var(--m-tinta);
    color: #ffffff;
    border-radius: var(--m-r-md);
    padding: 0.35rem;
    box-shadow: 0 12px 28px -8px rgba(21, 32, 43, 0.5);
    display: flex;
    align-items: center;
    gap: 0.35rem;
    white-space: nowrap;
  }

  .mecano-delete-popover .mecano-btn {
    min-height: 32px;
    padding: 0 0.65rem;
    font-size: 0.82rem;
  }

  .mecano-hud-pill {
    position: absolute;
    top: 0.6rem;
    left: 50%;
    transform: translateX(-50%);
    z-index: 10;
    background-color: var(--m-tinta);
    color: #f3f6f8;
    font-size: 0.82rem;
    font-weight: 500;
    padding: 0.3rem 0.75rem;
    border-radius: 999px;
    pointer-events: none;
    white-space: nowrap;
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
  }

  .mecano-hud-pill i {
    width: 9px;
    height: 9px;
    border-radius: 50%;
    display: inline-block;
  }

  /* ---------- Combustible ---------- */
  .mecano-combustible {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 1rem;
    align-items: center;
    padding: 0.2rem 1rem 1rem;
  }

  .mecano-combustible-lectura {
    font-family: var(--m-display);
    font-size: 2.4rem;
    font-weight: 700;
    line-height: 1;
    color: var(--m-tinta);
  }

  .mecano-combustible-lectura small {
    font-size: 1rem;
    font-weight: 500;
    color: var(--m-acero);
    margin-left: 0.3rem;
  }

  .mecano-reserva {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    font-size: 0.78rem;
    font-weight: 600;
    color: var(--m-peligro);
    background-color: #fdecea;
    border-radius: 999px;
    padding: 0.15rem 0.55rem;
  }

  .mecano-niveles {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 0.3rem;
    margin: 0.6rem 0 0.35rem;
  }

  .mecano-nivel {
    min-height: 34px;
    border: 1px solid var(--m-linea);
    border-radius: var(--m-r-sm);
    background-color: var(--m-papel);
    color: var(--m-tinta-2);
    font-family: var(--m-display);
    font-weight: 600;
    font-size: 0.95rem;
    cursor: pointer;
    touch-action: manipulation;
  }

  .mecano-nivel:hover:not(:disabled) {
    border-color: var(--m-acero);
  }

  .mecano-nivel:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .mecano-nivel.is-active {
    background-color: var(--m-tinta);
    border-color: var(--m-tinta);
    color: #ffffff;
  }

  .mecano-range {
    width: 100%;
    accent-color: var(--m-tinta);
  }

  @media (max-width: 420px) {
    .mecano-combustible {
      grid-template-columns: 1fr;
      justify-items: center;
    }
    .mecano-combustible > div:last-child {
      width: 100%;
    }
  }

  /* ---------- Lista de averias ---------- */
  .mecano-lista {
    list-style: none;
    margin: 0;
    padding: 0 1rem 1rem;
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
    max-height: 430px;
    overflow-y: auto;
  }

  .mecano-defect-item {
    position: relative;
    border: 1px solid var(--m-linea-suave);
    border-left-width: 4px;
    border-radius: var(--m-r-md);
    background-color: var(--m-papel);
    padding: 0.6rem 0.7rem 0.65rem 0.75rem;
    transition: border-color 0.15s ease, background-color 0.15s ease;
    cursor: pointer;
  }

  .mecano-defect-item.is-selected {
    background-color: #fffbea;
    border-top-color: var(--m-senal);
    border-right-color: var(--m-senal);
    border-bottom-color: var(--m-senal);
  }

  .mecano-defect-fila {
    display: flex;
    align-items: center;
    gap: 0.55rem;
  }

  .mecano-defect-num {
    font-family: var(--m-display);
    font-size: 1.5rem;
    font-weight: 700;
    line-height: 1;
    min-width: 1.6rem;
    color: var(--m-tinta);
  }

  .mecano-defect-info {
    flex: 1;
    min-width: 0;
    line-height: 1.2;
  }

  .mecano-defect-info strong {
    font-weight: 600;
    font-size: 0.95rem;
  }

  .mecano-defect-info span {
    display: block;
    font-size: 0.8rem;
    color: var(--m-acero);
  }

  .mecano-defect-obs {
    margin-top: 0.5rem;
    width: 100%;
    border: 1px solid var(--m-linea);
    border-radius: var(--m-r-sm);
    padding: 0.4rem 0.55rem;
    font-family: var(--m-texto);
    font-size: 0.88rem;
    color: var(--m-tinta);
    background-color: var(--m-papel);
  }

  .mecano-defect-obs:focus {
    border-color: var(--m-tinta);
    outline: none;
    box-shadow: 0 0 0 3px rgba(255, 199, 44, 0.45);
  }

  .mecano-defect-obs-lectura {
    margin: 0.45rem 0 0;
    font-size: 0.88rem;
    color: var(--m-tinta-2);
  }

  .mecano-defect-obs-lectura.is-vacia {
    color: var(--m-acero);
    font-style: italic;
  }

  .mecano-vacio {
    margin: 0 1rem 1rem;
    border: 1.5px dashed var(--m-linea);
    border-radius: var(--m-r-md);
    padding: 1.4rem 1rem;
    text-align: center;
    color: var(--m-acero);
    font-size: 0.9rem;
  }

  .mecano-vacio strong {
    display: block;
    font-family: var(--m-display);
    font-size: 1.15rem;
    color: var(--m-tinta-2);
    margin-bottom: 0.2rem;
  }

  .mecano-contador {
    font-family: var(--m-display);
    font-weight: 700;
    font-size: 1rem;
    min-width: 28px;
    height: 28px;
    padding: 0 0.45rem;
    border-radius: 999px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background-color: var(--m-tinta);
    color: #ffffff;
  }

  /* ---------- JSON ---------- */
  .mecano-json > summary {
    list-style: none;
    cursor: pointer;
    padding: 0.85rem 1rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
  }

  .mecano-json > summary::-webkit-details-marker {
    display: none;
  }

  .mecano-json-chevron {
    transition: transform 0.2s ease;
    color: var(--m-acero);
    flex-shrink: 0;
  }

  .mecano-json[open] .mecano-json-chevron {
    transform: rotate(180deg);
  }

  .mecano-json-cuerpo {
    padding: 0 1rem 1rem;
  }

  .mecano-json-controles {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    margin-bottom: 0.5rem;
    flex-wrap: wrap;
  }

  .mecano-segmento {
    display: inline-flex;
    border: 1px solid var(--m-linea);
    border-radius: var(--m-r-md);
    padding: 2px;
    background-color: var(--m-papel-2);
  }

  .mecano-segmento button {
    border: 0;
    background: transparent;
    min-height: 30px;
    padding: 0 0.7rem;
    border-radius: 6px;
    font-size: 0.82rem;
    font-weight: 600;
    color: var(--m-acero);
    cursor: pointer;
  }

  .mecano-segmento button.is-on {
    background-color: var(--m-papel);
    color: var(--m-tinta);
    box-shadow: 0 1px 2px rgba(21, 32, 43, 0.15);
  }

  .mecano-json-pre {
    background-color: var(--m-tinta);
    color: #d9e2e9;
    border-radius: var(--m-r-md);
    padding: 0.9rem;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 0.76rem;
    line-height: 1.5;
    max-height: 320px;
    overflow: auto;
    margin: 0;
  }

  /* ---------- Aviso ---------- */
  .mecano-toast {
    position: fixed;
    left: 50%;
    bottom: 1.25rem;
    transform: translateX(-50%);
    z-index: 50;
    display: flex;
    align-items: center;
    gap: 0.75rem;
    background-color: var(--m-tinta);
    color: #ffffff;
    padding: 0.7rem 0.7rem 0.7rem 1rem;
    border-radius: var(--m-r-md);
    border-left: 4px solid #4ade80;
    box-shadow: 0 16px 36px -12px rgba(21, 32, 43, 0.6);
    font-size: 0.92rem;
    animation: mecano-toast-in 0.22s ease-out;
    max-width: calc(100vw - 2rem);
  }

  .mecano-toast button {
    border: 0;
    background: rgba(255, 255, 255, 0.1);
    color: #ffffff;
    width: 30px;
    height: 30px;
    border-radius: 6px;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  @keyframes mecano-toast-in {
    from { opacity: 0; transform: translate(-50%, 10px); }
    to { opacity: 1; transform: translate(-50%, 0); }
  }

  @media (prefers-reduced-motion: reduce) {
    .mecano-shell *,
    .mecano-toast {
      animation: none !important;
      transition: none !important;
    }
  }

  @media (max-width: 575.98px) {
    .mecano-titulo {
      display: none;
    }
    .mecano-acciones {
      width: 100%;
    }
    .mecano-acciones .mecano-btn-senal {
      margin-left: auto;
    }
  }
`;

function IconoBasura() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6" />
      <path d="M14 11v6" />
      <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
    </svg>
  );
}

function IconoCandado({ abierto }) {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
      {abierto ? (
        <path d="M7 11V7a5 5 0 0 1 9.9-1" />
      ) : (
        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
      )}
    </svg>
  );
}

function IconoGuardar() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
      <polyline points="17 21 17 13 7 13 7 21" />
      <polyline points="7 3 7 8 15 8" />
    </svg>
  );
}

function IconoCopiar() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}

function IconoChevron() {
  return (
    <svg className="mecano-json-chevron" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}

function IconoCerrar() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <line x1="6" y1="6" x2="18" y2="18" />
      <line x1="18" y1="6" x2="6" y2="18" />
    </svg>
  );
}

/**
 * Medidor semicircular de combustible: arco de nivel, zona de reserva y aguja.
 */
function MedidorGasolinaSVG({ porcentaje }) {
  const nivel = limitar(porcentaje, 0, 100);
  const rad = Math.PI * (1 - nivel / 100);
  const cx = 80;
  const cy = 78;
  const radio = 60;
  const radioAguja = 48;
  const puntaX = cx + Math.cos(rad) * radioAguja;
  const puntaY = cy - Math.sin(rad) * radioAguja;
  const enReserva = nivel <= 15;
  const arco = `M ${cx - radio} ${cy} A ${radio} ${radio} 0 0 1 ${cx + radio} ${cy}`;

  return (
    <svg width="160" height="96" viewBox="0 0 160 96" aria-hidden="true">
      <path d={arco} fill="none" stroke="#e3e8ec" strokeWidth="12" />
      <path d={arco} fill="none" stroke="#f3b4ad" strokeWidth="12" pathLength="100" strokeDasharray="15 100" />
      <path
        d={arco}
        fill="none"
        stroke={enReserva ? '#b42318' : TINTA}
        strokeWidth="12"
        pathLength="100"
        strokeDasharray={`${nivel} 100`}
      />
      {[0, 0.25, 0.5, 0.75, 1].map((t) => {
        const ang = Math.PI * (1 - t);
        return (
          <line
            key={t}
            x1={cx + Math.cos(ang) * 68}
            y1={cy - Math.sin(ang) * 68}
            x2={cx + Math.cos(ang) * (t === 0 || t === 0.5 || t === 1 ? 76 : 73)}
            y2={cy - Math.sin(ang) * (t === 0 || t === 0.5 || t === 1 ? 76 : 73)}
            stroke="#5b6b7a"
            strokeWidth="1.6"
          />
        );
      })}
      <text x="12" y="93" fontSize="12" fontWeight="700" fill="#b42318" textAnchor="middle" fontFamily="Barlow Condensed, sans-serif">E</text>
      <text x="148" y="93" fontSize="12" fontWeight="700" fill={TINTA} textAnchor="middle" fontFamily="Barlow Condensed, sans-serif">F</text>
      <line x1={cx} y1={cy} x2={puntaX} y2={puntaY} stroke={enReserva ? '#b42318' : TINTA} strokeWidth="3" strokeLinecap="round" />
      <circle cx={cx} cy={cy} r="6" fill={TINTA} />
      <circle cx={cx} cy={cy} r="2.2" fill="#ffc72c" />
    </svg>
  );
}

/**
 * Renderiza el perfil lateral completo (en coordenadas locales 0..880 x 0..190).
 * Se reutiliza reflejado horizontalmente para Lateral Derecha (Copiloto).
 */
function PerfilLateral({ cfg, mostrarTapaCombustible }) {
  const trazoPrincipal = '#1c2a38';
  const trazoSecundario = '#5b6b7a';
  const rellenoCarroceria = '#ffffff';
  const rellenoCristal = '#d6e4ef';
  const rellenoLlanta = '#1c2a38';
  const rellenoRin = '#b8c4ce';

  return (
    <g>
      {/* Suelo de referencia */}
      <line x1="90" y1="176" x2="790" y2="176" stroke="#b8c4ce" strokeWidth="1.2" />

      {/* Rieles de techo si aplica */}
      {cfg.rielesTecho && (
        <line
          x1={cfg.tipo === 'suv' ? 356 : cfg.tipo === 'minivan' ? 336 : 366}
          y1={cfg.tipo === 'crossover' ? 21 : 13}
          x2={cfg.tipo === 'suv' ? 644 : cfg.tipo === 'minivan' ? 660 : 570}
          y2={cfg.tipo === 'crossover' ? 21 : 13}
          stroke={trazoSecundario}
          strokeWidth="2"
          strokeLinecap="round"
        />
      )}

      {/* Cabeceras y barra antivuelco para descapotable */}
      {cfg.asientosAbiertos && (
        <g>
          <rect x="424" y="54" width="16" height="28" rx="4" fill="#b8c4ce" stroke={trazoPrincipal} strokeWidth="1.4" />
          <rect x="520" y="56" width="15" height="26" rx="4" fill="#b8c4ce" stroke={trazoPrincipal} strokeWidth="1.4" />
          <path d="M 556 82 L 560 56 A 8 8 0 0 1 576 56 L 578 82" fill="none" stroke={trazoPrincipal} strokeWidth="2.2" />
        </g>
      )}

      {/* Silueta principal */}
      <path
        d={cfg.cuerpoPath}
        fill={rellenoCarroceria}
        stroke={trazoPrincipal}
        strokeWidth="2.3"
        strokeLinejoin="round"
      />

      {/* Proteccion inferior para SUV, Crossover, Pick-up y Furgoneta */}
      {cfg.cladding && (
        <line
          x1={cfg.wheel1X + cfg.wheelR + 12}
          y1={cfg.bodyBottomY - 4}
          x2={cfg.wheel2X - cfg.wheelR - 12}
          y2={cfg.bodyBottomY - 4}
          stroke={trazoSecundario}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      )}

      {/* Ventanillas */}
      {cfg.ventanas.map((d, idx) => (
        <path
          key={idx}
          d={d}
          fill={rellenoCristal}
          stroke={trazoPrincipal}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      ))}

      {/* Cortes de puertas y paneles */}
      {cfg.cortesPuerta.map((d, idx) => (
        <path
          key={idx}
          d={d}
          fill="none"
          stroke={trazoSecundario}
          strokeWidth="1.35"
        />
      ))}

      {/* Manijas */}
      {cfg.manijas.map((m, idx) => (
        <rect
          key={idx}
          x={m.x}
          y={m.y}
          width="22"
          height="6"
          rx="3"
          fill={trazoSecundario}
        />
      ))}

      {/* Tapa de combustible */}
      {mostrarTapaCombustible && cfg.tipo !== 'furgoneta' && (
        <rect
          x={cfg.wheel2X - 58}
          y={84}
          width="16"
          height="13"
          rx="3"
          fill="none"
          stroke={trazoSecundario}
          strokeWidth="1.3"
        />
      )}

      {/* Espejo lateral */}
      <rect
        x={cfg.espejo.x}
        y={cfg.espejo.y}
        width="24"
        height="13"
        rx="4"
        fill={rellenoCarroceria}
        stroke={trazoPrincipal}
        strokeWidth="1.8"
      />

      {/* Faro y calavera de perfil */}
      <path d={cfg.faro} fill={rellenoCristal} stroke={trazoPrincipal} strokeWidth="1.4" />
      <path d={cfg.calavera} fill="#fee2e2" stroke={trazoPrincipal} strokeWidth="1.4" />

      {/* Llanta delantera */}
      <circle cx={cfg.wheel1X} cy={cfg.wheelY} r={cfg.wheelR} fill={rellenoLlanta} />
      <circle cx={cfg.wheel1X} cy={cfg.wheelY} r={Math.round(cfg.wheelR * 0.6)} fill={rellenoRin} stroke={trazoPrincipal} strokeWidth="1.5" />
      <circle cx={cfg.wheel1X} cy={cfg.wheelY} r="7" fill={trazoPrincipal} />

      {/* Llanta trasera */}
      <circle cx={cfg.wheel2X} cy={cfg.wheelY} r={cfg.wheelR} fill={rellenoLlanta} />
      <circle cx={cfg.wheel2X} cy={cfg.wheelY} r={Math.round(cfg.wheelR * 0.6)} fill={rellenoRin} stroke={trazoPrincipal} strokeWidth="1.5" />
      <circle cx={cfg.wheel2X} cy={cfg.wheelY} r="7" fill={trazoPrincipal} />
    </g>
  );
}

/**
 * Plano vectorial tecnico de 5 vistas adaptable a los 9 modelos de carroceria.
 */
function PlanoVehiculoSVG({ modeloId }) {
  const cfg = GEOMETRIA_MODELOS[modeloId] || GEOMETRIA_MODELOS.sedan;
  const f = cfg.frontal;
  const t = cfg.trasera;
  const s = cfg.superior;

  const trazoPrincipal = '#1c2a38';
  const trazoSecundario = '#5b6b7a';
  const rellenoCarroceria = '#ffffff';
  const rellenoCristal = '#d6e4ef';
  const rellenoLlanta = '#1c2a38';

  const fTechoL = 104 + f.techoInset;
  const fTechoR = 336 - f.techoInset;
  const tTechoL = 544 + t.techoInset;
  const tTechoR = 776 - t.techoInset;

  const supCentroY = 342;
  const supTop = supCentroY - s.mediaAncho;
  const supBot = supCentroY + s.mediaAncho;

  return (
    <svg
      className="mecano-svg"
      viewBox="0 0 880 860"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={`Diagrama técnico de ${MAPA_MODELOS[modeloId]?.etiqueta || 'vehículo'} con vistas frontal, trasera, superior y laterales`}
    >
      {/* Lineas divisorias de cuadrante tecnico */}
      <line x1="440" y1="8" x2="440" y2="218" stroke="#b8c4ce" strokeWidth="1" strokeDasharray="5 5" />
      <line x1="16" y1="224" x2="864" y2="224" stroke="#b8c4ce" strokeWidth="1" strokeDasharray="5 5" />
      <line x1="16" y1="456" x2="864" y2="456" stroke="#b8c4ce" strokeWidth="1" strokeDasharray="5 5" />
      <line x1="16" y1="658" x2="864" y2="658" stroke="#b8c4ce" strokeWidth="1" strokeDasharray="5 5" />

      {/* ============================================================
          VISTA FRONTAL (Cuadrante superior izquierdo)
         ============================================================ */}
      <g>
        <text x="220" y="22" textAnchor="middle" fill="#3d4b58" fontSize="15" fontWeight="600" className="mecano-svg-titulo" letterSpacing="0.3">
          Frontal
        </text>
        {/* Llantas */}
        <rect x="96" y={f.cuerpoBottomY - 4} width="34" height="24" rx="5" fill={rellenoLlanta} />
        <rect x="310" y={f.cuerpoBottomY - 4} width="34" height="24" rx="5" fill={rellenoLlanta} />
        {/* Espejos */}
        <rect x="76" y={f.parabrisasBottomY - 8} width="24" height="14" rx="4" fill={rellenoCarroceria} stroke={trazoPrincipal} strokeWidth="2" />
        <rect x="340" y={f.parabrisasBottomY - 8} width="24" height="14" rx="4" fill={rellenoCarroceria} stroke={trazoPrincipal} strokeWidth="2" />

        {/* Cabina / Marco de parabrisas */}
        {f.sinTecho ? (
          <g>
            {/* Cabeceras visibles al ser descapotable */}
            <rect x="150" y="70" width="20" height="22" rx="4" fill="#b8c4ce" stroke={trazoSecundario} strokeWidth="1.2" />
            <rect x="270" y="70" width="20" height="22" rx="4" fill="#b8c4ce" stroke={trazoSecundario} strokeWidth="1.2" />
            <path
              d={`M ${fTechoL} ${f.techoY} L ${fTechoR} ${f.techoY} L 332 ${f.parabrisasBottomY} L 108 ${f.parabrisasBottomY} Z`}
              fill={rellenoCristal}
              stroke={trazoPrincipal}
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
          </g>
        ) : (
          <g>
            {f.rieles && (
              <>
                <line x1={fTechoL + 8} y1={f.techoY - 5} x2={fTechoL + 8} y2={f.techoY} stroke={trazoPrincipal} strokeWidth="3" />
                <line x1={fTechoR - 8} y1={f.techoY - 5} x2={fTechoR - 8} y2={f.techoY} stroke={trazoPrincipal} strokeWidth="3" />
              </>
            )}
            <path
              d={`M ${fTechoL} ${f.techoY} L ${fTechoR} ${f.techoY} C ${fTechoR + 12} ${f.techoY} 324 ${f.techoY + 14} 334 ${f.parabrisasBottomY} L 106 ${f.parabrisasBottomY} C 116 ${f.techoY + 14} ${fTechoL - 12} ${f.techoY} ${fTechoL} ${f.techoY} Z`}
              fill={rellenoCarroceria}
              stroke={trazoPrincipal}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path
              d={`M ${fTechoL + 6} ${f.techoY + 7} L ${fTechoR - 6} ${f.techoY + 7} L 320 ${f.parabrisasBottomY - 4} L 120 ${f.parabrisasBottomY - 4} Z`}
              fill={rellenoCristal}
              stroke={trazoSecundario}
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          </g>
        )}

        {/* Cofre y defensa delantera */}
        <path
          d={`M 102 ${f.parabrisasBottomY} L 338 ${f.parabrisasBottomY} C 349 ${f.parabrisasBottomY + 12} 352 ${f.cuerpoBottomY - 42} 350 ${f.cuerpoBottomY - 16} L 344 ${f.cuerpoBottomY} L 96 ${f.cuerpoBottomY} L 90 ${f.cuerpoBottomY - 16} C 88 ${f.cuerpoBottomY - 42} 91 ${f.parabrisasBottomY + 12} 102 ${f.parabrisasBottomY} Z`}
          fill={rellenoCarroceria}
          stroke={trazoPrincipal}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        {/* Faros y parrilla */}
        <path d={`M 100 ${f.parabrisasBottomY + 14} L 148 ${f.parabrisasBottomY + 18} L 142 ${f.parabrisasBottomY + 34} L 97 ${f.parabrisasBottomY + 32} Z`} fill={rellenoCristal} stroke={trazoPrincipal} strokeWidth="1.6" />
        <path d={`M 340 ${f.parabrisasBottomY + 14} L 292 ${f.parabrisasBottomY + 18} L 298 ${f.parabrisasBottomY + 34} L 343 ${f.parabrisasBottomY + 32} Z`} fill={rellenoCristal} stroke={trazoPrincipal} strokeWidth="1.6" />
        <rect x="170" y={f.parabrisasBottomY + 16} width="100" height={f.parrillaH} rx="5" fill="#eef2f5" stroke={trazoPrincipal} strokeWidth="1.6" />
        <line x1="175" y1={f.parabrisasBottomY + 24} x2="265" y2={f.parabrisasBottomY + 24} stroke={trazoSecundario} strokeWidth="1.2" />
        <line x1="175" y1={f.parabrisasBottomY + 32} x2="265" y2={f.parabrisasBottomY + 32} stroke={trazoSecundario} strokeWidth="1.2" />
        {/* Placa y defensa */}
        <line x1="94" y1={f.cuerpoBottomY - 26} x2="346" y2={f.cuerpoBottomY - 26} stroke={trazoSecundario} strokeWidth="1.2" />
        <rect x="188" y={f.cuerpoBottomY - 21} width="64" height="14" rx="2" fill="#f6f8fa" stroke={trazoSecundario} strokeWidth="1.2" />
        <rect x="104" y={f.cuerpoBottomY - 22} width="28" height="11" rx="3" fill={rellenoCristal} stroke={trazoSecundario} strokeWidth="1.2" />
        <rect x="308" y={f.cuerpoBottomY - 22} width="28" height="11" rx="3" fill={rellenoCristal} stroke={trazoSecundario} strokeWidth="1.2" />
      </g>

      {/* ============================================================
          VISTA TRASERA (Cuadrante superior derecho)
         ============================================================ */}
      <g>
        <text x="660" y="22" textAnchor="middle" fill="#3d4b58" fontSize="15" fontWeight="600" className="mecano-svg-titulo" letterSpacing="0.3">
          Trasera
        </text>
        {/* Llantas */}
        <rect x="536" y={t.cuerpoBottomY - 4} width="34" height="24" rx="5" fill={rellenoLlanta} />
        <rect x="750" y={t.cuerpoBottomY - 4} width="34" height="24" rx="5" fill={rellenoLlanta} />
        {/* Espejos */}
        <rect x="516" y={t.cristalBottomY - 8} width="24" height="14" rx="4" fill={rellenoCarroceria} stroke={trazoPrincipal} strokeWidth="2" />
        <rect x="780" y={t.cristalBottomY - 8} width="24" height="14" rx="4" fill={rellenoCarroceria} stroke={trazoPrincipal} strokeWidth="2" />

        {/* Parte superior segun carroceria */}
        {t.tipo === 'descapotable' ? (
          <g>
            <rect x="590" y="70" width="20" height="22" rx="4" fill="#b8c4ce" stroke={trazoSecundario} strokeWidth="1.2" />
            <rect x="710" y="70" width="20" height="22" rx="4" fill="#b8c4ce" stroke={trazoSecundario} strokeWidth="1.2" />
            <path d="M 588 64 L 732 64 L 764 106 L 556 106 Z" fill={rellenoCristal} stroke={trazoPrincipal} strokeWidth="2" />
          </g>
        ) : (
          <g>
            <path
              d={`M ${tTechoL} ${t.techoY} L ${tTechoR} ${t.techoY} C ${tTechoR + 12} ${t.techoY} 764 ${t.techoY + 14} 774 ${t.cristalBottomY} L 546 ${t.cristalBottomY} C 556 ${t.techoY + 14} ${tTechoL - 12} ${t.techoY} ${tTechoL} ${t.techoY} Z`}
              fill={rellenoCarroceria}
              stroke={trazoPrincipal}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            {t.tipo === 'furgoneta' ? (
              <>
                <rect x="572" y={t.techoY + 14} width="78" height="44" rx="3" fill={rellenoCristal} stroke={trazoPrincipal} strokeWidth="1.4" />
                <rect x="670" y={t.techoY + 14} width="78" height="44" rx="3" fill={rellenoCristal} stroke={trazoPrincipal} strokeWidth="1.4" />
              </>
            ) : (
              <path
                d={`M ${tTechoL + 6} ${t.techoY + 7} L ${tTechoR - 6} ${t.techoY + 7} L 760 ${t.cristalBottomY - 4} L 560 ${t.cristalBottomY - 4} Z`}
                fill={rellenoCristal}
                stroke={trazoSecundario}
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
            )}
          </g>
        )}

        {/* Cajuela / Compuerta / Batea */}
        <path
          d={`M 544 ${t.cristalBottomY} L 776 ${t.cristalBottomY} C 787 ${t.cristalBottomY + 10} 792 ${t.cuerpoBottomY - 42} 790 ${t.cuerpoBottomY - 16} L 784 ${t.cuerpoBottomY} L 536 ${t.cuerpoBottomY} L 530 ${t.cuerpoBottomY - 16} C 528 ${t.cuerpoBottomY - 42} 533 ${t.cristalBottomY + 10} 544 ${t.cristalBottomY} Z`}
          fill={rellenoCarroceria}
          stroke={trazoPrincipal}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />

        {/* Division vertical de doble puerta trasera en furgoneta */}
        {t.tipo === 'furgoneta' && (
          <line x1="660" y1="30" x2="660" y2={t.cuerpoBottomY - 22} stroke={trazoPrincipal} strokeWidth="1.8" />
        )}

        {/* Calaveras */}
        <path d={`M 538 ${t.cristalBottomY + 10} L 584 ${t.cristalBottomY + 14} L 580 ${t.cristalBottomY + 34} L 536 ${t.cristalBottomY + 32} Z`} fill="#fee2e2" stroke={trazoPrincipal} strokeWidth="1.6" />
        <path d={`M 782 ${t.cristalBottomY + 10} L 736 ${t.cristalBottomY + 14} L 740 ${t.cristalBottomY + 34} L 784 ${t.cristalBottomY + 32} Z`} fill="#fee2e2" stroke={trazoPrincipal} strokeWidth="1.6" />

        {/* Portaplacas y defensa trasera */}
        <rect x="628" y={t.cristalBottomY + 16} width="64" height="19" rx="3" fill="#f6f8fa" stroke={trazoSecundario} strokeWidth="1.3" />
        <line x1="534" y1={t.cuerpoBottomY - 26} x2="786" y2={t.cuerpoBottomY - 26} stroke={trazoSecundario} strokeWidth="1.2" />
        <rect x="550" y={t.cuerpoBottomY - 18} width="26" height="7" rx="2" fill="#fecaca" stroke={trazoSecundario} strokeWidth="1" />
        <rect x="744" y={t.cuerpoBottomY - 18} width="26" height="7" rx="2" fill="#fecaca" stroke={trazoSecundario} strokeWidth="1" />
      </g>

      {/* ============================================================
          VISTA SUPERIOR (Techo, cofre, cajuela / batea / cabina)
         ============================================================ */}
      <g>
        <text x="440" y="244" textAnchor="middle" fill="#3d4b58" fontSize="15" fontWeight="600" className="mecano-svg-titulo" letterSpacing="0.3">
          Superior
        </text>
        <text x="86" y="346" textAnchor="middle" fill="#5b6b7a" fontSize="12" fontWeight="500" className="mecano-svg-ref">
          Frente
        </text>
        <text x="794" y="346" textAnchor="middle" fill="#5b6b7a" fontSize="12" fontWeight="500" className="mecano-svg-ref">
          Atrás
        </text>

        {/* Espejos */}
        <path d={`M ${s.cofreFinX + 14} ${supTop + 2} L ${s.cofreFinX + 20} ${supTop - 16} L ${s.cofreFinX + 38} ${supTop - 14} L ${s.cofreFinX + 34} ${supTop + 2} Z`} fill={rellenoCarroceria} stroke={trazoPrincipal} strokeWidth="1.8" />
        <path d={`M ${s.cofreFinX + 14} ${supBot - 2} L ${s.cofreFinX + 20} ${supBot + 16} L ${s.cofreFinX + 38} ${supBot + 14} L ${s.cofreFinX + 34} ${supBot - 2} Z`} fill={rellenoCarroceria} stroke={trazoPrincipal} strokeWidth="1.8" />

        {/* Contorno general de carroceria superior */}
        <path
          d={`M ${s.frenteX + 22} ${supTop + 4} C ${s.frenteX + 64} ${supTop - 2} ${s.atrasX - 64} ${supTop - 2} ${s.atrasX - 20} ${supTop + 6} C ${s.atrasX - 4} ${supTop + 10} ${s.atrasX} ${supTop + 32} ${s.atrasX} ${supCentroY} C ${s.atrasX} ${supBot - 32} ${s.atrasX - 4} ${supBot - 10} ${s.atrasX - 20} ${supBot - 6} C ${s.atrasX - 64} ${supBot + 2} ${s.frenteX + 64} ${supBot + 2} ${s.frenteX + 22} ${supBot - 4} C ${s.frenteX + 6} ${supBot - 8} ${s.frenteX} ${supBot - 32} ${s.frenteX} ${supCentroY} C ${s.frenteX} ${supTop + 32} ${s.frenteX + 6} ${supTop + 8} ${s.frenteX + 22} ${supTop + 4} Z`}
          fill={rellenoCarroceria}
          stroke={trazoPrincipal}
          strokeWidth="2.3"
        />

        {/* Cofre */}
        <path
          d={`M ${s.frenteX + 34} ${supTop + 18} L ${s.cofreFinX} ${supTop + 14} L ${s.cofreFinX} ${supBot - 14} L ${s.frenteX + 34} ${supBot - 18}`}
          fill="none"
          stroke={trazoSecundario}
          strokeWidth="1.3"
        />

        {/* Parabrisas */}
        <path
          d={`M ${s.cofreFinX} ${supTop + 14} L ${s.parabrisasFinX} ${supTop + 24} L ${s.parabrisasFinX} ${supBot - 24} L ${s.cofreFinX} ${supBot - 14} C ${s.cofreFinX - 10} ${supCentroY + 30} ${s.cofreFinX - 10} ${supCentroY - 30} ${s.cofreFinX} ${supTop + 14} Z`}
          fill={rellenoCristal}
          stroke={trazoPrincipal}
          strokeWidth="1.7"
          strokeLinejoin="round"
        />

        {/* Techo o interior abierto (Descapotable) */}
        {s.tipo === 'descapotable' ? (
          <g>
            <rect x={s.parabrisasFinX} y={supTop + 24} width={s.techoFinX - s.parabrisasFinX} height={supBot - supTop - 48} rx="8" fill="#eef2f5" stroke={trazoPrincipal} strokeWidth="1.7" />
            {/* Asientos delanteros y traseros */}
            <rect x={s.parabrisasFinX + 44} y={supTop + 34} width="44" height="36" rx="6" fill="#b8c4ce" stroke={trazoSecundario} strokeWidth="1.2" />
            <rect x={s.parabrisasFinX + 44} y={supBot - 70} width="44" height="36" rx="6" fill="#b8c4ce" stroke={trazoSecundario} strokeWidth="1.2" />
            <rect x={s.parabrisasFinX + 132} y={supTop + 36} width="38" height="34" rx="5" fill="#b8c4ce" stroke={trazoSecundario} strokeWidth="1.2" />
            <rect x={s.parabrisasFinX + 132} y={supBot - 70} width="38" height="34" rx="5" fill="#b8c4ce" stroke={trazoSecundario} strokeWidth="1.2" />
            <path d={`M ${s.techoFinX} ${supTop + 20} L ${s.atrasX - 26} ${supTop + 24} L ${s.atrasX - 26} ${supBot - 24} L ${s.techoFinX} ${supBot - 20}`} fill="none" stroke={trazoSecundario} strokeWidth="1.3" />
          </g>
        ) : s.tipo === 'pickup' ? (
          <g>
            {/* Cabina */}
            <rect x={s.parabrisasFinX} y={supTop + 22} width={s.techoFinX - s.parabrisasFinX} height={supBot - supTop - 44} rx="5" fill="#f6f8fa" stroke={trazoPrincipal} strokeWidth="1.7" />
            <rect x={s.techoFinX} y={supTop + 26} width={s.medallonFinX - s.techoFinX} height={supBot - supTop - 52} fill={rellenoCristal} stroke={trazoPrincipal} strokeWidth="1.5" />
            {/* Batea abierta con nervaduras */}
            <rect x={s.medallonFinX + 8} y={supTop + 14} width={s.atrasX - s.medallonFinX - 24} height={supBot - supTop - 28} rx="4" fill="#d6e4ef" stroke={trazoPrincipal} strokeWidth="1.7" />
            {[0.25, 0.5, 0.75].map((ratio) => {
              const yLinea = supTop + 14 + (supBot - supTop - 28) * ratio;
              return (
                <line
                  key={ratio}
                  x1={s.medallonFinX + 18}
                  y1={yLinea}
                  x2={s.atrasX - 24}
                  y2={yLinea}
                  stroke="#9aa8b4"
                  strokeWidth="1.2"
                />
              );
            })}
          </g>
        ) : (
          <g>
            <rect x={s.parabrisasFinX} y={supTop + 24} width={s.techoFinX - s.parabrisasFinX} height={supBot - supTop - 48} rx="6" fill="#f6f8fa" stroke={trazoPrincipal} strokeWidth="1.7" />
            {s.tipo === 'furgoneta' ? (
              <>
                <line x1={s.parabrisasFinX + 60} y1={supTop + 34} x2={s.techoFinX - 30} y2={supTop + 34} stroke="#b8c4ce" strokeWidth="2" />
                <line x1={s.parabrisasFinX + 60} y1={supBot - 34} x2={s.techoFinX - 30} y2={supBot - 34} stroke="#b8c4ce" strokeWidth="2" />
              </>
            ) : (
              <>
                <rect x={s.parabrisasFinX + 34} y={supTop + 38} width="64" height={supBot - supTop - 76} rx="4" fill="none" stroke="#9aa8b4" strokeWidth="1.2" strokeDasharray="4 3" />
                <path
                  d={`M ${s.techoFinX} ${supTop + 24} L ${s.medallonFinX} ${supTop + 18} C ${s.medallonFinX + 8} ${supTop + 48} ${s.medallonFinX + 8} ${supBot - 48} ${s.medallonFinX} ${supBot - 18} L ${s.techoFinX} ${supBot - 24} Z`}
                  fill={rellenoCristal}
                  stroke={trazoPrincipal}
                  strokeWidth="1.7"
                  strokeLinejoin="round"
                />
              </>
            )}
          </g>
        )}
      </g>

      {/* ============================================================
          LATERAL IZQUIERDA - PILOTO (Frente a la izquierda)
         ============================================================ */}
      <g>
        <text x="440" y="472" textAnchor="middle" fill="#3d4b58" fontSize="15" fontWeight="600" className="mecano-svg-titulo" letterSpacing="0.3">
          Lateral izquierda (piloto)
        </text>
        <text x="84" y="576" textAnchor="middle" fill="#5b6b7a" fontSize="12" fontWeight="500" className="mecano-svg-ref">
          Frente
        </text>
        <g transform="translate(0, 460)">
          <PerfilLateral cfg={cfg.lateral} mostrarTapaCombustible={false} />
        </g>
      </g>

      {/* ============================================================
          LATERAL DERECHA - COPILOTO (Frente a la derecha)
         ============================================================ */}
      <g>
        <text x="440" y="674" textAnchor="middle" fill="#3d4b58" fontSize="15" fontWeight="600" className="mecano-svg-titulo" letterSpacing="0.3">
          Lateral derecha (copiloto)
        </text>
        <text x="796" y="778" textAnchor="middle" fill="#5b6b7a" fontSize="12" fontWeight="500" className="mecano-svg-ref">
          Frente
        </text>
        <g transform="translate(880, 662) scale(-1, 1)">
          <PerfilLateral cfg={cfg.lateral} mostrarTapaCombustible={true} />
        </g>
      </g>
    </svg>
  );
}

/**
 * Componente principal de hoja de inspeccion visual de averias vehiculares para Mecano.
 *
 * @param {object} props
 * @param {Array} [props.initialMarcas] Marcas precargadas para edicion o consulta.
 * @param {string} [props.tipoVehiculoInicial] Carroceria inicial (sedan, hatchback, cupe, descapotable, crossover, suv, pickup, minivan, furgoneta).
 * @param {string|number} [props.kilometrajeInicial] Kilometraje inicial del vehiculo.
 * @param {number} [props.combustibleInicial] Nivel inicial de gasolina en porcentaje (0-100).
 * @param {boolean} [props.soloLecturaInicial] Inicia el componente en modo de solo lectura.
 * @param {object} [props.vehiculoInicial] Datos iniciales de orden y vehiculo.
 * @param {function} [props.onGuardar] Callback ejecutado al guardar; recibe (marcasEstructuradas, resumenCompleto).
 */
export default function HojaInspeccion({
  initialMarcas = [],
  tipoVehiculoInicial = 'sedan',
  kilometrajeInicial = '',
  combustibleInicial = 50,
  soloLecturaInicial = false,
  vehiculoInicial = VEHICULO_POR_DEFECTO,
  onGuardar,
}) {
  const [marcas, setMarcas] = useState(() =>
    Array.isArray(initialMarcas) ? initialMarcas : []
  );
  const [categoriaActiva, setCategoriaActiva] = useState(CATEGORIAS_AVERIA[0].id);
  const [tipoVehiculo, setTipoVehiculo] = useState(() =>
    MAPA_MODELOS[tipoVehiculoInicial] ? tipoVehiculoInicial : 'sedan'
  );
  const [kilometraje, setKilometraje] = useState(() =>
    kilometrajeInicial !== undefined && kilometrajeInicial !== null
      ? String(kilometrajeInicial)
      : ''
  );
  const [combustible, setCombustible] = useState(() =>
    limitar(Number(combustibleInicial) || 0, 0, 100)
  );
  const [soloLectura, setSoloLectura] = useState(Boolean(soloLecturaInicial));
  const [vehiculo, setVehiculo] = useState(() => ({
    ...VEHICULO_POR_DEFECTO,
    ...vehiculoInicial,
  }));

  // Borrador en creacion mientras el usuario mantiene presionado el diagrama
  const [borradorMarca, setBorradorMarca] = useState(null);
  const [marcaSeleccionadaId, setMarcaSeleccionadaId] = useState(null);
  const [marcaParaEliminarId, setMarcaParaEliminarId] = useState(null);
  const [marcaEnPulsacionId, setMarcaEnPulsacionId] = useState(null);
  const [confirmarLimpiarTodo, setConfirmarLimpiarTodo] = useState(false);

  // Estado de salida JSON
  const [jsonExportado, setJsonExportado] = useState(null);
  const [vistaJson, setVistaJson] = useState('completo'); // 'completo' | 'marcas'
  const [estadoCopiado, setEstadoCopiado] = useState(false);
  const [avisoGuardado, setAvisoGuardado] = useState(false);

  // Referencias para manejo preciso de punteros y temporizadores
  const diagramaRef = useRef(null);
  const borradorRef = useRef(null);
  const rafCrecimientoRef = useRef(null);
  const ultimoTiempoRef = useRef(0);
  const punteroActivoDiagramaRef = useRef(null);

  const timerPulsacionLargaRef = useRef(null);
  const origenPulsacionMarcadorRef = useRef(null);
  const timerAvisoRef = useRef(null);
  const timerCopiadoRef = useRef(null);
  const listaRefs = useRef(new Map());

  const limpiarAnimacionCrecimiento = useCallback(() => {
    if (rafCrecimientoRef.current !== null) {
      cancelAnimationFrame(rafCrecimientoRef.current);
      rafCrecimientoRef.current = null;
    }
    punteroActivoDiagramaRef.current = null;
    borradorRef.current = null;
    setBorradorMarca(null);
  }, []);

  const limpiarTimerPulsacionLarga = useCallback(() => {
    if (timerPulsacionLargaRef.current !== null) {
      clearTimeout(timerPulsacionLargaRef.current);
      timerPulsacionLargaRef.current = null;
    }
    origenPulsacionMarcadorRef.current = null;
    setMarcaEnPulsacionId(null);
  }, []);

  useEffect(() => {
    return () => {
      if (rafCrecimientoRef.current !== null) {
        cancelAnimationFrame(rafCrecimientoRef.current);
      }
      if (timerPulsacionLargaRef.current !== null) {
        clearTimeout(timerPulsacionLargaRef.current);
      }
      if (timerAvisoRef.current !== null) {
        clearTimeout(timerAvisoRef.current);
      }
      if (timerCopiadoRef.current !== null) {
        clearTimeout(timerCopiadoRef.current);
      }
    };
  }, []);

  const marcasEstructuradas = useMemo(() => {
    return marcas.map((marca, indice) => {
      const cat = MAPA_CATEGORIAS[marca.categoria] || CATEGORIAS_AVERIA[0];
      return {
        id: marca.id,
        numero: indice + 1,
        categoria: cat.id,
        categoriaEtiqueta: cat.etiqueta,
        vista: marca.vista || detectarVistaPorCoordenadas(marca.x, marca.y),
        x: redondear(marca.x),
        y: redondear(marca.y),
        tamano: redondear(marca.tamano),
        observacion: marca.observacion || '',
        creadoEn: marca.creadoEn,
      };
    });
  }, [marcas]);

  const resumenActual = useMemo(() => {
    const kmNumerico = kilometraje.trim() === '' ? null : Number(kilometraje);
    return {
      sistema: 'Mecano',
      tipoVehiculo,
      tipoVehiculoEtiqueta: MAPA_MODELOS[tipoVehiculo]?.etiqueta || 'Sedán',
      kilometraje: Number.isFinite(kmNumerico) ? kmNumerico : kilometraje.trim() || null,
      nivelCombustible: {
        porcentaje: combustible,
        etiqueta: formatearEtiquetaCombustible(combustible),
      },
      vehiculo,
      totalAverias: marcasEstructuradas.length,
      marcas: marcasEstructuradas,
    };
  }, [combustible, kilometraje, marcasEstructuradas, tipoVehiculo, vehiculo]);

  const jsonPreviewTexto = useMemo(() => {
    if (vistaJson === 'marcas') {
      const lista = jsonExportado ? jsonExportado.marcas : marcasEstructuradas;
      return JSON.stringify(lista, null, 2);
    }
    const payload = jsonExportado !== null ? jsonExportado : resumenActual;
    return JSON.stringify(payload, null, 2);
  }, [jsonExportado, marcasEstructuradas, resumenActual, vistaJson]);

  const alternarSoloLectura = () => {
    limpiarAnimacionCrecimiento();
    limpiarTimerPulsacionLarga();
    setMarcaParaEliminarId(null);
    setConfirmarLimpiarTodo(false);
    setSoloLectura((prev) => !prev);
  };

  const calcularCoordenadasPorcentaje = (clientX, clientY) => {
    const contenedor = diagramaRef.current;
    if (!contenedor) return null;
    const rect = contenedor.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;

    const x = limitar(((clientX - rect.left) / rect.width) * 100, 0, 100);
    const y = limitar(((clientY - rect.top) / rect.height) * 100, 0, 100);
    return { x, y };
  };

  const handleDiagramPointerDown = (e) => {
    if (soloLectura) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    // Si habia un menu contextual de eliminacion abierto, un toque en el fondo solo lo cierra
    if (marcaParaEliminarId !== null) {
      setMarcaParaEliminarId(null);
      return;
    }

    if (punteroActivoDiagramaRef.current !== null) return;

    const coords = calcularCoordenadasPorcentaje(e.clientX, e.clientY);
    if (!coords) return;

    e.preventDefault();
    if (typeof e.currentTarget.setPointerCapture === 'function') {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignorar si el navegador no soporta captura en este puntero
      }
    }

    punteroActivoDiagramaRef.current = e.pointerId;
    setConfirmarLimpiarTodo(false);

    const nuevoBorrador = {
      x: coords.x,
      y: coords.y,
      tamano: TAMANO_MINIMO,
      categoria: categoriaActiva,
    };

    borradorRef.current = nuevoBorrador;
    setBorradorMarca(nuevoBorrador);
    ultimoTiempoRef.current = performance.now();

    const pasoAnimacion = (ahora) => {
      if (!borradorRef.current || punteroActivoDiagramaRef.current === null) {
        return;
      }
      const deltaSegundos = Math.max(0, (ahora - ultimoTiempoRef.current) / 1000);
      ultimoTiempoRef.current = ahora;

      const siguienteTamano = Math.min(
        TAMANO_MAXIMO,
        borradorRef.current.tamano + deltaSegundos * VELOCIDAD_CRECIMIENTO_POR_SEGUNDO
      );

      if (siguienteTamano !== borradorRef.current.tamano) {
        const actualizado = { ...borradorRef.current, tamano: siguienteTamano };
        borradorRef.current = actualizado;
        setBorradorMarca(actualizado);
      }

      if (siguienteTamano < TAMANO_MAXIMO) {
        rafCrecimientoRef.current = requestAnimationFrame(pasoAnimacion);
      } else {
        rafCrecimientoRef.current = null;
      }
    };

    rafCrecimientoRef.current = requestAnimationFrame(pasoAnimacion);
  };

  const finalizarMarcaDiagrama = (e) => {
    if (punteroActivoDiagramaRef.current !== e.pointerId) return;

    const borradorFinal = borradorRef.current;
    limpiarAnimacionCrecimiento();

    if (!borradorFinal || soloLectura) return;

    const nuevaMarca = {
      id: crearIdMarca(),
      categoria: borradorFinal.categoria,
      vista: detectarVistaPorCoordenadas(borradorFinal.x, borradorFinal.y),
      x: redondear(borradorFinal.x),
      y: redondear(borradorFinal.y),
      tamano: redondear(borradorFinal.tamano),
      observacion: '',
      creadoEn: new Date().toISOString(),
    };

    setMarcas((prev) => [...prev, nuevaMarca]);
    setMarcaSeleccionadaId(nuevaMarca.id);
    setJsonExportado(null);
  };

  const cancelarMarcaDiagrama = (e) => {
    if (punteroActivoDiagramaRef.current !== e.pointerId) return;
    limpiarAnimacionCrecimiento();
  };

  const handleMarkerPointerDown = (e, marcaId) => {
    e.stopPropagation();
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    setMarcaSeleccionadaId(marcaId);

    if (soloLectura) return;

    e.preventDefault();
    limpiarTimerPulsacionLarga();

    if (marcaParaEliminarId && marcaParaEliminarId !== marcaId) {
      setMarcaParaEliminarId(null);
    }

    origenPulsacionMarcadorRef.current = {
      id: marcaId,
      x: e.clientX,
      y: e.clientY,
    };
    setMarcaEnPulsacionId(marcaId);

    timerPulsacionLargaRef.current = setTimeout(() => {
      timerPulsacionLargaRef.current = null;
      setMarcaEnPulsacionId(null);
      setMarcaParaEliminarId(marcaId);
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(25);
      }
    }, TIEMPO_PULSACION_LARGA_MS);
  };

  const handleMarkerPointerMove = (e, marcaId) => {
    e.stopPropagation();
    const origen = origenPulsacionMarcadorRef.current;
    if (!origen || origen.id !== marcaId) return;

    const dx = e.clientX - origen.x;
    const dy = e.clientY - origen.y;
    if (Math.hypot(dx, dy) > UMBRAL_DESPLAZAMIENTO_PX) {
      limpiarTimerPulsacionLarga();
    }
  };

  const handleMarkerPointerUp = (e, marcaId) => {
    e.stopPropagation();
    const seguiaEsperando = timerPulsacionLargaRef.current !== null;
    limpiarTimerPulsacionLarga();

    // Toque corto (o consulta en solo lectura): enfoca el renglon sincronizado en la lista
    if ((soloLectura || seguiaEsperando) && marcaParaEliminarId !== marcaId) {
      setMarcaSeleccionadaId(marcaId);
      const nodoLista = listaRefs.current.get(marcaId);
      if (nodoLista && typeof nodoLista.scrollIntoView === 'function') {
        nodoLista.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }
  };

  const handleMarkerPointerCancel = (e) => {
    e.stopPropagation();
    limpiarTimerPulsacionLarga();
  };

  const eliminarMarca = (marcaId) => {
    if (soloLectura) return;
    setMarcas((prev) => prev.filter((item) => item.id !== marcaId));
    if (marcaSeleccionadaId === marcaId) {
      setMarcaSeleccionadaId(null);
    }
    if (marcaParaEliminarId === marcaId) {
      setMarcaParaEliminarId(null);
    }
    setJsonExportado(null);
  };

  const actualizarObservacion = (marcaId, texto) => {
    if (soloLectura) return;
    setMarcas((prev) =>
      prev.map((item) =>
        item.id === marcaId ? { ...item, observacion: texto } : item
      )
    );
    setJsonExportado(null);
  };

  const limpiarTodasLasMarcas = () => {
    if (soloLectura) return;
    limpiarAnimacionCrecimiento();
    limpiarTimerPulsacionLarga();
    setMarcas([]);
    setMarcaSeleccionadaId(null);
    setMarcaParaEliminarId(null);
    setConfirmarLimpiarTodo(false);
    setJsonExportado(null);
  };

  const handleGuardarInspeccion = () => {
    const payloadCompleto = {
      ...resumenActual,
      generadoEn: new Date().toISOString(),
    };
    setJsonExportado(payloadCompleto);

    if (typeof onGuardar === 'function') {
      onGuardar(marcasEstructuradas, payloadCompleto);
    }

    setAvisoGuardado(true);
    if (timerAvisoRef.current !== null) {
      clearTimeout(timerAvisoRef.current);
    }
    timerAvisoRef.current = setTimeout(() => {
      setAvisoGuardado(false);
    }, 3000);
  };

  const handleCopiarJson = async () => {
    if (typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(jsonPreviewTexto);
      setEstadoCopiado(true);
      if (timerCopiadoRef.current !== null) {
        clearTimeout(timerCopiadoRef.current);
      }
      timerCopiadoRef.current = setTimeout(() => {
        setEstadoCopiado(false);
      }, 2000);
    } catch {
      // Ignorar si el navegador restringe el portapapeles
    }
  };

  const categoriaSeleccionadaObj = MAPA_CATEGORIAS[categoriaActiva] || CATEGORIAS_AVERIA[0];
  const etiquetaCombustible = formatearEtiquetaCombustible(combustible);

  // Derivados solo de presentacion (no alteran el payload)
  const conteoPorCategoria = marcasEstructuradas.reduce((acc, marca) => {
    acc[marca.categoria] = (acc[marca.categoria] || 0) + 1;
    return acc;
  }, {});
  const categoriaBorrador = borradorMarca
    ? MAPA_CATEGORIAS[borradorMarca.categoria] || CATEGORIAS_AVERIA[0]
    : null;
  const totalAverias = marcasEstructuradas.length;

  const actualizarCampoVehiculo = (campo) => (e) => {
    setVehiculo((prev) => ({ ...prev, [campo]: e.target.value }));
    setJsonExportado(null);
  };

  return (
    <div className="mecano-shell">
      <style>{ESTILOS_COMPONENTE}</style>

      {/* Barra superior con acciones globales */}
      <header className="mecano-topbar">
        <div className="container-xxl px-3 px-md-4">
          <div className="mecano-topbar-inner">
            <div className="mecano-marca">
              <span className="mecano-logo">
                <span className="mecano-logo-mark" aria-hidden="true" />
                Mecano
              </span>
              <h1 className="mecano-titulo">Recepción de vehículo</h1>
              <span className={`mecano-modo ${soloLectura ? 'is-lectura' : ''}`}>
                {soloLectura ? 'Solo lectura' : 'Editando'}
              </span>
            </div>

            <div className="mecano-acciones">
              <button
                type="button"
                className={`mecano-btn mecano-btn-fantasma ${soloLectura ? 'is-on' : ''}`}
                onClick={alternarSoloLectura}
                aria-pressed={soloLectura}
              >
                <IconoCandado abierto={!soloLectura} />
                <span>{soloLectura ? 'Desbloquear' : 'Bloquear'}</span>
              </button>

              {!soloLectura && marcas.length > 0 && (
                confirmarLimpiarTodo ? (
                  <>
                    <button
                      type="button"
                      className="mecano-btn mecano-btn-peligro"
                      onClick={limpiarTodasLasMarcas}
                    >
                      Borrar {marcas.length} marca{marcas.length === 1 ? '' : 's'}
                    </button>
                    <button
                      type="button"
                      className="mecano-btn mecano-btn-fantasma"
                      onClick={() => setConfirmarLimpiarTodo(false)}
                    >
                      Cancelar
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="mecano-btn mecano-btn-peligro-oscuro"
                    onClick={() => setConfirmarLimpiarTodo(true)}
                  >
                    <IconoBasura />
                    <span>Limpiar</span>
                  </button>
                )
              )}

              <button
                type="button"
                className="mecano-btn mecano-btn-senal"
                onClick={handleGuardarInspeccion}
              >
                <IconoGuardar />
                <span>Guardar inspección</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="container-xxl px-2 px-sm-3 px-md-4 py-3 py-md-4">
        {/* Ficha de recepcion */}
        <section className="mecano-ficha mb-3" aria-label="Datos de recepción">
          <div className="mecano-celda">
            <label htmlFor="mecano-orden">Orden de servicio</label>
            <input
              id="mecano-orden"
              type="text"
              placeholder="OS-1042"
              value={vehiculo.ordenServicio}
              readOnly={soloLectura}
              onChange={actualizarCampoVehiculo('ordenServicio')}
            />
          </div>

          <div className="mecano-celda">
            <label htmlFor="mecano-placas">Placa o VIN</label>
            <input
              id="mecano-placas"
              type="text"
              className="mecano-mayus"
              placeholder="ABC-123"
              value={vehiculo.placas}
              readOnly={soloLectura}
              onChange={actualizarCampoVehiculo('placas')}
            />
          </div>

          <div className="mecano-celda">
            <label htmlFor="mecano-unidad">Marca, modelo y año</label>
            <input
              id="mecano-unidad"
              type="text"
              placeholder="Toyota Corolla 2022"
              value={vehiculo.vehiculo}
              readOnly={soloLectura}
              onChange={actualizarCampoVehiculo('vehiculo')}
            />
          </div>

          <div className="mecano-celda">
            <label htmlFor="mecano-kilometraje">Kilometraje</label>
            <div className="mecano-celda-km">
              <input
                id="mecano-kilometraje"
                type="text"
                inputMode="numeric"
                placeholder="84520"
                value={kilometraje}
                readOnly={soloLectura}
                onChange={(e) => {
                  const soloDigitos = e.target.value.replace(/[^0-9]/g, '');
                  setKilometraje(soloDigitos);
                  setJsonExportado(null);
                }}
              />
              <span>km</span>
            </div>
          </div>

          <div className="mecano-celda mecano-celda-ancha">
            <label htmlFor="mecano-asesor">Inspector o asesor</label>
            <input
              id="mecano-asesor"
              type="text"
              placeholder="Nombre de quien recibe"
              value={vehiculo.asesor}
              readOnly={soloLectura}
              onChange={actualizarCampoVehiculo('asesor')}
            />
          </div>
        </section>

        <div className="row g-3 align-items-start">
          {/* Columna del plano */}
          <div className="col-12 col-lg-7">
            <section className="mecano-panel">
              <div className="mecano-herramientas">
                <div className="d-flex align-items-baseline justify-content-between gap-2 mb-2">
                  <h2 className="mecano-h2">Marcar avería</h2>
                  <p className="mecano-sub d-none d-sm-block">Mantenga presionado para ampliar la marca</p>
                </div>

                <div className="mecano-paleta" role="group" aria-label="Tipo de avería">
                  {CATEGORIAS_AVERIA.map((cat) => {
                    const activa = categoriaActiva === cat.id;
                    const cuenta = conteoPorCategoria[cat.id] || 0;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        disabled={soloLectura}
                        aria-pressed={activa}
                        className={`mecano-tool ${activa ? 'is-active' : ''}`}
                        onClick={() => setCategoriaActiva(cat.id)}
                        title={cat.descripcion}
                      >
                        <span className="mecano-tecla" style={{ backgroundColor: cat.color }} aria-hidden="true">
                          {cat.codigo}
                        </span>
                        <span className="mecano-tool-texto">
                          <span className="mecano-tool-nombre">{cat.etiqueta}</span>
                          <span className="mecano-tool-cuenta">
                            {cuenta === 0 ? 'Sin marcas' : `${cuenta} marcada${cuenta === 1 ? '' : 's'}`}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>

                <p className="mecano-ayuda">
                  {soloLectura ? (
                    'La hoja está bloqueada. Desbloquéela para agregar o borrar marcas.'
                  ) : (
                    <>
                      <strong>{categoriaSeleccionadaObj.etiqueta}:</strong> {categoriaSeleccionadaObj.descripcion.toLowerCase()}. Para borrar una marca, manténgala presionada medio segundo.
                    </>
                  )}
                </p>

                <div className="d-flex align-items-start gap-2 mt-3">
                  <span className="mecano-sub flex-shrink-0 pt-2" id="mecano-carroceria-etiqueta">
                    Carrocería
                  </span>
                  <div className="mecano-carrocerias" role="group" aria-labelledby="mecano-carroceria-etiqueta">
                    {MODELOS_VEHICULO.map((modelo) => {
                      const activo = tipoVehiculo === modelo.id;
                      return (
                        <button
                          key={modelo.id}
                          type="button"
                          disabled={soloLectura}
                          aria-pressed={activo}
                          className={`mecano-carroceria ${activo ? 'is-active' : ''}`}
                          onClick={() => {
                            setTipoVehiculo(modelo.id);
                            setJsonExportado(null);
                          }}
                        >
                          {modelo.etiqueta}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Lamina tecnica: plano + cajetin */}
              <div className="mecano-lamina">
                <div
                  ref={diagramaRef}
                  className={`mecano-canvas-wrapper ${soloLectura ? 'is-readonly' : ''}`}
                  onPointerDown={handleDiagramPointerDown}
                  onPointerUp={finalizarMarcaDiagrama}
                  onPointerCancel={cancelarMarcaDiagrama}
                  onLostPointerCapture={cancelarMarcaDiagrama}
                  onContextMenu={(e) => e.preventDefault()}
                  aria-label="Plano interactivo del vehículo para marcar averías"
                >
                  <PlanoVehiculoSVG modeloId={tipoVehiculo} />

                  {borradorMarca && categoriaBorrador && (
                    <div className="mecano-hud-pill">
                      <i style={{ backgroundColor: categoriaBorrador.color }} aria-hidden="true" />
                      <span>
                        {categoriaBorrador.etiqueta}, extensión{' '}
                        <span className="mecano-num">{borradorMarca.tamano.toFixed(1)}%</span>
                      </span>
                    </div>
                  )}

                  {soloLectura && (
                    <div className="mecano-hud-pill">Hoja bloqueada</div>
                  )}

                  {borradorMarca && categoriaBorrador && (
                    <div
                      className="mecano-marker-draft"
                      style={{
                        left: `${borradorMarca.x}%`,
                        top: `${borradorMarca.y}%`,
                        width: `${borradorMarca.tamano}%`,
                        backgroundColor: categoriaBorrador.fondo,
                        borderColor: categoriaBorrador.borde,
                      }}
                    >
                      <span className="mecano-marker-num">{marcas.length + 1}</span>
                    </div>
                  )}

                  {marcasEstructuradas.map((marca) => {
                    const cat = MAPA_CATEGORIAS[marca.categoria] || CATEGORIAS_AVERIA[0];
                    const esSeleccionada = marcaSeleccionadaId === marca.id;
                    const estaEnPulsacion = marcaEnPulsacionId === marca.id;
                    const mostrarEliminar = !soloLectura && marcaParaEliminarId === marca.id;

                    const popoverAbajo = marca.y < 18;
                    const estiloPopover =
                      marca.x < 22
                        ? { left: `${Math.max(2, marca.x)}%`, transform: 'translateX(0)' }
                        : marca.x > 78
                        ? { right: `${Math.max(2, 100 - marca.x)}%`, transform: 'translateX(0)' }
                        : { left: `${marca.x}%`, transform: 'translateX(-50%)' };

                    return (
                      <div key={marca.id}>
                        <button
                          type="button"
                          className={`mecano-marker ${esSeleccionada ? 'is-selected' : ''} ${
                            estaEnPulsacion ? 'is-holding-delete' : ''
                          }`}
                          style={{
                            left: `${marca.x}%`,
                            top: `${marca.y}%`,
                            width: `${marca.tamano}%`,
                            backgroundColor: cat.fondo,
                            borderColor: cat.borde,
                          }}
                          onPointerDown={(e) => handleMarkerPointerDown(e, marca.id)}
                          onPointerMove={(e) => handleMarkerPointerMove(e, marca.id)}
                          onPointerUp={(e) => handleMarkerPointerUp(e, marca.id)}
                          onPointerCancel={handleMarkerPointerCancel}
                          onContextMenu={(e) => e.preventDefault()}
                          onKeyDown={(e) => {
                            if (!soloLectura && (e.key === 'Delete' || e.key === 'Backspace')) {
                              e.preventDefault();
                              setMarcaParaEliminarId(marca.id);
                            }
                          }}
                          aria-label={`Avería ${marca.numero}: ${cat.etiqueta} en vista ${marca.vista}, tamaño ${marca.tamano}%`}
                        >
                          <span className="mecano-marker-num">{marca.numero}</span>
                        </button>

                        {mostrarEliminar && (
                          <div
                            className="mecano-delete-popover"
                            style={{
                              top: popoverAbajo ? `calc(${marca.y}% + 22px)` : undefined,
                              bottom: !popoverAbajo ? `calc(${100 - marca.y}% + 22px)` : undefined,
                              ...estiloPopover,
                            }}
                            onPointerDown={(e) => e.stopPropagation()}
                            onPointerUp={(e) => e.stopPropagation()}
                            onContextMenu={(e) => e.preventDefault()}
                          >
                            <span className="px-1 small fw-semibold">Marca {marca.numero}</span>
                            <button
                              type="button"
                              className="mecano-btn mecano-btn-peligro"
                              onClick={() => eliminarMarca(marca.id)}
                            >
                              Borrar
                            </button>
                            <button
                              type="button"
                              className="mecano-btn mecano-btn-fantasma"
                              onClick={() => setMarcaParaEliminarId(null)}
                            >
                              Cancelar
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="mecano-cajetin">
                  <div>
                    <span>Orden</span>
                    <strong>{vehiculo.ordenServicio || 'Sin asignar'}</strong>
                  </div>
                  <div>
                    <span>Carrocería</span>
                    <strong>{MAPA_MODELOS[tipoVehiculo]?.etiqueta}</strong>
                  </div>
                  <div>
                    <span>Averías</span>
                    <strong>{totalAverias}</strong>
                  </div>
                  <div>
                    <span>Tamaño de marca</span>
                    <strong>
                      {TAMANO_MINIMO}% a {TAMANO_MAXIMO}%
                    </strong>
                  </div>
                </div>
              </div>
            </section>
          </div>

          {/* Columna derecha */}
          <div className="col-12 col-lg-5 d-flex flex-column gap-3">
            {/* Combustible */}
            <section className="mecano-panel">
              <div className="mecano-panel-cab">
                <h2 className="mecano-h2">Combustible</h2>
                {combustible <= 15 && <span className="mecano-reserva">En reserva</span>}
              </div>

              <div className="mecano-combustible">
                <MedidorGasolinaSVG porcentaje={combustible} />

                <div>
                  <div className="mecano-combustible-lectura">
                    {combustible}%<small>{etiquetaCombustible}</small>
                  </div>

                  <div className="mecano-niveles" role="group" aria-label="Niveles rápidos de combustible">
                    {NIVELES_COMBUSTIBLE_RAPIDOS.map((nivel) => {
                      const activo = combustible === nivel.porcentaje;
                      return (
                        <button
                          key={nivel.porcentaje}
                          type="button"
                          disabled={soloLectura}
                          aria-pressed={activo}
                          className={`mecano-nivel ${activo ? 'is-active' : ''}`}
                          onClick={() => {
                            setCombustible(nivel.porcentaje);
                            setJsonExportado(null);
                          }}
                        >
                          {nivel.etiqueta}
                        </button>
                      );
                    })}
                  </div>

                  <label htmlFor="mecano-combustible-rango" className="visually-hidden">
                    Ajuste fino de nivel de gasolina
                  </label>
                  <input
                    id="mecano-combustible-rango"
                    type="range"
                    className="mecano-range"
                    min="0"
                    max="100"
                    step="5"
                    disabled={soloLectura}
                    value={combustible}
                    onChange={(e) => {
                      setCombustible(Number(e.target.value));
                      setJsonExportado(null);
                    }}
                  />
                </div>
              </div>
            </section>

            {/* Lista sincronizada de averias */}
            <section className="mecano-panel">
              <div className="mecano-panel-cab">
                <h2 className="mecano-h2">Averías registradas</h2>
                <span className="mecano-contador" aria-label={`${totalAverias} averías`}>
                  {totalAverias}
                </span>
              </div>

              {totalAverias === 0 ? (
                <div className="mecano-vacio">
                  {soloLectura ? (
                    <>
                      <strong>Sin averías</strong>
                      Esta inspección no tiene daños registrados.
                    </>
                  ) : (
                    <>
                      <strong>Vehículo sin marcas</strong>
                      Elija el tipo de avería y mantenga presionado sobre el plano donde está el daño.
                    </>
                  )}
                </div>
              ) : (
                <ul className="mecano-lista">
                  {marcasEstructuradas.map((marca) => {
                    const cat = MAPA_CATEGORIAS[marca.categoria] || CATEGORIAS_AVERIA[0];
                    const esSeleccionada = marcaSeleccionadaId === marca.id;

                    return (
                      <li
                        key={marca.id}
                        ref={(el) => {
                          if (el) {
                            listaRefs.current.set(marca.id, el);
                          } else {
                            listaRefs.current.delete(marca.id);
                          }
                        }}
                        className={`mecano-defect-item ${esSeleccionada ? 'is-selected' : ''}`}
                        style={{ borderLeftColor: cat.color }}
                        onClick={() => setMarcaSeleccionadaId(marca.id)}
                      >
                        <div className="mecano-defect-fila">
                          <span className="mecano-defect-num">{marca.numero}</span>
                          <span className="mecano-tecla" style={{ backgroundColor: cat.color }} aria-hidden="true">
                            {cat.codigo}
                          </span>
                          <div className="mecano-defect-info">
                            <strong>{cat.etiqueta}</strong>
                            <span title={`Coordenadas X ${marca.x}%, Y ${marca.y}%`}>
                              {marca.vista}, extensión {marca.tamano}%
                            </span>
                          </div>
                          {!soloLectura && (
                            <button
                              type="button"
                              className="mecano-btn mecano-btn-icono"
                              onClick={(e) => {
                                e.stopPropagation();
                                eliminarMarca(marca.id);
                              }}
                              aria-label={`Eliminar avería ${marca.numero}`}
                              title="Borrar"
                            >
                              <IconoBasura />
                            </button>
                          )}
                        </div>

                        {soloLectura ? (
                          <p className={`mecano-defect-obs-lectura ${marca.observacion ? '' : 'is-vacia'}`}>
                            {marca.observacion || 'Sin observaciones.'}
                          </p>
                        ) : (
                          <>
                            <label htmlFor={`obs-${marca.id}`} className="visually-hidden">
                              Observaciones de avería {marca.numero}
                            </label>
                            <input
                              id={`obs-${marca.id}`}
                              type="text"
                              className="mecano-defect-obs"
                              placeholder="Pieza y detalle del daño"
                              value={marca.observacion}
                              onFocus={() => setMarcaSeleccionadaId(marca.id)}
                              onChange={(e) => actualizarObservacion(marca.id, e.target.value)}
                            />
                          </>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {/* Datos exportados */}
            <details className="mecano-panel mecano-json">
              <summary>
                <div>
                  <h2 className="mecano-h2">Datos JSON</h2>
                  <p className="mecano-sub">
                    {jsonExportado !== null
                      ? 'Última inspección guardada'
                      : 'Vista previa, se actualiza al editar'}
                  </p>
                </div>
                <IconoChevron />
              </summary>

              <div className="mecano-json-cuerpo">
                <div className="mecano-json-controles">
                  <div className="mecano-segmento" role="group" aria-label="Contenido del JSON">
                    <button
                      type="button"
                      className={vistaJson === 'completo' ? 'is-on' : ''}
                      aria-pressed={vistaJson === 'completo'}
                      onClick={() => setVistaJson('completo')}
                    >
                      Completo
                    </button>
                    <button
                      type="button"
                      className={vistaJson === 'marcas' ? 'is-on' : ''}
                      aria-pressed={vistaJson === 'marcas'}
                      onClick={() => setVistaJson('marcas')}
                    >
                      Solo marcas
                    </button>
                  </div>

                  <button
                    type="button"
                    className={`mecano-btn mecano-btn-claro ${estadoCopiado ? 'is-on' : ''}`}
                    onClick={handleCopiarJson}
                  >
                    <IconoCopiar />
                    <span>{estadoCopiado ? 'Copiado' : 'Copiar'}</span>
                  </button>
                </div>

                <pre className="mecano-json-pre">{jsonPreviewTexto}</pre>
              </div>
            </details>
          </div>
        </div>
      </main>

      {avisoGuardado && (
        <div className="mecano-toast" role="status">
          <span>
            Inspección guardada con {totalAverias} avería{totalAverias === 1 ? '' : 's'}.
          </span>
          <button type="button" aria-label="Cerrar aviso" onClick={() => setAvisoGuardado(false)}>
            <IconoCerrar />
          </button>
        </div>
      )}
    </div>
  );
}
