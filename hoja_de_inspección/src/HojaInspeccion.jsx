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
 * Estilos propios minimos para ergonomia tactil, grilla tecnica, medidor y marcadores.
 * Complementa a Bootstrap 5 sin depender de hojas externas adicionales.
 */
const ESTILOS_COMPONENTE = `
  .mecano-shell {
    background-color: #f4f6f8;
    color: #0f172a;
    min-height: 100vh;
    font-family: system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  }

  .mecano-surface {
    background-color: #ffffff;
    border: 1px solid #dce2e8;
    border-radius: 0.75rem;
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
  }

  .mecano-mono {
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-variant-numeric: tabular-nums;
  }

  .mecano-cat-btn {
    min-height: 42px;
    border-radius: 0.5rem;
    border: 1px solid #cbd5e1;
    background-color: #ffffff;
    color: #1e293b;
    transition: border-color 0.15s ease, background-color 0.15s ease, box-shadow 0.15s ease;
    touch-action: manipulation;
  }

  .mecano-cat-btn:hover:not(:disabled) {
    border-color: #94a3b8;
    background-color: #f8fafc;
  }

  .mecano-cat-btn.is-active {
    background-color: #f8fafc;
    box-shadow: 0 0 0 2px currentColor;
    font-weight: 600;
  }

  .mecano-model-btn {
    min-height: 34px;
    border-radius: 0.45rem;
    border: 1px solid #cbd5e1;
    background-color: #ffffff;
    color: #334155;
    font-size: 0.78rem;
    padding: 0.25rem 0.6rem;
    transition: border-color 0.15s ease, background-color 0.15s ease, color 0.15s ease;
    touch-action: manipulation;
  }

  .mecano-model-btn:hover:not(:disabled) {
    border-color: #64748b;
    background-color: #f8fafc;
  }

  .mecano-model-btn.is-active {
    background-color: #0f172a;
    border-color: #0f172a;
    color: #ffffff;
    font-weight: 600;
  }

  .mecano-canvas-wrapper {
    position: relative;
    width: 100%;
    aspect-ratio: 880 / 860;
    background-color: #f8fafc;
    background-image: radial-gradient(#cbd5e1 1px, transparent 1px);
    background-size: 16px 16px;
    border: 1px solid #cbd5e1;
    border-radius: 0.625rem;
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

  .mecano-marker {
    position: absolute;
    transform: translate(-50%, -50%);
    aspect-ratio: 1 / 1;
    min-width: 18px;
    min-height: 18px;
    border-radius: 9999px;
    border: 1.75px solid;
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
  }

  /* Amplia ligeramente la zona tactil invisible sin agrandar la marca visual inicial */
  .mecano-marker::after {
    content: '';
    position: absolute;
    inset: -5px;
    border-radius: 9999px;
  }

  .mecano-marker.is-selected {
    z-index: 4;
    box-shadow: 0 0 0 2px #ffffff, 0 0 0 4px #0f172a;
  }

  .mecano-marker.is-holding-delete {
    animation: mecano-hold-pulse 0.5s linear forwards;
  }

  @keyframes mecano-hold-pulse {
    0% {
      box-shadow: 0 0 0 0 rgba(185, 28, 28, 0.35);
    }
    100% {
      box-shadow: 0 0 0 8px rgba(185, 28, 28, 0.12);
    }
  }

  .mecano-marker-draft {
    position: absolute;
    transform: translate(-50%, -50%);
    aspect-ratio: 1 / 1;
    min-width: 18px;
    min-height: 18px;
    border-radius: 9999px;
    border: 1.75px dashed;
    pointer-events: none;
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 5;
  }

  .mecano-marker-num {
    font-size: 0.62rem;
    font-weight: 700;
    line-height: 1;
    color: #ffffff;
    background-color: #0f172a;
    border-radius: 9999px;
    min-width: 15px;
    height: 15px;
    padding: 0 3px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.25);
    pointer-events: none;
  }

  .mecano-delete-popover {
    position: absolute;
    z-index: 15;
    background-color: #ffffff;
    border: 1px solid #cbd5e1;
    border-radius: 0.5rem;
    padding: 0.375rem;
    box-shadow: 0 10px 25px -5px rgba(15, 23, 42, 0.22);
    display: flex;
    align-items: center;
    gap: 0.375rem;
    white-space: nowrap;
  }

  .mecano-hud-pill {
    position: absolute;
    top: 0.5rem;
    left: 50%;
    transform: translateX(-50%);
    z-index: 10;
    background-color: rgba(15, 23, 42, 0.9);
    color: #f8fafc;
    font-size: 0.75rem;
    padding: 0.25rem 0.65rem;
    border-radius: 9999px;
    pointer-events: none;
    white-space: nowrap;
  }

  .mecano-defect-item {
    border: 1px solid #e2e8f0;
    border-radius: 0.5rem;
    background-color: #ffffff;
    transition: border-color 0.15s ease, background-color 0.15s ease;
  }

  .mecano-defect-item.is-selected {
    border-color: #0f172a;
    background-color: #f8fafc;
  }

  .mecano-fuel-btn {
    min-height: 34px;
    min-width: 42px;
    font-size: 0.75rem;
    border: 1px solid #cbd5e1;
    border-radius: 0.375rem;
    background-color: #ffffff;
    color: #334155;
    touch-action: manipulation;
  }

  .mecano-fuel-btn.is-active {
    background-color: #0f172a;
    border-color: #0f172a;
    color: #ffffff;
    font-weight: 600;
  }

  .mecano-json-pre {
    background-color: #0f172a;
    color: #e2e8f0;
    border-radius: 0.5rem;
    padding: 0.875rem;
    font-size: 0.78rem;
    line-height: 1.45;
    max-height: 280px;
    overflow: auto;
    margin: 0;
  }

  @media (max-width: 575.98px) {
    .mecano-marker-num {
      font-size: 0.58rem;
      min-width: 14px;
      height: 14px;
    }
  }
`;

