# Inspector Vehicular

**Documentación técnica y bitácora del proyecto**

> Hoja de inspección visual de averías vehiculares. Permite marcar daños sobre un plano técnico del vehículo, clasificarlos, estimar su extensión, registrar datos de recepción y exportar la inspección como JSON.

- **Versión:** `0.0.0` (prototipo funcional)
- **Rama principal:** `master`
- **Estado:** interfaz completa; persistencia y backend pendientes
- **Última actualización de este documento:** 2026-11-29

---

## Índice

1. [Descripción general](#1-descripción-general)
2. [Stack tecnológico](#2-stack-tecnológico)
3. [Puesta en marcha](#3-puesta-en-marcha)
4. [Estructura del proyecto](#4-estructura-del-proyecto)
5. [Arquitectura y flujo de datos](#5-arquitectura-y-flujo-de-datos)
6. [Modelo de datos](#6-modelo-de-datos)
7. [Reglas de negocio e interacción](#7-reglas-de-negocio-e-interacción)
8. [Integraciones y límites actuales](#8-integraciones-y-límites-actuales)
9. [Decisiones técnicas](#9-decisiones-técnicas)
10. [Deuda técnica y trabajo pendiente](#10-deuda-técnica-y-trabajo-pendiente)
11. [Bitácora](#11-bitácora)

---

## 1. Descripción general

La aplicación es una SPA de una sola pantalla orientada al registro de averías en el momento de la recepción de un vehículo. El inspector selecciona una carrocería, marca los daños directamente sobre un diagrama vectorial con 5 vistas, asigna una categoría, ajusta el tamaño de la marca, agrega observaciones y genera un JSON con el resumen de la inspección.

### Funcionalidades implementadas

- **Plano vectorial de 5 vistas:** frontal, trasera, superior, lateral izquierda (piloto) y lateral derecha (copiloto).
- **9 carrocerías paramétricas:** sedán, hatchback, cupé, descapotable, crossover, SUV, pick-up, minivan y furgoneta.
- **5 categorías de avería** con color, código y descripción propios.
- **Marcado por pulsación sostenida:** el diámetro de la marca crece mientras el usuario mantiene presionado el plano.
- **Extensión proporcional** expresada como porcentaje del ancho del diagrama.
- **Detección automática de la vista** a partir de las coordenadas de la marca.
- **Numeración automática** y marcadores circulares con el número y los colores de la categoría.
- **Gestión de marcas:** selección, eliminación individual, eliminación por teclado y limpieza total con confirmación.
- **Lista sincronizada** de averías con desplazamiento automático hacia la marca seleccionada.
- **Observaciones libres** por avería.
- **Datos de recepción:** orden de servicio, placas/VIN, marca/modelo/año, kilometraje e inspector/asesor.
- **Medidor de gasolina** con presets rápidos (E, 1/4, 1/2, 3/4, F), slider fino y zona de reserva.
- **Modo solo lectura** para consultar una inspección sin editarla.
- **Exportación JSON** con vista "Completo" / "Solo marcas", copia al portapapeles y avisos temporales.
- **Interfaz responsiva** basada en Bootstrap 5 y controles táctiles propios.

---

## 2. Stack tecnológico

### Producción

| Tecnología | Versión declarada | Versión resuelta | Uso |
|---|---:|---:|---|
| React | `^19.3.1` | 19.3.1 | Interfaz y estado |
| React DOM | `^19.3.1` | 19.3.1 | Renderizado |
| Bootstrap | `^5.3.9` | 5.3.9 | Layout responsive y componentes base |

### Herramientas y desarrollo

| Tecnología | Versión declarada | Uso |
|---|---:|---|
| Vite | `^8.4.0` | Servidor de desarrollo y bundling (Rolldown) |
| TypeScript | `~6.0.3` | Chequeo de tipos de archivos `.ts`/`.tsx` |
| ESLint | `^10.15.0` | Linter con configuración plana |
| `@vitejs/plugin-react` | `^6.3.0` | Integración de React con Vite |
| React Compiler | `^1.0.0` | Optimización automática vía Babel/Rolldown |
| `@rolldown/plugin-babel` | `^0.3.1` | Ejecución del preset del compilador de React |
| `@vitejs/devtools*` | `^0.8.3` | Devtools de Vite, activas solo en `serve` |
| `typescript-eslint` | `^8.73.0` | Reglas de ESLint para TypeScript |

No se usan librerías de estado global, router, formularios, gráficos, fechas ni cliente HTTP.

---

## 3. Puesta en marcha

Requisitos: Node.js y npm compatibles con Vite 8. La versión de Node no está fijada en `package.json` ni en un archivo `.nvmrc`.

```bash
# Desde la raíz del repositorio
npm ci            # o npm install

npm run dev       # Servidor de desarrollo (http://localhost:5173)
npm run lint      # ESLint
npm run build     # tsc -b && vite build → dist/
npm run preview   # Sirve el build local (http://localhost:4173)
```

| Script | Comando | Descripción |
|---|---|---|
| `dev` | `vite` | Desarrollo con HMR y devtools de Vite |
| `build` | `tsc -b && vite build` | Verificación TypeScript + bundle de producción |
| `lint` | `eslint .` | Lint sobre archivos `.ts`/`.tsx` |
| `preview` | `vite preview` | Previsualización del bundle generado |

No existen scripts de tests ni de formateo automático.

---

## 4. Estructura del proyecto

```text
.
├── index.html               # HTML base, lang="es" y título "Novus Fortis - Hoja de Inspección Vehicular"
├── vite.config.ts           # Plugin React, React Compiler y devtools solo en desarrollo
├── eslint.config.js         # Configuración plana de ESLint
├── tsconfig.json            # Referencias a tsconfig.app.json y tsconfig.node.json
├── tsconfig.app.json        # Configuración estricta para la app (allowJs: true)
├── tsconfig.node.json       # Configuración para vite.config.ts
├── package.json             # Scripts y dependencias
├── package-lock.json        # Lockfile v3
├── public/
│   ├── favicon.svg          # Único asset público referenciado
│   └── icons.svg            # Sin referencias en el código actual
└── src/
    ├── main.tsx             # Entry point: createRoot + StrictMode
    ├── App.tsx              # Adaptador delgado: pasa onGuardar a HojaInspeccion
    ├── HojaInspeccion.jsx   # Núcleo funcional (constantes, SVG, estilos e interacción)
    ├── index.css            # Reset mínimo y fondo #f4f6f8
    ├── App.css              # Herencia de la plantilla Vite; no importada
    └── assets/              # hero.png, react.svg y vite.svg; sin referencias
```

---

## 5. Arquitectura y flujo de datos

### Cadena de arranque

```text
index.html → src/main.tsx → src/App.tsx → src/HojaInspeccion.jsx
```

`App` no contiene lógica de negocio: solo define el callback `onGuardar`, que actualmente registra información en consola cuando `import.meta.env.DEV` es `true`.

### Componentes dentro de `HojaInspeccion.jsx`

| Componente | Responsabilidad |
|---|---|
| `IconoBasura`, `IconoCandado`, `IconoGuardar`, `IconoCopiar` | Iconos SVG inline con `aria-hidden` |
| `MedidorGasolinaSVG` | Arco, marca de reserva, cuartos y aguja trigonométrica |
| `PerfilLateral` | Perfil SVG reutilizable para ambas vistas laterales |
| `PlanoVehiculoSVG` | Diagrama de 5 vistas parametrizado por `modeloId` |
| `HojaInspeccion` | Orquestación de estado, interacción, exportación y UI |

### Estado y referencias

El estado es **local al componente** (`useState`); no hay Context, Redux ni persistencia. Las derivaciones se calculan con `useMemo`:

- `marcasEstructuradas`: agrega `numero`, `categoriaEtiqueta` y resuelve la vista.
- `resumenActual`: sistema, carrocería, kilometraje, combustible, datos del vehículo, total y marcas.
- `jsonPreviewTexto`: serialización en vivo o de la última exportación congelada.

Las interacciones temporales usan `useRef` y `requestAnimationFrame`: coordenadas del puntero, animación de crecimiento, temporizador de pulsación larga, avisos y referencias DOM de la lista. Un `useEffect` de limpieza cancela animaciones y temporizadores al desmontar.

### Flujo simplificado

```text
Pulsación en el plano
  → coordenadas a porcentaje (0-100)
  → borrador con categoría activa y tamaño inicial 2,6 %
  → crecimiento hasta 18 % mientras se mantiene presionado
  → al soltar: marca persistida con id, vista, x, y, tamaño y fecha
  → marcasEstructuradas → resumenActual → vista previa JSON
  → "Guardar" congela el payload y llama onGuardar(marcas, payload)
```

---

## 6. Modelo de datos

### Contratos principales

| Objeto | Campos |
|---|---|
| `CATEGORIAS_AVERIA` | `id`, `etiqueta`, `codigo`, `color`, `fondo`, `borde`, `descripcion` |
| `MODELOS_VEHICULO` | `id`, `etiqueta` |
| `NIVELES_COMBUSTIBLE_RAPIDOS` | `porcentaje`, `etiqueta` |
| `GEOMETRIA_MODELOS` | Parámetros SVG por carrocería: techo, parabrisas, ejes, ruedas, ventanas, puertas, manijas, espejo, faro, rieles, entre otros |
| `VEHICULO_POR_DEFECTO` | `ordenServicio`, `placas`, `vehiculo`, `asesor` |
| Marca persistida | `id`, `categoria`, `vista`, `x`, `y`, `tamano`, `observacion`, `creadoEn` |
| Marca estructurada | `id`, `numero`, `categoria`, `categoriaEtiqueta`, `vista`, `x`, `y`, `tamano`, `observacion`, `creadoEn` |

### Categorías de avería

| ID | Código | Etiqueta | Descripción |
|---|---|---|---|
| `golpe` | G | Golpe | Abolladura o hundimiento en lámina o defensa |
| `rayon` | R | Rayón | Desgaste superficial, tallón o corte en pintura |
| `faltante` | FA | Faltante | Pieza ausente, moldura, tapón o accesorio |
| `fuga` | FU | Fuga | Escurrimiento de aceite, refrigerante o fluido |
| `fractura` | FR | Fractura | Grieta o rotura en cristal, mica o plástico |

### Payload exportado

```json
{
  "sistema": "Novus Fortis",
  "tipoVehiculo": "sedan",
  "tipoVehiculoEtiqueta": "Sedán",
  "kilometraje": 45200,
  "nivelCombustible": {
    "porcentaje": 50,
    "etiqueta": "1/2"
  },
  "vehiculo": {
    "ordenServicio": "OS-001",
    "placas": "ABC-123",
    "vehiculo": "Toyota Corolla 2022",
    "asesor": "Nombre del inspector"
  },
  "totalAverias": 1,
  "marcas": [
    {
      "id": "avg-a1b2c3d4",
      "numero": 1,
      "categoria": "golpe",
      "categoriaEtiqueta": "Golpe",
      "vista": "Frontal",
      "x": 24.31,
      "y": 12.05,
      "tamano": 6.5,
      "observacion": "Abolladura en defensa delantera",
      "creadoEn": "2026-11-29T20:00:00.000Z"
    }
  ],
  "generadoEn": "2026-11-29T20:05:00.000Z"
}
```

Notas:

- `x`, `y` y `tamano` son porcentajes del diagrama, no píxeles.
- `numero` se deriva del orden en el array (`índice + 1`).
- `vista` se resuelve desde la coordenada cuando la marca no trae una vista explícita.
- La vista "Solo marcas" serializa únicamente el array `marcas`.

### Props de `HojaInspeccion`

| Prop | Valor por defecto | Descripción |
|---|---|---|
| `initialMarcas` | `[]` | Marcas precargadas para edición o consulta |
| `tipoVehiculoInicial` | `'sedan'` | Carrocería inicial |
| `kilometrajeInicial` | `''` | Kilometraje inicial |
| `combustibleInicial` | `50` | Nivel de gasolina (0-100) |
| `soloLecturaInicial` | `false` | Inicia en modo consulta |
| `vehiculoInicial` | `VEHICULO_POR_DEFECTO` | Datos de orden y vehículo |
| `onGuardar` | — | Callback `(marcasEstructuradas, payloadCompleto)` |

> Estas props se leen solo al inicializar el estado; no se sincronizan ante cambios posteriores.

---

## 7. Reglas de negocio e interacción

### Creación de marcas

| Regla | Valor / comportamiento |
|---|---|
| Coordenadas | Convertidas a porcentaje del `bounding rect` y limitadas a `0-100` |
| Tamaño inicial | `2,6 %` del ancho del diagrama |
| Velocidad de crecimiento | `6,5` puntos porcentuales por segundo (`requestAnimationFrame`) |
| Tamaño máximo | `18 %` |
| Precisión guardada | `x`, `y` y `tamano` redondeados a 2 decimales |
| Identificador | `avg-` + 8 caracteres de `crypto.randomUUID()`; si no está disponible, fallback con fecha y aleatorio |
| Fecha | ISO 8601 mediante `new Date().toISOString()` |
| Estado resultante | La marca nueva queda seleccionada y se invalida la exportación previa |

### Clasificación automática de vista

Según coordenadas porcentuales:

| Condición | Vista |
|---|---|
| `y < 26` y `x < 50` | Frontal |
| `y < 26` y `x >= 50` | Trasera |
| `26 <= y < 53` | Superior |
| `53 <= y < 76.5` | Lateral Izquierda |
| `y >= 76.5` | Lateral Derecha |

### Eliminación

- Pulsación larga de **500 ms** sobre un marcador abre el popover contextual; si el dispositivo lo soporta, emite vibración de **25 ms**.
- Un desplazamiento superior a **14 px** cancela la pulsación larga.
- Un toque corto desplaza la vista hacia el renglón correspondiente de la lista.
- `Delete` / `Backspace` sobre un marcador también abre el popover.
- "Limpiar todo" requiere una confirmación adicional.

### Combustible y kilometraje

- El nivel de combustible se limita al rango `0-100` y el slider avanza en pasos de `5`.
- Si el valor difiere como máximo `2` de un preset, se muestra su etiqueta (`E`, `1/4`, `1/2`, `3/4`, `F`); en caso contrario, `"N%"`.
- Con `nivel <= 15 %` la aguja pasa a rojo y aparece el indicador de reserva.
- El kilometraje acepta solo dígitos: se eliminan todos los demás caracteres con `replace(/[^0-9]/g, '')`.
- En el resumen, el kilometraje se convierte a número cuando es finito; si está vacío se reporta `null`.

### Guardado y exportación

- "Guardar" construye `{ ...resumenActual, generadoEn }`, congela esa salida, invoca `onGuardar(marcasEstructuradas, payloadCompleto)` y muestra un aviso durante **3 segundos**.
- Cualquier mutación (marca, observación, categoría, carrocería, datos de recepción, combustible o eliminación) invalida la salida congelada y restaura la vista previa en vivo.
- "Copiar JSON" usa la Clipboard API y muestra "Copiado" durante **2 segundos**; un fallo se ignora silenciosamente.
- No hay descarga de archivo ni envío a servidor.

### Modo solo lectura

Bloquea creación y borrado de marcas, cambio de categoría y carrocería, controles de combustible y edición de observaciones; los campos de recepción pasan a `readOnly`. Permite consultar marcas y copiar el JSON.

---

## 8. Integraciones y límites actuales

| Integración | Estado |
|---|---|
| Bootstrap 5.3.9 | Importado directamente en `HojaInspeccion.jsx` |
| Clipboard API | Copia del JSON; sin mensaje de error al fallar |
| Vibración | `navigator.vibrate(25)` en pulsación larga, si existe |
| Web Crypto | `crypto.randomUUID()` con fallback |
| Devtools de Vite | Habilitadas solo con `apply: 'serve'` |
| Persistencia / API | **Pendiente**. Punto de integración marcado en `src/App.tsx:5` |
| Backend, autenticación, `fetch`, `localStorage`, IndexedDB | No implementados |

No hay rutas, navegación entre pantallas ni variables de entorno.

---

## 9. Decisiones técnicas

- **Idioma:** español en interfaz, comentarios, identificadores y etiquetas; `index.html` declara `lang="es"`.
- **Nomenclatura:** constantes en `MAYUSCULAS_SNAKE_CASE`, funciones y estado en `camelCase`, componentes en español con sufijo `SVG` cuando dibujan vectormente.
- **Gráficos:** SVG generado por código, sin librería de dibujo; `viewBox` fijo de `880 x 860` y coordenadas de marcas en porcentaje para que escalen con el contenedor.
- **Estilos:** Bootstrap más un string `ESTILOS_COMPONENTE` inyectado con `<style>` desde el componente, con prefijo `nf-` para evitar colisiones; `src/index.css` aporta solo el fondo y el reset.
- **Interacción:** Pointer Events unificados para ratón y táctil, con `setPointerCapture`, `touch-action: none` y limpieza explícita de animaciones y temporizadores.
- **Accesibilidad básica:** atributos ARIA (`aria-pressed`, `aria-label`, `role="status"`, texto `visually-hidden`) y soporte de teclado para eliminar.
- **TypeScript:** configuración estricta, pero el componente principal es `.jsx` con `allowJs: true`; el tipado real se limita a `main.tsx`, `App.tsx` y `vite.config.ts`.
- **Tooling:** Vite 8 con React Compiler vía Babel/Rolldown; devtools restringidas a desarrollo para no afectar el bundle de producción.

---

## 10. Deuda técnica y trabajo pendiente

1. **Persistencia real:** "Guardar" solo genera JSON y hace `console.info` en desarrollo.
2. **Firma de callback desalineada:** `HojaInspeccion` llama a `onGuardar(marcas, payload)`, pero `App.tsx` declara un solo argumento `unknown[]` y descarta el resumen.
3. **Sin tipos compartidos:** no hay interfaces formales para marcas, resumen ni payload; los contratos viven en JSDoc.
4. **Sin validación de negocio:** no se exigen orden, placas ni inspector; no hay límite de kilometraje ni control de duplicidad.
5. **Props iniciales no reactivas:** no se sincronizan si cambian después del primer render.
6. **Cambio de carrocería:** las marcas se conservan con sus coordenadas aunque la nueva silueta SVG sea distinta.
7. **Salida JSON congelada:** alternar solo lectura o cambiar de vista puede mostrar una exportación anterior.
8. **Cobertura de lint incompleta:** `eslint.config.js` restringe `files` a `**/*.{ts,tsx}`, por lo que `HojaInspeccion.jsx` no se lintcea.
9. **Acoplamiento alto:** constantes, geometría, estilos, componentes y lógica conviven en un único archivo de ~2.325 líneas.
10. **Sin pruebas automáticas:** no hay tests unitarios ni de interacción.
11. **Archivos huérfanos:** `src/App.css`, `src/assets/*` y `public/icons.svg` no se usan.
12. **Metadatos:** `package.json` conserva el nombre truncado `"hoja-de-inspecci-n"` y la versión `0.0.0`.
13. **Errores silenciosos:** captura de puntero fallida y errores del portapapeles se ignoran sin feedback al usuario.

### Prioridad sugerida

1. Definir tipos compartidos y alinear `onGuardar`.
2. Implementar persistencia (almacenamiento local o API del taller).
3. Cubrir `HojaInspeccion.jsx` con ESLint y pruebas de las reglas críticas.
4. Extraer geometría, estilos y componentes a módulos independientes.
5. Validar campos obligatorios y coherencia de marcas al cambiar de carrocería.

---

## 11. Bitácora

Registro cronológico de hitos del repositorio y de la documentación. Las horas corresponden a la zona `-0600`.

| Fecha | Hito | Commit | Detalle |
|---|---|---|---|
| 2026-11-29 19:54 | Commit inicial | `2e5df3c` | "Commit Inicial del proyecto". Se crean 20 archivos dentro de la carpeta `hoja_de_inspección/`: proyecto Vite + React + TypeScript, dependencias, configuración, assets y `HojaInspeccion.jsx` con la hoja de inspección completa. |
| 2026-11-29 20:02 | Corrección de estructura | `5944a73` | "Segundo Commit para corrección". Se mueven los 20 archivos desde `hoja_de_inspección/` a la raíz del repositorio (renombrados R100, sin cambios de contenido). |
| 2026-11-29 | Documentación técnica y bitácora | Pendiente de commit | Se reemplaza el README genérico de la plantilla Vite por este documento: arquitectura, stack, modelo de datos, reglas de negocio, integraciones, deuda técnica y registro histórico. No se modifica código de la aplicación. |
| 2026-11-30 | Rediseño de interfaz | Pendiente de commit | Nueva capa visual: barra superior con acciones, ficha de recepción en celdas, paleta de averías con códigos y conteo, lámina técnica con cajetín, medidor de combustible con arco de nivel, lista con color por categoría, JSON plegable y aviso flotante. Fuentes Barlow y Barlow Condensed empaquetadas con `@fontsource`. Sin cambios en estado, handlers, geometría, modelo de datos, payload ni `onGuardar`. |
| 2026-11-30 | Cambio de marca | Pendiente de commit | Se reemplaza la marca anterior por Novus Fortis en la barra superior, el título de la página, el campo `sistema` del payload exportado y el prefijo de clases CSS (`nf-`). |

### Estado del árbol de trabajo al documentar

- Rama: `master`
- Commits: `2e5df3c`, `5944a73`
- Sin cambios funcionales después del segundo commit
- Working tree limpio antes de esta actualización del README
