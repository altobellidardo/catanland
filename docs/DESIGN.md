# Game Design Document (GDD) — Catan 3D Diorama

> Documento vivo de diseño y arquitectura. Se actualiza a medida que cerramos decisiones.

## 1. Visión del proyecto

Versión web en 3D de **Catan** concebida como un **diorama vivo**: una isla *low-poly* cálida y táctil donde el tablero respira y reacciona a cada jugada (barcos llegando a los puertos, ovejas comiendo, vegetación viva, humo en forjas/cabañas y comercio visible entre jugadores).

### Pilares de diseño
1. **Diorama vivo sin ruido visual:** El movimiento ambiental y reactivo refuerza la fantasía de la isla sin entorpecer la lectura del tablero ni de las reglas.
2. **Comercio activo y social:** Negociación rápida y en tiempo real entre jugadores (ofertas, contraofertas y representación visual en el tablero).
3. **Cero fricción para jugar:** Acceso directo por navegador con un enlace.
4. **Arquitectura desacoplada:** Lógica de reglas pura y determinista separada del motor 3D y de la capa de red.

---

## 2. Decisiones confirmadas

| Área | Decisión | Notas |
| :--- | :--- | :--- |
| **Lenguaje y gestor** | TypeScript + monorepo con Bun | Bun 1.5.0; tipos y reglas compartibles entre cliente y servidor. |
| **Plataforma** | Navegador (Web) | Posibilidad futura de empaquetar con Tauri si se desea app de escritorio. |
| **Estilo visual** | 3D *low-poly* cálido y estilizado | Referencia de tono: dioramas tipo *Dorfromantik* / *Islanders*. |
| **Control de versiones** | Git, commits convencionales | Sin trailers de co-autoría de IA. |
| **Modo MVP** | Local / hot-seat (misma PC) | Online (salas/WebSockets) queda planificado para fase 2; `game-core` se diseña desacoplado y serializable para facilitar la transición. |
| **Cliente 3D y UI** | React Three Fiber (Three.js + React) + Tailwind | Escena 3D declarativa en R3F y HUD/comercio en React + Tailwind. |
| **Alcance de reglas** | Catan base completo (3–4 jugadores) | Incluye cartas de desarrollo, ladrón, puertos 3:1 y 2:1, mayor ruta, mayor ejército y tablero clásico o aleatorio balanceado. |
| **Pipeline de assets 3D** | Híbrido (procedural + GLTF) | Terreno hexagonal, agua y efectos procedurales en Three.js; ovejas, barcos y edificios arrancan como placeholders procedurales y luego se reemplazan por `.glb` low-poly propios o licenciados. |
| **Comercio activo** | Panel compacto + contraofertas + caravana/barco 3D | Ofertas y contraofertas claras en HUD; al concretarse el intercambio, una caravana o barco mercante cruza visualmente entre los jugadores. En hot-seat se muestra con privacidad opcional de cartas ("pasar turno"). |
| **Iluminación y cámara** | Luz dorada fija + cámara orbital suave | Golden hour cálida para máxima legibilidad; órbita con zoom/inclinación limitados y atajo a vista cenital para evaluar rutas y vértices. |
| **Estructura del monorepo** | Bun workspaces (`apps/web`, `packages/game-core`, `packages/shared`) | `game-core` contiene la máquina de estados y reglas puras; `shared` guarda tipos, constantes y protocolos; listo para sumar `apps/server` en fase 2. |

---

## 3. Decisiones por definir

- [x] Motor/capa 3D y UI en el cliente (React Three Fiber + Tailwind).
- [x] Estructura del monorepo (`apps/web`, `packages/game-core`, `packages/shared`).
- [x] Modos de juego del MVP (local/hot-seat primero, online después).
- [x] Alcance de reglas (Catan base completo 3–4 jugadores).
- [x] Sistema de comercio activo (panel compacto, contraofertas y caravana/barco 3D).
- [x] Pipeline de assets 3D (híbrido procedural + GLTF).
- [x] Dirección de arte detallada (luz dorada fija + cámara orbital suave con vista cenital; audio pendiente).
- [ ] Catálogo de vida ambiental y reactiva (barcos, ovejas, clima/ciclo, ladrón, dados 3D).
- [ ] Persistencia, salas y reconexión.
- [ ] Nombre provisorio / identidad de marca propia (opcional).

---

## 4. Prompt de referencia visual (IA de imágenes)

Ver prompt base en la sección de trabajo para generar vistas previas conceptuales de la isla *low-poly*.
