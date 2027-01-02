# Roadmap — Catan 3D Diorama

> Hoja de ruta viva del proyecto. Actualizada al completar los 14 modelos básicos _low-poly_ en Blender.

## Resumen de hitos

| Hito   | Nombre                                   | Objetivo principal                                                                                                                                                                                                               | Estado                            |
| :----- | :--------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------- |
| **M0** | Pipeline 3D & Assets base                | Blender MCP optimizado, 14 modelos `.glb` _low-poly_, referencias organizadas y visor local inicial.                                                                                                                             | Completado                        |
| **M1** | Fundación monorepo + Isla viva + Dev Hub | Bun workspaces, escena 3D viva con los `.glb` integrados y **Dev Studio** (modelos, referencias, upload y métricas de rendimiento).                                                                                              | Completado                        |
| **M2** | Núcleo de reglas (`game-core`)           | Máquina de estados pura y determinista: tablero clásico/aleatorio balanceado, vértices/aristas, colocación inicial, dados, producción, construcción, puertos, ladrón, cartas de desarrollo, mayor ruta y mayor ejército + tests. | Completado                        |
| **M3** | Juego local (Hot-seat)                   | Conectar `apps/web` al `game-core`, HUD con Tailwind, privacidad opcional al pasar turno, dados 3D animados y feedback reactivo por evento.                                                                                      | Completado (núcleo jugable listo) |
| **M4** | Comercio activo y pulido sensorial       | Ofertas/contraofertas en tiempo real, animación 3D de caravana/barco mercante entre jugadores, SFX sutiles y pulido visual/optimización final.                                                                                   | Completado                        |
| **M5** | Multijugador online (Fase 2)             | `apps/server` con Bun + WebSockets, salas por código/link, reconexión y bots opcionales.                                                                                                                                         | En progreso (servidor base listo) |

---

## M0 — Pipeline 3D & Assets base (Completado)

- [x] GDD inicial ([DESIGN.md](DESIGN.md)) y guía de agentes ([AGENTS.md](../AGENTS.md)).
- [x] Blender 5.3.1 + Blender Lab MCP configurado y optimizado para Intel i5-1035G1 (`BLENDER_EEVEE`, 16/8 samples, `AUTO` threads, caché `2048 MB`).
- [x] 14/14 modelos `.glb` exportados con _flat shading_, pivote en `Z = 0`, material `PlayerColor` recolorable y registrados en [ASSETS.md](ASSETS.md):
  - Animales: `sheep.glb` (`276` tris)
  - Naturaleza: `pine_tree.glb` (`132`), `wheat_patch.glb` (`612`), `rock.glb` (`200`), `fence.glb` (`84`)
  - Piezas jugador: `road.glb` (`216`), `settlement.glb` (`188`), `city.glb` (`508`)
  - Estructuras: `windmill.glb` (`272`), `forge.glb` (`400`), `dock.glb` (`400`)
  - Unidades: `ship.glb` (`224`), `cart.glb` (`664`), `robber.glb` (`992`)
- [x] Visor local inicial (`tools/viewer/server.ts`) con carpetas desplegables, grilla y scrollbar estilizado.

---

## M1 — Fundación monorepo + Isla viva + Dev Hub (Completado)

Ver desglose detallado de tareas y criterios de aceptación en [M1_PLAN.md](M1_PLAN.md).

**Entregables clave:**

1. Monorepo Bun (`apps/web`, `packages/shared`, `packages/game-core`).
2. Isla hexagonal 3D _low-poly_ viva en React Three Fiber usando los 14 `.glb` reales:
   - Mar turquesa animado con espuma en costa.
   - 19 hexágonos (bosque, trigo, pasto, arcilla, montaña y desierto).
   - Luz _golden hour_ fija y cámara orbital suave con atajo a vista cenital.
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

---

## M6 — Diferenciales de Producto (Fricción Cero, IA y Replay)

> Mejoras enfocadas en diferenciar Catan 3D Diorama frente a clones genéricos: entrada sin fricción, aprendizaje visual, IA jugable al instante y momentos compartibles.

### A. Quick Wins de UX y rejugabilidad (Cliente)

