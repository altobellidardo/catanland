# Roadmap — Catan 3D Diorama

> Hoja de ruta viva del proyecto. Actualizada al completar los 14 modelos básicos *low-poly* en Blender.

## Resumen de hitos

| Hito | Nombre | Objetivo principal | Estado |
| :--- | :--- | :--- | :--- |
| **M0** | Pipeline 3D & Assets base | Blender MCP optimizado, 14 modelos `.glb` *low-poly*, referencias organizadas y visor local inicial. | Completado |
| **M1** | Fundación monorepo + Isla viva + Dev Hub | Bun workspaces, escena 3D viva con los 14 `.glb` integrados y **Dev Studio** (modelos, referencias, upload y métricas de rendimiento). | Siguiente |
| **M2** | Núcleo de reglas (`game-core`) | Máquina de estados pura y determinista: tablero clásico/aleatorio balanceado, vértices/aristas, colocación inicial, dados, producción, construcción, puertos, ladrón, cartas de desarrollo, mayor ruta y mayor ejército + tests. | Completado |
| **M3** | Juego local (Hot-seat) | Conectar `apps/web` al `game-core`, HUD con Tailwind, privacidad opcional al pasar turno, dados 3D animados y feedback reactivo por evento. | Completado (núcleo jugable listo) |
| **M4** | Comercio activo y pulido sensorial | Ofertas/contraofertas en tiempo real, animación 3D de caravana/barco mercante entre jugadores, SFX sutiles y pulido visual/optimización final. | Completado |
| **M5** | Multijugador online (Fase 2) | `apps/server` con Bun + WebSockets, salas por código/link, reconexión y bots opcionales. | En progreso (servidor base listo) |

---

## M0 — Pipeline 3D & Assets base (Completado)

- [x] GDD inicial ([DESIGN.md](DESIGN.md)) y guía de agentes ([AGENTS.md](../AGENTS.md)).
- [x] Blender 5.3.1 + Blender Lab MCP configurado y optimizado para Intel i5-1035G1 (`BLENDER_EEVEE`, 16/8 samples, `AUTO` threads, caché `2048 MB`).
- [x] 14/14 modelos `.glb` exportados con *flat shading*, pivote en `Z = 0`, material `PlayerColor` recolorable y registrados en [ASSETS.md](ASSETS.md):
  - Animales: `sheep.glb` (`276` tris)
  - Naturaleza: `pine_tree.glb` (`132`), `wheat_patch.glb` (`612`), `rock.glb` (`200`), `fence.glb` (`84`)
  - Piezas jugador: `road.glb` (`216`), `settlement.glb` (`188`), `city.glb` (`508`)
  - Estructuras: `windmill.glb` (`272`), `forge.glb` (`400`), `dock.glb` (`400`)
  - Unidades: `ship.glb` (`224`), `cart.glb` (`664`), `robber.glb` (`992`)
- [x] Visor local inicial (`tools/viewer/server.ts`) con carpetas desplegables, grilla y scrollbar estilizado.

---

## M1 — Fundación monorepo + Isla viva + Dev Hub (Siguiente)

Ver desglose detallado de tareas y criterios de aceptación en [M1_PLAN.md](M1_PLAN.md).

**Entregables clave:**
1. Monorepo Bun (`apps/web`, `packages/shared`, `packages/game-core`).
2. Isla hexagonal 3D *low-poly* viva en React Three Fiber usando los 14 `.glb` reales:
   - Mar turquesa animado con espuma en costa.
   - 19 hexágonos (bosque, trigo, pasto, arcilla, montaña y desierto).
   - Luz *golden hour* fija y cámara orbital suave con atajo a vista cenital.
   - Vida ambiental: ovejas caminando/pastando, aspas de molino girando, humo suave en forjas, barcos navegando y atracando en muelles.
3. **Dev Studio / Debug Hub** (`tools/dev-studio/` o ruta integrada de dev):
   - Explorador de `.glb` por carpetas + inspección individual (wireframe, pivote, bounding box, triángulos, selector de color `PlayerColor` en vivo).
   - **Galería de referencias** (`docs/references/`) con comparación lado a lado (`referencia ↔ modelo 3D`) y **subida directa (upload)** desde el navegador hacia `docs/references/<categoria>/`.
   - **Monitor de rendimiento en vivo:** FPS, frame time (`ms`), draw calls, triángulos en escena, geometrías, texturas y estimación de memoria WebGL (`renderer.info`).
   - Toggles rápidos de escena (animaciones, sombras, luz, vista cenital, estado de cada pieza).

---

## M2 — Núcleo de reglas (`packages/game-core`)

- Coordenadas axiales `(q, r)`, grafo de 19 hexágonos, 54 vértices y 72 aristas.
- Generación de mapa clásico y aleatorio balanceado (sin 6/8 adyacentes).
- Máquina de estados pura `dispatch(state, command) → { state, events }`.
- RNG determinístico con semilla (para dados y mazo de desarrollo).
- Reglas completas: colocación inicial (serpiente), tirada de dados, producción, robo/descarte con 7, construcción, comercio banco/puertos (4:1, 3:1, 2:1), cartas de desarrollo, ruta más larga y mayor ejército.
- Suite de tests con `bun test`.

---

## M3 — Juego local (Hot-seat)

- Integración de `apps/web` con eventos y comandos del `game-core`.
- Interacción 3D directa sobre vértices, aristas y hexágonos (hover + preview fantasma).
- HUD en Tailwind: recursos, acciones de construcción, mano de cartas, indicador de turno y pantalla opcional de privacidad al pasar el dispositivo.
- Dados 3D animados y feedback reactivo (pulso de casilla, rebote al construir, ladrón desplazándose).
- Guardado local (`localStorage`) para reanudar partidas.

---

## M4 — Comercio activo y pulido sensorial

- Panel compacto de ofertas y contraofertas entre jugadores.
- Animación 3D de caravana (`cart.glb`) o barco (`ship.glb`) cruzando entre jugadores al cerrar un intercambio.
- SFX sutiles (madera, dados, mar, ovejas, campana de comercio).
- Optimización (`InstancedMesh` para pinos/espigas/cercos, sombras ajustadas para iGPU Intel).

---

## M5 — Multijugador online (Fase 2)

- Nuevo workspace `apps/server` (Bun + WebSockets) ejecutando el mismo `game-core` de forma autoritativa.
- Salas por código/enlace, reconexión y sincronización de estado.
- Bots simples opcionales para rellenar asientos.
