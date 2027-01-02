# AGENTS.md — Guía del proyecto Catan 3D Diorama

Este archivo define convenciones técnicas, uso de MCPs y flujo de trabajo para agentes que trabajen en este repositorio.

## Convenciones de Git

- Usar **Conventional Commits** (`docs:`, `feat:`, `fix:`, `chore:`, `assets:`).
- **Nunca** agregar trailers de co-autoría de IA (ni Antigravity ni Gemini).
- Mantener los commits pequeños, atómicos y enfocados en un cambio.
- **Ramas por cambio:** desarrollar cada cambio o tanda de cambios en una **nueva rama** (ej. `feat/...`, `fix/...`, `chore/...`) y hacer merge/PR a `main` al cerrar, para evitar disparar deploys innecesarios en cada commit.

## Uso de MCP (Blender Lab MCP)

- **`blender_blender` (Blender Lab MCP)** es la herramienta oficial para todos los modelos _low-poly_ del proyecto: terreno, naturaleza, estructuras, piezas de jugador, animales, barcos, caravana, ladrón y exportación final a `.glb`.
- Gratis, local, control exacto de triángulos, _flat shading_, pivotes y escala.
- **Nunca** llamar `read_factory_settings()` (descarga el add-on).
- Verificar visualmente con render antes de exportar.

### Flujo de assets 3D

1. Generar el modelo en **Blender** siguiendo la referencia visual correspondiente (`docs/references/<categoria>/`).
2. Aplicar convenciones de exportación:
   - Estilo _low-poly_, **flat shading** (`use_smooth = False`).
   - Materiales `Principled BSDF` con colores sólidos (sin texturas pesadas salvo necesidad puntual).
   - Pivote en la base del objeto (`Z = 0` apoyado en el suelo en Blender, que exporta a `Y = 0` en glTF/Three.js).
   - Escala `1.0`, transformaciones aplicadas (`loc/rot/scale`).
   - Presupuesto objetivo: **< 500–800 triángulos** por pieza ambiental, **< 1.500 triángulos** por edificio/barco héroe.
3. Verificar visualmente con render (`960×540` en `BLENDER_EEVEE` para hardware integrado Intel i5-1035G1).
4. Exportar `.glb` a `assets/models/<categoria>/<nombre>.glb` (o `apps/web/public/models/` cuando se integre al cliente).
5. Registrar el asset en `docs/ASSETS.md` (estado, fuente, triángulos, ruta).

## Visor local de assets

- `bun run tools/viewer/server.ts` sirve `http://localhost:4173` con Three.js y descubre automáticamente todos los `.glb` dentro de `assets/models/`.

## Hardware y configuración de Blender

- Equipo local: Windows 11, Intel Core i5-1035G1 (8 hilos), **sin GPU dedicada**.
- Motor configurado y guardado: **`BLENDER_EEVEE`**, `16` samples render / `8` viewport, sombras ligeras (`shadow_ray_count = 1`, `shadow_step_count = 4`), `threads_mode = AUTO`, caché `2048 MB`.
- Evitar Cycles para iteraciones rápidas.

## CLIs de despliegue disponibles

- **Cloudflare Pages (frontend):** `bun x wrangler pages deploy apps/web/dist --project-name=catanland` (autenticado localmente).
- **Azure CLI (backend / infraestructura):** instalado y autenticado con la suscripción `Azure for Students` (expira `2027-06-28`, no se renueva sola).
  - Si `az` no está en el `PATH` de la sesión, invocar `C:\Program Files\Microsoft SDKs\Azure\CLI2\wbin\az.cmd`.
  - No modificar ni borrar el grupo existente `md-to-web-rg` (`md-to-web-vm`, `southafricanorth`), perteneciente a otro proyecto.

## Arquitectura objetivo (ver `docs/DESIGN.md`)

- Monorepo TypeScript con **Bun** (`apps/web`, `packages/game-core`, `packages/shared`).
- Cliente web: **React Three Fiber** + **Tailwind CSS**.
- `game-core` puro, determinístico y serializable (sin dependencias de UI/3D).