function IconoBasura() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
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
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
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
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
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

/**
 * Medidor grafico semicircular de nivel de combustible con aguja dinamica.
 */
function MedidorGasolinaSVG({ porcentaje }) {
  const nivel = limitar(porcentaje, 0, 100);
  // Angulo en radianes de pi (izquierda E) a 0 (derecha F)
  const rad = Math.PI * (1 - nivel / 100);
  const cx = 70;
  const cy = 62;
  const radioAguja = 40;
  const puntaX = cx + Math.cos(rad) * radioAguja;
  const puntaY = cy - Math.sin(rad) * radioAguja;
  const enReserva = nivel <= 15;

  return (
    <svg width="140" height="76" viewBox="0 0 140 76" aria-hidden="true">
      {/* Arco base */}
      <path
        d="M 20 62 A 50 50 0 0 1 120 62"
        fill="none"
        stroke="#e2e8f0"
        strokeWidth="8"
        strokeLinecap="round"
      />
      {/* Zona de reserva (E hasta ~18%) */}
      <path
        d="M 20 62 A 50 50 0 0 1 28 35"
        fill="none"
        stroke="#dc2626"
        strokeWidth="8"
        strokeLinecap="round"
      />
      {/* Marcas de cuartos */}
      {[0, 0.25, 0.5, 0.75, 1].map((t) => {
        const ang = Math.PI * (1 - t);
        const x1 = cx + Math.cos(ang) * 43;
        const y1 = cy - Math.sin(ang) * 43;
        const x2 = cx + Math.cos(ang) * 53;
        const y2 = cy - Math.sin(ang) * 53;
        return (
          <line
            key={t}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke="#475569"
            strokeWidth={t === 0 || t === 0.5 || t === 1 ? '2' : '1.2'}
          />
        );
      })}
      {/* Etiquetas E / 1/2 / F */}
      <text x="14" y="72" fontSize="10" fontWeight="700" fill="#b91c1c" textAnchor="middle">
        E
      </text>
      <text x="70" y="10" fontSize="9" fontWeight="700" fill="#475569" textAnchor="middle">
        1/2
      </text>
      <text x="126" y="72" fontSize="10" fontWeight="700" fill="#0f172a" textAnchor="middle">
        F
      </text>
      {/* Aguja */}
      <line
        x1={cx}
        y1={cy}
        x2={puntaX}
        y2={puntaY}
        stroke={enReserva ? '#b91c1c' : '#0f172a'}
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <circle cx={cx} cy={cy} r="5" fill="#0f172a" />
    </svg>
  );
}

/**
 * Renderiza el perfil lateral completo (en coordenadas locales 0..880 x 0..190).
 * Se reutiliza reflejado horizontalmente para Lateral Derecha (Copiloto).
 */
