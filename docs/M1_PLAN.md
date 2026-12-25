# Plan de ejecución — M1: Fundación + Isla viva + Dev Hub

Objetivo: tener corriendo en el navegador el **monorepo real con Bun**, la **isla 3D viva usando los 14 modelos `.glb`**, y el **Dev Studio** unificado para inspeccionar assets, gestionar referencias y medir rendimiento en la i5-1035G1.

---

## Paso 1 — Estructura del monorepo (Bun workspaces)

Crear la base limpia sin dependencias innecesarias:

```text
catan/
├── apps/
│   └── web/                  # Vite + React + React Three Fiber + Tailwind
│       └── public/models/    # Copia o symlink/script de sync desde assets/models/
├── packages/
│   ├── shared/               # Tipos, constantes de biomas, colores de jugador y rutas de assets
│   └── game-core/            # Stub limpio con tipos axiales y generador inicial de 19 hexágonos
├── tools/
│   └── dev-studio/           # Evolución de tools/viewer/: API local (modelos, referencias, upload) + UI debug
└── package.json              # workspaces: ["apps/*", "packages/*"]
```

**Scripts raíz:**

- `bun run dev` — levanta `apps/web`.
- `bun run dev:studio` — levanta el Dev Studio (modelos + referencias + upload + métricas).
- `bun run sync:models` — sincroniza `assets/models/` → `apps/web/public/models/`.
- `bun run typecheck` — verifica tipos en todos los workspaces.

---

## Paso 2 — `packages/shared` y stub de `packages/game-core`

- Definir en `shared`:
  - `Biome` (`forest`, `wheat`, `pasture`, `clay`, `mountain`, `desert`).
  - `PlayerColor` (paleta inicial de 4 jugadores: rojo, azul, naranja, blanco).
  - Coordenadas axiales `(q, r)` y constantes geométricas del hexágono (`HEX_RADIUS`, `HEX_HEIGHT`).
  - Mapa de modelos `.glb` por categoría.
- En `game-core`:
  - Generador del tablero clásico de 19 hexágonos + 9 puertos costeros en coordenadas axiales (puro y sin UI).

---

## Paso 3 — Escena 3D "Isla viva" en `apps/web`

- **Terreno:** 19 hexágonos extruidos con borde arena/tierra y _flat shading_ según bioma.
- **Mar:** plano turquesa animado (ondas suaves con shader/vértices) y espuma blanca en la costa.
- **Props reales (`.glb`):**
  - Bosques: grupos de `pine_tree.glb`.
  - Trigo: `wheat_patch.glb` + `windmill.glb` (aspas `Windmill_Blades` girando en `useFrame`).
  - Pastos: `fence.glb` + `sheep.glb` (caminando y bajando la cabeza para pastar).
  - Montañas: picos procedurales _low-poly_ + `rock.glb` + `forge.glb` con partículas simples de humo.
  - Arcilla: colinas terracota con `rock.glb`.
  - Desierto: `robber.glb` en el centro.
  - Costa: `dock.glb` en puertos + `ship.glb` navegando en órbita, balanceándose en olas y acercándose al muelle.
  - Muestra de piezas: un par de `road.glb`, `settlement.glb` y `city.glb` recoloreados con `PlayerColor` para validar escala y lectura en el tablero.
- **Iluminación y cámara:**
  - _Golden hour_ fija (sun direccional cálido + hemisférica suave, sombras optimizadas para iGPU).
  - `OrbitControls` con zoom/inclinación limitados + botón/tecla para alternar **vista cenital**.
- **HUD mínimo de M1:**
  - Barra compacta con FPS/draw calls (opcional), botón de vista cenital y acceso al modo debug/Dev Studio.

---

## Paso 4 — Dev Studio (evolución de `tools/viewer/`)

Unificar todo el flujo de desarrollo en una sola web local (`http://localhost:4173`):

### Pestaña 1: **Modelos 3D**

- Lista agrupada en carpetas desplegables (`Animales`, `Naturaleza`, `Piezas jugador`, `Estructuras`, `Unidades`) + scrollbar estilizado.
- Ver uno, ver carpeta completa o ver todos en grilla.
- **Inspector de pieza:**
  - Triángulos, vértices, draw calls, bounding box (`W × H × D`) y lista de nodos/materiales internos.
  - Toggles: `Wireframe`, `Bounding Box`, `Ejes/Pivote`, `Animar` (rotar aspas del molino, balancear barco).
  - **Selector de color `PlayerColor` en vivo** para probar los 4 colores de jugador en `road`, `settlement`, `city` y `ship`.

### Pestaña 2: **Referencias**

- Galería agrupada por carpeta (`docs/references/<categoria>/`, incluyendo `island_overview.jpg`).
- **Comparación lado a lado:** imagen de referencia a la izquierda + su `.glb` interactivo a la derecha.
- **Subida directa (Upload):** drag & drop o selector de archivo que elige categoría (`animals`, `nature`, `pieces`, `structures`, `units`, `overview`) y guarda la imagen directo en `docs/references/<categoria>/` vía endpoint `POST /api/references/upload` (con validación de extensión y nombre seguro).

### Pestaña 3: **Rendimiento & Debug**

- Panel en tiempo real basado en `renderer.info` + `performance.now()`:
  - **FPS** actual / promedio / mínimo + gráfico simple (sparkline).
  - **Frame time (`ms`)**, **Draw calls**, **Triángulos**, **Geometrías**, **Texturas**.
  - Toggles de estrés/optimización (sombras ON/OFF, antialias/pixel ratio, cantidad de instancias simuladas) para validar fluidez en la Intel i5-1035G1.
- Lista de estado sincronizada con `assets/models/` y verificación rápida de convenciones (peso en KB, triángulos dentro de presupuesto).

---

## Criterios de aceptación de M1

1. `bun run dev` abre la isla 3D viva en el navegador sin errores de consola y usando los 14 `.glb`.
2. `bun run dev:studio` abre el Dev Studio con las 3 pestañas funcionando, incluyendo subida real de una imagen de prueba a `docs/references/`.
3. El rendimiento se mantiene fluido en la Intel i5-1035G1 (objetivo: `>= 30 FPS` en escena de isla con sombras ligeras).
4. `bun run typecheck` pasa en limpio en todo el monorepo.
5. Commits atómicos y convencionales (sin co-autoría de IA).

---

## Riesgos y mitigaciones

- **Draw calls altos en iGPU:** si los pinos o trigos bajan FPS, agruparlos con `InstancedMesh` o reducir sombras por malla.
- **Rutas de subida en Dev Studio:** sanitizar siempre nombre de archivo y carpeta en el servidor local para evitar path traversal.
- **Sincronización de `.glb`:** mantener `assets/models/` como fuente única de verdad y copiar a `apps/web/public/models/` con `bun run sync:models`.
