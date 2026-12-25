# Catan 3D Diorama

Prototipo web en 3D inspirado en juegos de mesa de estrategia hexagonal, concebido como un **diorama _low-poly_ vivo** (barcos navegando, ovejas pastando, molinos girando, forjas humeantes y comercio visual entre jugadores).

> **Aviso legal / Proyecto no comercial:** Este repositorio es un proyecto **personal, experimental y sin fines de lucro**. No busca generar ingresos, no acepta pagos ni está afiliado, patrocinado ni respaldado por _Catan GmbH_, _Kosmos_ ni los titulares de la marca _Catan_. La referencia se usa únicamente de forma descriptiva para estudio técnico y práctica de desarrollo web 3D; si en el futuro se decidiera publicar abiertamente, se utilizará un nombre e identidad propios.

---

## Stack tecnológico

- **Monorepo:** TypeScript + **Bun** (`1.5.0`) workspaces
- **Cliente 3D (`apps/web`):** React `19`, **React Three Fiber `9`**, `@react-three/drei`, **Three.js `0.188.0`**, Tailwind CSS `4`, Vite `6`
- **Lógica de reglas (`packages/game-core`):** TypeScript puro, determinístico (PRNG con semilla) y serializable, sin dependencias de UI ni 3D
- **Contratos compartidos (`packages/shared`):** tipos, constantes geométricas axiales, colores y rutas de assets
- **Pipeline 3D:** **Blender 5.3** (vía Blender Lab MCP), _flat shading_, pivotes en `Z = 0` → `Y = 0` glTF, exportación `.glb`

---

## Estructura del repositorio

```text
catan/
├── apps/
│   └── web/               # Cliente web (Isla 3D Viva)
├── packages/
│   ├── game-core/         # Topología hexagonal (19/54/72), RNG y máquina de estados
│   └── shared/            # Tipos, biomas, helpers axiales y rutas de modelos
├── assets/
│   └── models/            # Fuente única de verdad de los archivos .glb
├── tools/
│   ├── dev-studio/        # Dev Studio: modelos, referencias + upload, animaciones y FPS
│   └── sync-models.ts     # Sincroniza assets/models/ -> apps/web/public/models/
└── docs/
    ├── DESIGN.md          # Game Design Document (GDD) y referencias técnicas
    ├── ROADMAP.md         # Hoja de ruta (M0 – M5)
    ├── M1_PLAN.md         # Plan de ejecución de M1
    ├── ASSETS.md          # Inventario de modelos .glb y presupuesto de triángulos
    └── references/        # Imágenes de referencia por categoría
```

---

## Comandos principales

```bash
# Instalar dependencias del monorepo
bun install

# Levantar la Isla 3D Viva (http://localhost:5173)
bun run dev

# Levantar el Dev Studio (http://localhost:4173)
bun run dev:studio

# Sincronizar modelos .glb desde assets/models/ hacia apps/web/public/models/
bun run sync:models

# Verificar tipos en todos los paquetes
bun run typecheck

# Ejecutar tests del núcleo de reglas
bun test packages/game-core
```

---

## Estado actual

- **M0 (Completado):** Pipeline Blender MCP optimizado, 17 modelos `.glb` _low-poly_ exportados y organizados con referencias.
- **M1 (Completado):** Monorepo Bun, Isla 3D Viva con los modelos integrados, barra de carga y **Dev Studio** (modelos, referencias + upload, visor de animaciones y métricas de rendimiento).
- **M2 (En progreso):** `packages/game-core` con topología exacta (`19` hexágonos, `54` vértices, `72` aristas), PRNG determinístico, colocación inicial en serpiente, dados, producción, ladrón, construcción y comercio con banco/puertos (faltan cartas de desarrollo, ruta más larga, mayor ejército, descarte con 7 y mapa aleatorio balanceado).

Ver el detalle completo en [docs/ROADMAP.md](docs/ROADMAP.md).