function PerfilLateral({ cfg, mostrarTapaCombustible }) {
  const trazoPrincipal = '#334155';
  const trazoSecundario = '#64748b';
  const rellenoCarroceria = '#ffffff';
  const rellenoCristal = '#e2e8f0';
  const rellenoLlanta = '#1e293b';
  const rellenoRin = '#cbd5e1';

  return (
    <g>
      {/* Suelo de referencia */}
      <line x1="90" y1="176" x2="790" y2="176" stroke="#cbd5e1" strokeWidth="1.2" />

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
          <rect x="424" y="54" width="16" height="28" rx="4" fill="#cbd5e1" stroke={trazoPrincipal} strokeWidth="1.4" />
          <rect x="520" y="56" width="15" height="26" rx="4" fill="#cbd5e1" stroke={trazoPrincipal} strokeWidth="1.4" />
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

  const trazoPrincipal = '#334155';
  const trazoSecundario = '#64748b';
  const rellenoCarroceria = '#ffffff';
  const rellenoCristal = '#e2e8f0';
  const rellenoLlanta = '#1e293b';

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
      <line x1="440" y1="8" x2="440" y2="218" stroke="#cbd5e1" strokeWidth="1" strokeDasharray="5 5" />
      <line x1="16" y1="224" x2="864" y2="224" stroke="#cbd5e1" strokeWidth="1" strokeDasharray="5 5" />
      <line x1="16" y1="456" x2="864" y2="456" stroke="#cbd5e1" strokeWidth="1" strokeDasharray="5 5" />
      <line x1="16" y1="658" x2="864" y2="658" stroke="#cbd5e1" strokeWidth="1" strokeDasharray="5 5" />

      {/* ============================================================
          VISTA FRONTAL (Cuadrante superior izquierdo)
         ============================================================ */}
      <g>
        <text x="220" y="22" textAnchor="middle" fill="#475569" fontSize="12" fontWeight="700" letterSpacing="1.2">
          FRONTAL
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
            <rect x="150" y="70" width="20" height="22" rx="4" fill="#cbd5e1" stroke={trazoSecundario} strokeWidth="1.2" />
            <rect x="270" y="70" width="20" height="22" rx="4" fill="#cbd5e1" stroke={trazoSecundario} strokeWidth="1.2" />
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
        <rect x="170" y={f.parabrisasBottomY + 16} width="100" height={f.parrillaH} rx="5" fill="#f1f5f9" stroke={trazoPrincipal} strokeWidth="1.6" />
        <line x1="175" y1={f.parabrisasBottomY + 24} x2="265" y2={f.parabrisasBottomY + 24} stroke={trazoSecundario} strokeWidth="1.2" />
        <line x1="175" y1={f.parabrisasBottomY + 32} x2="265" y2={f.parabrisasBottomY + 32} stroke={trazoSecundario} strokeWidth="1.2" />
        {/* Placa y defensa */}
        <line x1="94" y1={f.cuerpoBottomY - 26} x2="346" y2={f.cuerpoBottomY - 26} stroke={trazoSecundario} strokeWidth="1.2" />
        <rect x="188" y={f.cuerpoBottomY - 21} width="64" height="14" rx="2" fill="#f8fafc" stroke={trazoSecundario} strokeWidth="1.2" />
        <rect x="104" y={f.cuerpoBottomY - 22} width="28" height="11" rx="3" fill={rellenoCristal} stroke={trazoSecundario} strokeWidth="1.2" />
        <rect x="308" y={f.cuerpoBottomY - 22} width="28" height="11" rx="3" fill={rellenoCristal} stroke={trazoSecundario} strokeWidth="1.2" />
      </g>

      {/* ============================================================
          VISTA TRASERA (Cuadrante superior derecho)
         ============================================================ */}
      <g>
        <text x="660" y="22" textAnchor="middle" fill="#475569" fontSize="12" fontWeight="700" letterSpacing="1.2">
          TRASERA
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
            <rect x="590" y="70" width="20" height="22" rx="4" fill="#cbd5e1" stroke={trazoSecundario} strokeWidth="1.2" />
            <rect x="710" y="70" width="20" height="22" rx="4" fill="#cbd5e1" stroke={trazoSecundario} strokeWidth="1.2" />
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
        <rect x="628" y={t.cristalBottomY + 16} width="64" height="19" rx="3" fill="#f8fafc" stroke={trazoSecundario} strokeWidth="1.3" />
        <line x1="534" y1={t.cuerpoBottomY - 26} x2="786" y2={t.cuerpoBottomY - 26} stroke={trazoSecundario} strokeWidth="1.2" />
        <rect x="550" y={t.cuerpoBottomY - 18} width="26" height="7" rx="2" fill="#fecaca" stroke={trazoSecundario} strokeWidth="1" />
        <rect x="744" y={t.cuerpoBottomY - 18} width="26" height="7" rx="2" fill="#fecaca" stroke={trazoSecundario} strokeWidth="1" />
      </g>

      {/* ============================================================
          VISTA SUPERIOR (Techo, cofre, cajuela / batea / cabina)
         ============================================================ */}
      <g>
        <text x="440" y="244" textAnchor="middle" fill="#475569" fontSize="12" fontWeight="700" letterSpacing="1.2">
          SUPERIOR
        </text>
        <text x="86" y="346" textAnchor="middle" fill="#64748b" fontSize="10" fontWeight="600">
          FRENTE
        </text>
        <text x="794" y="346" textAnchor="middle" fill="#64748b" fontSize="10" fontWeight="600">
          ATRÁS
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
            <rect x={s.parabrisasFinX} y={supTop + 24} width={s.techoFinX - s.parabrisasFinX} height={supBot - supTop - 48} rx="8" fill="#f1f5f9" stroke={trazoPrincipal} strokeWidth="1.7" />
            {/* Asientos delanteros y traseros */}
            <rect x={s.parabrisasFinX + 44} y={supTop + 34} width="44" height="36" rx="6" fill="#cbd5e1" stroke={trazoSecundario} strokeWidth="1.2" />
            <rect x={s.parabrisasFinX + 44} y={supBot - 70} width="44" height="36" rx="6" fill="#cbd5e1" stroke={trazoSecundario} strokeWidth="1.2" />
            <rect x={s.parabrisasFinX + 132} y={supTop + 36} width="38" height="34" rx="5" fill="#cbd5e1" stroke={trazoSecundario} strokeWidth="1.2" />
            <rect x={s.parabrisasFinX + 132} y={supBot - 70} width="38" height="34" rx="5" fill="#cbd5e1" stroke={trazoSecundario} strokeWidth="1.2" />
            <path d={`M ${s.techoFinX} ${supTop + 20} L ${s.atrasX - 26} ${supTop + 24} L ${s.atrasX - 26} ${supBot - 24} L ${s.techoFinX} ${supBot - 20}`} fill="none" stroke={trazoSecundario} strokeWidth="1.3" />
          </g>
        ) : s.tipo === 'pickup' ? (
          <g>
            {/* Cabina */}
            <rect x={s.parabrisasFinX} y={supTop + 22} width={s.techoFinX - s.parabrisasFinX} height={supBot - supTop - 44} rx="5" fill="#f8fafc" stroke={trazoPrincipal} strokeWidth="1.7" />
            <rect x={s.techoFinX} y={supTop + 26} width={s.medallonFinX - s.techoFinX} height={supBot - supTop - 52} fill={rellenoCristal} stroke={trazoPrincipal} strokeWidth="1.5" />
            {/* Batea abierta con nervaduras */}
            <rect x={s.medallonFinX + 8} y={supTop + 14} width={s.atrasX - s.medallonFinX - 24} height={supBot - supTop - 28} rx="4" fill="#e2e8f0" stroke={trazoPrincipal} strokeWidth="1.7" />
            {[0.25, 0.5, 0.75].map((ratio) => {
              const yLinea = supTop + 14 + (supBot - supTop - 28) * ratio;
              return (
                <line
                  key={ratio}
                  x1={s.medallonFinX + 18}
                  y1={yLinea}
                  x2={s.atrasX - 24}
                  y2={yLinea}
                  stroke="#94a3b8"
                  strokeWidth="1.2"
                />
              );
            })}
          </g>
        ) : (
          <g>
            <rect x={s.parabrisasFinX} y={supTop + 24} width={s.techoFinX - s.parabrisasFinX} height={supBot - supTop - 48} rx="6" fill="#f8fafc" stroke={trazoPrincipal} strokeWidth="1.7" />
            {s.tipo === 'furgoneta' ? (
              <>
                <line x1={s.parabrisasFinX + 60} y1={supTop + 34} x2={s.techoFinX - 30} y2={supTop + 34} stroke="#cbd5e1" strokeWidth="2" />
                <line x1={s.parabrisasFinX + 60} y1={supBot - 34} x2={s.techoFinX - 30} y2={supBot - 34} stroke="#cbd5e1" strokeWidth="2" />
              </>
            ) : (
              <>
                <rect x={s.parabrisasFinX + 34} y={supTop + 38} width="64" height={supBot - supTop - 76} rx="4" fill="none" stroke="#94a3b8" strokeWidth="1.2" strokeDasharray="4 3" />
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
        <text x="440" y="472" textAnchor="middle" fill="#475569" fontSize="12" fontWeight="700" letterSpacing="1.2">
          LATERAL IZQUIERDA (PILOTO)
        </text>
        <text x="84" y="576" textAnchor="middle" fill="#64748b" fontSize="10" fontWeight="600">
          FRENTE
        </text>
        <g transform="translate(0, 460)">
          <PerfilLateral cfg={cfg.lateral} mostrarTapaCombustible={false} />
        </g>
      </g>

      {/* ============================================================
          LATERAL DERECHA - COPILOTO (Frente a la derecha)
         ============================================================ */}
      <g>
        <text x="440" y="674" textAnchor="middle" fill="#475569" fontSize="12" fontWeight="700" letterSpacing="1.2">
          LATERAL DERECHA (COPILOTO)
        </text>
        <text x="796" y="778" textAnchor="middle" fill="#64748b" fontSize="10" fontWeight="600">
          FRENTE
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

  return (
    <div className="mecano-shell py-3 py-md-4">
      <style>{ESTILOS_COMPONENTE}</style>

      <div className="container-xxl px-2 px-sm-3 px-md-4">
        {/* Encabezado principal */}
        <header className="mecano-surface p-3 mb-3">
          <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-2">
            <div>
              <div className="d-flex align-items-center gap-2 flex-wrap">
                <span className="badge text-bg-dark text-uppercase fw-semibold px-2 py-1">
                  Mecano
                </span>
                <h1 className="h5 mb-0 fw-bold text-dark">
                  Hoja de inspección visual de averías
                </h1>
                <span
                  className={`badge ${
                    soloLectura
                      ? 'text-bg-secondary'
                      : 'bg-primary-subtle text-primary-emphasis border border-primary-subtle'
                  }`}
                >
                  {soloLectura ? 'Solo lectura' : 'Modo recepción'}
                </span>
              </div>
              <p className="text-secondary small mb-0 mt-1">
                Toque y mantenga sobre el plano para marcar la extensión de la avería. Mantenga 0.5 s sobre una marca para eliminarla.
              </p>
            </div>

            <div className="d-flex flex-wrap align-items-center gap-2">
              <button
                type="button"
                className={`btn btn-sm d-inline-flex align-items-center gap-2 ${
                  soloLectura ? 'btn-dark' : 'btn-outline-secondary'
                }`}
                onClick={alternarSoloLectura}
                aria-pressed={soloLectura}
              >
                <IconoCandado abierto={!soloLectura} />
                <span>{soloLectura ? 'Habilitar edición' : 'Vista solo lectura'}</span>
              </button>

              {!soloLectura && marcas.length > 0 && (
                confirmarLimpiarTodo ? (
                  <div className="d-inline-flex align-items-center gap-1">
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={limpiarTodasLasMarcas}
                    >
                      Confirmar limpieza
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-secondary"
                      onClick={() => setConfirmarLimpiarTodo(false)}
                    >
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-danger d-inline-flex align-items-center gap-1"
                    onClick={() => setConfirmarLimpiarTodo(true)}
                  >
                    <IconoBasura />
                    <span>Limpiar todo</span>
                  </button>
                )
              )}

              <button
                type="button"
                className="btn btn-sm btn-primary d-inline-flex align-items-center gap-2 fw-semibold"
                onClick={handleGuardarInspeccion}
              >
                <IconoGuardar />
                <span>Guardar / Exportar JSON</span>
              </button>
            </div>
          </div>

          {/* Datos compactos de recepcion incluyendo kilometraje */}
          <div className="row g-2 mt-2 pt-2 border-top">
            <div className="col-6 col-md-2">
              <label htmlFor="mecano-orden" className="form-label small text-secondary mb-1">
                Orden de servicio
              </label>
              <input
                id="mecano-orden"
                type="text"
                className="form-control form-control-sm mecano-mono"
                placeholder="OS-1042"
                value={vehiculo.ordenServicio}
                readOnly={soloLectura}
                onChange={(e) => {
                  setVehiculo((prev) => ({ ...prev, ordenServicio: e.target.value }));
                  setJsonExportado(null);
                }}
              />
            </div>

            <div className="col-6 col-md-2">
              <label htmlFor="mecano-placas" className="form-label small text-secondary mb-1">
                Placas / VIN
              </label>
              <input
                id="mecano-placas"
                type="text"
                className="form-control form-control-sm mecano-mono text-uppercase"
                placeholder="ABC-123-D"
                value={vehiculo.placas}
                readOnly={soloLectura}
                onChange={(e) => {
                  setVehiculo((prev) => ({ ...prev, placas: e.target.value }));
                  setJsonExportado(null);
                }}
              />
            </div>

            <div className="col-6 col-md-3">
              <label htmlFor="mecano-unidad" className="form-label small text-secondary mb-1">
                Marca / Modelo / Año
              </label>
              <input
                id="mecano-unidad"
                type="text"
                className="form-control form-control-sm"
                placeholder="Ej. Corolla 2022"
                value={vehiculo.vehiculo}
                readOnly={soloLectura}
                onChange={(e) => {
                  setVehiculo((prev) => ({ ...prev, vehiculo: e.target.value }));
                  setJsonExportado(null);
                }}
              />
            </div>

            <div className="col-6 col-md-2">
              <label htmlFor="mecano-kilometraje" className="form-label small text-secondary mb-1">
                Kilometraje
              </label>
              <div className="input-group input-group-sm">
                <input
                  id="mecano-kilometraje"
                  type="text"
                  inputMode="numeric"
                  className="form-control mecano-mono"
                  placeholder="84520"
                  value={kilometraje}
                  readOnly={soloLectura}
                  onChange={(e) => {
                    const soloDigitos = e.target.value.replace(/[^0-9]/g, '');
                    setKilometraje(soloDigitos);
                    setJsonExportado(null);
                  }}
                />
                <span className="input-group-text mecano-mono">km</span>
              </div>
            </div>

            <div className="col-12 col-md-3">
              <label htmlFor="mecano-asesor" className="form-label small text-secondary mb-1">
                Inspector / Asesor
              </label>
              <input
                id="mecano-asesor"
                type="text"
                className="form-control form-control-sm"
                placeholder="Nombre del técnico"
                value={vehiculo.asesor}
                readOnly={soloLectura}
                onChange={(e) => {
                  setVehiculo((prev) => ({ ...prev, asesor: e.target.value }));
                  setJsonExportado(null);
                }}
              />
            </div>
          </div>
        </header>

        {avisoGuardado && (
          <div className="alert alert-success py-2 px-3 small d-flex align-items-center justify-content-between mb-3" role="status">
            <span>
              Inspección exportada correctamente ({marcasEstructuradas.length} avería{marcasEstructuradas.length === 1 ? '' : 's'}).
            </span>
            <button
              type="button"
              className="btn-close btn-sm"
              aria-label="Cerrar aviso"
              onClick={() => setAvisoGuardado(false)}
            />
          </div>
        )}

        {/* Cuerpo principal responsivo */}
        <div className="row g-3 align-items-start">
          {/* Columna del diagrama */}
          <div className="col-12 col-lg-7">
            <section className="mecano-surface p-3">
              {/* Selector de carroceria (9 modelos) */}
              <div className="mb-3 pb-3 border-bottom">
                <div className="d-flex align-items-center justify-content-between mb-2">
                  <span className="small fw-semibold text-uppercase text-secondary">
                    Tipo de carrocería
                  </span>
                  <span className="small fw-semibold text-dark">
                    {MAPA_MODELOS[tipoVehiculo]?.etiqueta}
                  </span>
                </div>
                <div className="d-flex flex-wrap gap-1" role="group" aria-label="Modelos de vehículo">
                  {MODELOS_VEHICULO.map((modelo) => {
                    const activo = tipoVehiculo === modelo.id;
                    return (
                      <button
                        key={modelo.id}
                        type="button"
                        disabled={soloLectura}
                        aria-pressed={activo}
                        className={`mecano-model-btn ${activo ? 'is-active' : ''}`}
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

              {/* Selector de tipo de averia */}
              <div className="mb-3">
                <div className="d-flex align-items-center justify-content-between mb-2">
                  <span className="small fw-semibold text-uppercase text-secondary">
                    Tipo de avería activo
                  </span>
                  <span className="small text-secondary">
                    {soloLectura
                      ? 'Edición deshabilitada'
                      : categoriaSeleccionadaObj.descripcion}
                  </span>
                </div>

                <div className="row g-2" role="group" aria-label="Categorías de avería">
                  {CATEGORIAS_AVERIA.map((cat) => {
                    const activa = categoriaActiva === cat.id;
                    return (
                      <div key={cat.id} className="col-6 col-sm-4 col-md">
                        <button
                          type="button"
                          disabled={soloLectura}
                          aria-pressed={activa}
                          className={`mecano-cat-btn w-100 px-2 py-2 d-flex align-items-center justify-content-center gap-2 small ${
                            activa ? 'is-active' : ''
                          }`}
                          style={{
                            color: activa ? cat.color : undefined,
                            borderColor: activa ? cat.borde : undefined,
                          }}
                          onClick={() => setCategoriaActiva(cat.id)}
                        >
                          <span
                            className="rounded-circle flex-shrink-0"
                            style={{
                              width: '11px',
                              height: '11px',
                              backgroundColor: cat.color,
                              display: 'inline-block',
                            }}
                            aria-hidden="true"
                          />
                          <span className="text-truncate">{cat.etiqueta}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Contenedor interactivo del plano SVG */}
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

                {/* Indicador HUD superior durante pulsacion sostenida */}
                {borradorMarca && (
                  <div className="mecano-hud-pill mecano-mono">
                    {(MAPA_CATEGORIAS[borradorMarca.categoria] || CATEGORIAS_AVERIA[0]).etiqueta} | Extensión: {borradorMarca.tamano.toFixed(1)}%
                  </div>
                )}

                {soloLectura && (
                  <div className="mecano-hud-pill">
                    Vista previa en solo lectura
                  </div>
                )}

                {/* Borrador activo mientras el usuario mantiene presionado */}
                {borradorMarca && (
                  <div
                    className="mecano-marker-draft"
                    style={{
                      left: `${borradorMarca.x}%`,
                      top: `${borradorMarca.y}%`,
                      width: `${borradorMarca.tamano}%`,
                      backgroundColor: (MAPA_CATEGORIAS[borradorMarca.categoria] || CATEGORIAS_AVERIA[0]).fondo,
                      borderColor: (MAPA_CATEGORIAS[borradorMarca.categoria] || CATEGORIAS_AVERIA[0]).borde,
                    }}
                  >
                    <span className="mecano-marker-num">
                      {marcas.length + 1}
                    </span>
                  </div>
                )}

                {/* Marcadores fijados */}
                {marcasEstructuradas.map((marca) => {
                  const cat = MAPA_CATEGORIAS[marca.categoria] || CATEGORIAS_AVERIA[0];
                  const esSeleccionada = marcaSeleccionadaId === marca.id;
                  const estaEnPulsacion = marcaEnPulsacionId === marca.id;
                  const mostrarEliminar = !soloLectura && marcaParaEliminarId === marca.id;

                  const popoverAbajo = marca.y < 18;
                  const estiloPopover =
                    marca.x < 22
                      ? {
                          left: `${Math.max(2, marca.x)}%`,
                          transform: 'translateX(0)',
                        }
                      : marca.x > 78
                      ? {
                          right: `${Math.max(2, 100 - marca.x)}%`,
                          transform: 'translateX(0)',
                        }
                      : {
                          left: `${marca.x}%`,
                          transform: 'translateX(-50%)',
                        };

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
                            top: popoverAbajo ? `calc(${marca.y}% + 20px)` : undefined,
                            bottom: !popoverAbajo ? `calc(${100 - marca.y}% + 20px)` : undefined,
                            ...estiloPopover,
                          }}
                          onPointerDown={(e) => e.stopPropagation()}
                          onPointerUp={(e) => e.stopPropagation()}
                          onContextMenu={(e) => e.preventDefault()}
                        >
                          <span className="small fw-semibold text-dark px-1">
                            Marca #{marca.numero}
                          </span>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm py-1 px-2"
                            onClick={() => eliminarMarca(marca.id)}
                          >
                            Eliminar
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline-secondary btn-sm py-1 px-2"
                            onClick={() => setMarcaParaEliminarId(null)}
                          >
                            Cerrar
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mt-2 text-secondary small">
                <span>
                  Escala proporcional al diagrama ({TAMANO_MINIMO}% min - {TAMANO_MAXIMO}% max)
                </span>
                <span className="mecano-mono">
                  Total marcadas: {marcasEstructuradas.length}
                </span>
              </div>
            </section>
          </div>

          {/* Columna derecha: Medidor de gasolina, lista sincronizada y JSON */}
          <div className="col-12 col-lg-5 d-flex flex-column gap-3">
            {/* Apartado de medidor de gasolina */}
            <section className="mecano-surface p-3">
              <div className="d-flex align-items-center justify-content-between mb-2">
                <h2 className="h6 mb-0 fw-bold text-dark">
                  Medidor de gasolina
                </h2>
                <span
                  className={`badge mecano-mono ${
                    combustible <= 15
                      ? 'bg-danger-subtle text-danger-emphasis border border-danger-subtle'
                      : 'text-bg-light border text-dark'
                  }`}
                >
                  {combustible}% ({etiquetaCombustible})
                </span>
              </div>

              <div className="d-flex flex-column flex-sm-row align-items-center gap-3">
                <div className="flex-shrink-0">
                  <MedidorGasolinaSVG porcentaje={combustible} />
                </div>

                <div className="w-100">
                  <div className="d-flex flex-wrap gap-1 mb-2" role="group" aria-label="Niveles rápidos de combustible">
                    {NIVELES_COMBUSTIBLE_RAPIDOS.map((nivel) => {
                      const activo = combustible === nivel.porcentaje;
                      return (
                        <button
                          key={nivel.porcentaje}
                          type="button"
                          disabled={soloLectura}
                          aria-pressed={activo}
                          className={`mecano-fuel-btn mecano-mono px-2 ${activo ? 'is-active' : ''}`}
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

                  <div>
                    <label htmlFor="mecano-combustible-rango" className="visually-hidden">
                      Ajuste fino de nivel de gasolina
                    </label>
                    <input
                      id="mecano-combustible-rango"
                      type="range"
                      className="form-range"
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
              </div>
            </section>

            {/* Lista sincronizada de averias */}
            <section className="mecano-surface p-3">
              <div className="d-flex align-items-center justify-content-between mb-2">
                <h2 className="h6 mb-0 fw-bold text-dark">
                  Averías registradas
                </h2>
                <span className="badge text-bg-light border text-dark mecano-mono">
                  {marcasEstructuradas.length}
                </span>
              </div>

              {marcasEstructuradas.length === 0 ? (
                <div className="border rounded-3 bg-light p-4 text-center text-secondary small">
                  {soloLectura
                    ? 'No hay averías registradas en esta inspección.'
                    : 'Sin marcas registradas. Seleccione un tipo de avería y mantenga presionado sobre el vehículo para agregar la primera.'}
                </div>
              ) : (
                <div className="d-flex flex-column gap-2" style={{ maxHeight: '360px', overflowY: 'auto' }}>
                  {marcasEstructuradas.map((marca) => {
                    const cat = MAPA_CATEGORIAS[marca.categoria] || CATEGORIAS_AVERIA[0];
                    const esSeleccionada = marcaSeleccionadaId === marca.id;

                    return (
                      <div
                        key={marca.id}
                        ref={(el) => {
                          if (el) {
                            listaRefs.current.set(marca.id, el);
                          } else {
                            listaRefs.current.delete(marca.id);
                          }
                        }}
                        className={`mecano-defect-item p-2 p-sm-3 ${
                          esSeleccionada ? 'is-selected' : ''
                        }`}
                        onClick={() => setMarcaSeleccionadaId(marca.id)}
                      >
                        <div className="d-flex align-items-center justify-content-between gap-2 mb-2">
                          <div className="d-flex align-items-center gap-2 flex-wrap">
                            <span
                              className="badge rounded-pill mecano-mono"
                              style={{
                                backgroundColor: cat.color,
                                color: '#ffffff',
                              }}
                            >
                              #{marca.numero}
                            </span>
                            <span className="fw-semibold small text-dark">
                              {cat.etiqueta}
                            </span>
                            <span className="badge text-bg-light border text-secondary fw-normal">
                              {marca.vista}
                            </span>
                          </div>

                          <div className="d-flex align-items-center gap-2">
                            <span className="small text-secondary mecano-mono">
                              {marca.tamano}%
                            </span>
                            {!soloLectura && (
                              <button
                                type="button"
                                className="btn btn-outline-danger btn-sm py-1 px-2 d-inline-flex align-items-center gap-1"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  eliminarMarca(marca.id);
                                }}
                                aria-label={`Eliminar avería ${marca.numero}`}
                              >
                                <IconoBasura />
                                <span className="d-none d-sm-inline">Eliminar</span>
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="d-flex align-items-center justify-content-between mb-2">
                          <span className="text-secondary mecano-mono" style={{ fontSize: '0.73rem' }}>
                            Coordenadas: X {marca.x}% | Y {marca.y}%
                          </span>
                        </div>

                        {soloLectura ? (
                          <p className="small mb-0 text-dark bg-light border rounded px-2 py-1">
                            {marca.observacion || 'Sin observaciones registradas.'}
                          </p>
                        ) : (
                          <div>
                            <label
                              htmlFor={`obs-${marca.id}`}
                              className="visually-hidden"
                            >
                              Observaciones de avería {marca.numero}
                            </label>
                            <input
                              id={`obs-${marca.id}`}
                              type="text"
                              className="form-control form-control-sm"
                              placeholder="Ubicación exacta, pieza o detalle de daño"
                              value={marca.observacion}
                              onFocus={() => setMarcaSeleccionadaId(marca.id)}
                              onChange={(e) =>
                                actualizarObservacion(marca.id, e.target.value)
                              }
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Vista previa de salida JSON */}
            <section className="mecano-surface p-3">
              <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
                <div>
                  <h2 className="h6 mb-0 fw-bold text-dark">
                    Estructura de datos (JSON)
                  </h2>
                  <span className="small text-secondary">
                    {jsonExportado !== null
                      ? 'Salida emitida por Guardar / Exportar'
                      : 'Vista previa en tiempo real'}
                  </span>
                </div>

                <div className="d-flex align-items-center gap-1">
                  <div className="btn-group btn-group-sm" role="group" aria-label="Formato de vista JSON">
                    <button
                      type="button"
                      className={`btn ${vistaJson === 'completo' ? 'btn-dark' : 'btn-outline-secondary'}`}
                      onClick={() => setVistaJson('completo')}
                    >
                      Completo
                    </button>
                    <button
                      type="button"
                      className={`btn ${vistaJson === 'marcas' ? 'btn-dark' : 'btn-outline-secondary'}`}
                      onClick={() => setVistaJson('marcas')}
                    >
                      Solo marcas
                    </button>
                  </div>

                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-1"
                    onClick={handleCopiarJson}
                  >
                    <IconoCopiar />
                    <span>{estadoCopiado ? 'Copiado' : 'Copiar'}</span>
                  </button>
                </div>
              </div>

              <pre className="mecano-json-pre mecano-mono">
                {jsonPreviewTexto}
              </pre>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
