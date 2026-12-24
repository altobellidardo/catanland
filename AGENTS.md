# AGENTS.md — Guía del proyecto Catan 3D Diorama

Este archivo define convenciones técnicas, uso de MCPs y flujo de trabajo para agentes que trabajen en este repositorio.

## Convenciones de Git
- Usar **Conventional Commits** (`docs:`, `feat:`, `fix:`, `chore:`, `assets:`).
- **Nunca** agregar trailers de co-autoría de IA (ni Antigravity ni Gemini).
- Mantener los commits pequeños, atómicos y enfocados en un cambio.

## Uso de MCPs (Blender vs Tripo 3D)

| MCP | Cuándo usarlo | Ventajas / Reglas |
| :--- | :--- | :--- |
| **`blender_blender` (Blender Lab MCP)** | **Opción por defecto** para todos los modelos *low-poly* modulares y geométricos: terreno hexagonal, pinos, trigo, molinos, cercos, cabañas (poblados), castillos (ciudades), muelles, rocas, ovejas, barcos simples, forjas y ensamblaje/exportación final a `.glb`. | Gratis, local, control exacto de triángulos, *flat shading*, pivotes y escala. **Nunca** llamar `read_factory_settings()` (descarga el add-on). Verificar visualmente con render antes de exportar. |
| **`tripo-3d` (Tripo 3D)** | Solo cuando se necesite generar una pieza **orgánica o compleja desde texto o imagen de referencia** (ej. un ladrón encapuchado muy detallado, un barco ornamentado o figuras especiales) que luego se optimize/retopologice en Blender. | **Consume créditos.** Pedir siempre confirmación explícita de costo antes de ejecutar tareas de generación. No usarlo para piezas geométricas simples. |

### Flujo de assets 3D (híbrido)
1. Generar el modelo en **Blender** (o en **Tripo 3D** con confirmación previa → importar a Blender para limpieza).
2. Aplicar convenciones de exportación:
   - Estilo *low-poly*, **flat shading** (`use_smooth = False`).
   - Materiales `Principled BSDF` con colores sólidos (sin texturas pesadas salvo necesidad puntual).
   - Pivote en la base del objeto (`Z = 0` apoyado en el suelo en Blender, que exporta a `Y = 0` en glTF/Three.js).
   - Escala `1.0`, transformaciones aplicadas (`loc/rot/scale`).
   - Presupuesto objetivo: **< 500–800 triángulos** por pieza ambiental, **< 1.500 triángulos** por edificio/barco héroe.
3. Verificar visualmente con render (`960×540` en `BLENDER_EEVEE` para hardware integrado Intel i5-1035G1).
4. Exportar `.glb` a `assets/models/<categoria>/<nombre>.glb` (o `apps/web/public/models/` cuando se integre al cliente).
5. Registrar el asset en `docs/ASSETS.md` (estado, fuente, triángulos, ruta).

## Hardware y configuración de Blender
- Equipo local: Windows 11, Intel Core i5-1035G1 (8 hilos), **sin GPU dedicada**.
- Motor configurado y guardado: **`BLENDER_EEVEE`**, `16` samples render / `8` viewport, sombras ligeras (`shadow_ray_count = 1`, `shadow_step_count = 4`), `threads_mode = AUTO`, caché `2048 MB`.
- Evitar Cycles para iteraciones rápidas.

## Arquitectura objetivo (ver `docs/DESIGN.md`)
- Monorepo TypeScript con **Bun** (`apps/web`, `packages/game-core`, `packages/shared`).
- Cliente web: **React Three Fiber** + **Tailwind CSS**.
- `game-core` puro, determinístico y serializable (sin dependencias de UI/3D).