- [x] **Overlay de probabilidades en vértices (pips):** toggle en _Configuraciones_ que muestra la suma de pips (ej. `13`) en cada intersección elegible durante el setup y construcción.
- [x] **Semilla editable del mapa + link:** selector de tablero clásico vs. balanceado con semilla editable, botón "Otra" y botón **`Link`** (`?seed=123456`) en el lobby.
- [x] **Reglas de casa configurables (base):** partida rápida (`8 PV` vs `10 PV`) en el lobby antes de iniciar.
- [x] **Resumen visual de fin de partida:** gráfico SVG con evolución de PV por turno e histograma de tiradas reales vs. campana de Gauss esperada en `VictoryModal`.
- [x] **Confirmación táctil en móvil:** primer toque previsualiza la pieza fantasma 3D sobre el vértice/arista (`sfx.select()`) y un botón rápido confirma la colocación.
- [x] **Badge de mejor puerto propio:** indicador `2:1` / `3:1` sobre el botón `COMERCIO` cuando el jugador activo desbloquea un puerto.
- [ ] **Preset de partida en la URL:** además de `?seed=`, soportar `?vp=8|10`, `?mode=solo|duo|local` y `?classic=1` para compartir la misma configuración en un link.
- [ ] **Compartir resultado al terminar:** botón `Copiar resumen` en `VictoryModal` con texto corto tipo *Wordle* (ganador, PV, tiradas, semilla y link) listo para pegar en WhatsApp.
- [ ] **Velocidad de bots en Ajustes:** selector `Rápido` / `Normal` para ajustar las pausas entre turnos de la IA.

### B. Bots heurísticos para jugar solo al instante (`packages/game-core`)

- [x] **IA determinística básica pero lógica:** elige vértices por suma de pips + variedad de recursos, prioriza poblado/ciudad/camino, mueve el ladrón al líder y comercia 4:1 con el banco.
- [x] **Comercio abierto con bots:** `evaluateBotTrade` acepta ofertas favorables y rechaza injustas o sin stock.
- [x] Permite que cualquier visitante que abra el link pueda jugar una partida completa en menos de 10 segundos contra 1–3 bots (`bot.test.ts`).

### C. Multijugador sin fricción (`apps/server` + WebSockets)

- [ ] **Entrar con un link sin registro (`?room=XXXX`):** crear sala, compartir enlace directo y entrar como invitado con nombre rápido sin registro.
- [ ] **Reconexión y estado persistente:** retomar la partida tras recargar pestaña o corte de red mediante `sessionId` en `localStorage` (servidor ya acepta `token` de reconexión).
- [ ] **Comercio ágil y ritmo de turno:** botones rápidos de contraoferta, indicador de disponibilidad de recursos y temporizador opcional de turno.
- [ ] **Capa social ligera:** reacciones rápidas (emoji) y log colapsable de jugadas/chat.

### D. Pulido UI / Mobile y Arquitectura (Completado)

- [x] Lobby deslizante (izquierda en desktop, abajo en mobile) y logo hexagonal unificado (`BrandLogo`, `favicon.svg`, `IntroSplash`, `LoadingOverlay`).
- [x] Marcos **9-slice** con `border-image` + scroll interno (`.hud-scroll-body`) en todos los paneles de pergamino.
- [x] Layout compacto en mobile horizontal (`max-height: 520px`), `viewport-fit=cover`, `safe-area-inset-*`, botón de acomodar cámara y botón opcional de Pantalla completa.
- [x] Comercio multi-recurso con contadores `− / +` en **Con jugador** (`TradePopover.tsx`).
- [x] Dados 3D visibles desde el inicio con animación en la primera tirada y número de hexágono visible junto al ladrón con anillo rojo.
- [x] Arquitectura modular: `GameHud` dividido en `components/hud/*`, `InteractiveBoard` en `components/board/*` y lógica extraída a `hooks/useBotTurn.ts` y `hooks/useDebugActions.ts`.
- [x] Suite de tests en `packages/game-core` ampliada a 14 tests esenciales (`rules-coverage.test.ts`, `game-core.test.ts`, `bot.test.ts`).
