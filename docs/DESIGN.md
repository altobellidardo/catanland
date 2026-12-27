# Game Design Document (GDD) — Catan 3D Diorama

> Documento vivo de diseño y arquitectura. Se actualiza a medida que cerramos decisiones.

## 1. Visión del proyecto

Versión web en 3D de **Catan** concebida como un **diorama vivo**: una isla _low-poly_ cálida y táctil donde el tablero respira y reacciona a cada jugada (barcos llegando a los puertos, ovejas comiendo, vegetación viva, humo en forjas/cabañas y comercio visible entre jugadores).

### Pilares de diseño

1. **Diorama vivo sin ruido visual:** El movimiento ambiental y reactivo refuerza la fantasía de la isla sin entorpecer la lectura del tablero ni de las reglas.
2. **Comercio activo y social:** Negociación rápida y en tiempo real entre jugadores (ofertas, contraofertas y representación visual en el tablero).
3. **Cero fricción para jugar:** Acceso directo por navegador con un enlace.
4. **Arquitectura desacoplada:** Lógica de reglas pura y determinista separada del motor 3D y de la capa de red.

---

## 2. Decisiones confirmadas

| Área                        | Decisión                                                             | Notas                                                                                                                                                                                                                |
| :-------------------------- | :------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Lenguaje y gestor**       | TypeScript + monorepo con Bun                                        | Bun 1.5.0; tipos y reglas compartibles entre cliente y servidor.                                                                                                                                                     |
| **Plataforma**              | Navegador (Web)                                                      | Posibilidad futura de empaquetar con Tauri si se desea app de escritorio.                                                                                                                                            |
| **Estilo visual**           | 3D _low-poly_ cálido y estilizado                                    | Referencia de tono: dioramas tipo _Dorfromantik_ / _Islanders_.                                                                                                                                                      |
| **Control de versiones**    | Git, commits convencionales                                          | Sin trailers de co-autoría de IA.                                                                                                                                                                                    |
| **Modo MVP**                | Local / hot-seat (misma PC)                                          | Online (salas/WebSockets) queda planificado para fase 2; `game-core` se diseña desacoplado y serializable para facilitar la transición.                                                                              |
| **Cliente 3D y UI**         | React Three Fiber (Three.js + React) + Tailwind                      | Escena 3D declarativa en R3F y HUD/comercio en React + Tailwind.                                                                                                                                                     |
| **Alcance de reglas**       | Catan base completo (3–4 jugadores)                                  | Incluye cartas de desarrollo, ladrón, puertos 3:1 y 2:1, mayor ruta, mayor ejército y tablero clásico o aleatorio balanceado.                                                                                        |
| **Pipeline de assets 3D**   | Híbrido (procedural + GLTF)                                          | Terreno hexagonal, agua y efectos procedurales en Three.js; ovejas, barcos y edificios arrancan como placeholders procedurales y luego se reemplazan por `.glb` low-poly propios o licenciados.                      |
| **Comercio activo**         | Panel compacto + contraofertas + caravana/barco 3D                   | Ofertas y contraofertas claras en HUD; al concretarse el intercambio, una caravana o barco mercante cruza visualmente entre los jugadores. En hot-seat se muestra con privacidad opcional de cartas ("pasar turno"). |
| **Iluminación y cámara**    | Luz dorada fija + cámara orbital suave                               | Golden hour cálida para máxima legibilidad; órbita con zoom/inclinación limitados y atajo a vista cenital para evaluar rutas y vértices.                                                                             |
| **Estructura del monorepo** | Bun workspaces (`apps/web`, `packages/game-core`, `packages/shared`) | `game-core` contiene la máquina de estados y reglas puras; `shared` guarda tipos, constantes y protocolos; listo para sumar `apps/server` en fase 2.                                                                 |
| **Dados, audio y vida**     | Dados 3D animados (RNG determinístico) + SFX sutiles                 | Sin motor de física pesado en MVP; el resultado viene del core y los dados animan el aterrizaje. SFX sutiles de madera, mar y ovejas.                                                                                |

---

## 3. Arquitectura del monorepo

```text
catan/
├── apps/
│   └── web/                 # Cliente React + React Three Fiber + Tailwind (Vite)
├── packages/
│   ├── game-core/           # Reglas puras de Catan, tablero axial, máquina de estados y RNG con semilla
│   └── shared/              # Tipos, contratos de comandos/eventos, constantes y utilidades
├── docs/
│   └── DESIGN.md            # Este documento
└── package.json             # Bun workspaces
```

### Principios clave

- **`game-core` sin dependencias de UI ni 3D:** todo cambio de estado ocurre mediante `dispatch(state, command)` devolviendo el nuevo estado y una lista de eventos de dominio (ej. `DICE_ROLLED`, `RESOURCE_PRODUCED`, `TRADE_EXECUTED`, `SHIP_ARRIVED`, `ROBBER_MOVED`).
- **Listo para multijugador (Fase 2):** cuando se agregue `apps/server`, el servidor ejecutará exactamente el mismo `game-core` como fuente de verdad autoritativa.
- **Animaciones dirigidas por eventos:** `apps/web` traduce los eventos del core en efectos visuales (salto de hexágonos, vuelo de recursos, caravana comercial, dados 3D).

---

## 4. Catálogo de vida ambiental y reactiva

### Ambiental (siempre activa)

- **Pastos:** ovejas caminando suavemente, bajando la cabeza para pastar y descansando en grupo.
- **Bosques y trigo:** árboles y espigas meciéndose suavemente con el viento.
- **Montañas y arcilla:** columnas finas de humo cálido saliendo de forjas/cabañas.
- **Costa y mar:** olas estilizadas con espuma blanca en el borde de la isla.
- **Puertos:** barcos mercantes con velas de color navegando, atracando en el muelle y descargando cajas del recurso del puerto.

### Reactiva (disparada por eventos del juego)

- **Tirada de dados:** dados 3D animados que aterrizan con el resultado determinístico del `game-core`.
- **Producción:** pulso sutil en los hexágonos activados (salto de ovejas, brillo en trigo, chispas en mina) y recursos viajando hacia poblados/ciudades.
- **Construcción:** aparición de caminos, poblados y ciudades con pequeño rebote, polvo y sonido de madera/piedra.
- **Comercio activo:** envío visual de caravana o barco mercante entre los jugadores al aceptar un intercambio.
- **Ladrón:** desplazamiento dramático hacia el hexágono elegido con sombreado sutil de la casilla bloqueada.

---

## 5. Hoja de ruta (Milestones)

1. **M1 — Fundación del monorepo + Isla viva (visual):** inicializar Bun workspaces (`apps/web`, `packages/game-core`, `packages/shared`), renderizar la isla hexagonal 3D _low-poly_ con agua, luz dorada, cámara orbital suave, barcos llegando a puertos y ovejas pastando.
2. **M2 — Núcleo de reglas (`game-core`) + tests:** generación de tablero clásico/aleatorio balanceado, grafos de vértices/aristas, colocación inicial, tirada de dados, producción, construcción, puertos, ladrón, cartas de desarrollo, mayor ruta y mayor ejército.
3. **M3 — Integración jugable local (hot-seat):** conectar `apps/web` al `game-core`, HUD limpio con Tailwind, privacidad opcional al pasar turno, dados 3D y feedback reactivo.
4. **M4 — Comercio activo y pulido sensorial:** flujo completo de ofertas/contraofertas entre jugadores, caravana/barco comercial 3D, SFX sutiles y reemplazo progresivo de placeholders por modelos `.glb`.
5. **M5 — Fase 2 (Online):** agregar `apps/server` (Bun + WebSockets), salas por link/código, reconexión y bots opcionales.

---

## 6. Pendientes menores / futuros

- [ ] Definir nombre propio / identidad de marca (si se decide publicar abiertamente, evitar la marca registrada _Catan_ o variantes confundibles).
- [ ] Paleta exacta de colores por jugador y por bioma.
- [ ] Diseño de pantalla de privacidad ("Pasar dispositivo al Jugador X") para hot-seat.
- [ ] Persistencia local (`localStorage`) para reanudar partidas hot-seat interrumpidas.

### Referencias técnicas para `game-core`

- **Red Blob Games — Hexagonal Grids:** https://www.redblobgames.com/grids/hexagons/
  - Referencia principal para coordenadas axiales/cúbicas `(q, r, s)` con `q + r + s = 0`, conversión hex ↔ mundo (_pointy-top_), vecinos, distancias, redondeo fraccional (_cube rounding_), y topología de vértices y aristas compartidas para el grafo de **M2** (`19` hexágonos, `54` vértices, `72` aristas).
- **Manual oficial de reglas (Español):** https://www.baobablibros.es/archivos/8436017220100-catan-el-juego-reglas-del-juego.pdf
- **Manual oficial base 2020 (Inglés):** https://www.catan.com/sites/default/files/2021-06/catan_base_rules_2020_200707.pdf

---

## 7. Prompt de referencia visual (IA de imágenes)

> Isometric 3D game screenshot of a cozy living low-poly Catan-inspired board game island floating in a vibrant turquoise stylized ocean. Hexagonal terrain tiles seamlessly nestled together: lush pine forests, golden wheat fields swaying in the wind, sunlit green pastures with tiny cute white sheep grazing, terracotta clay hills, rugged gray mountains with warm smoke wisps from small stone forges, and a sandy desert hex with a tiny hooded robber figure. Colorful painted wooden settlements, tiny stone cities with warm glowing windows, and winding miniature roads along tile edges. Wooden merchant sailboats with colored sails gently arriving at small wooden harbor docks around the island coast, leaving subtle white water wakes. Soft white sea foam lapping the shore, crisp stylized directional golden-hour sunlight, soft long shadows, warm pastel-vibrant color palette inspired by Dorfromantik and Islanders, subtle tilt-shift miniature diorama depth of field, clean flat-shaded low-poly facets, high readability, no text, no UI, no logos, 16:9

---

## 8. Sistema visual de HUD y tokens

- **Modo de color:** **Dark mode only** (`color-scheme: dark`) — paneles en nogal oscuro translúcido (`#231912` / `#1A120D`) que contrastan limpio sobre el mar y el tablero brillante.
- **Marcos y bordes:** roble oscuro (`#5C402B`) con línea interior dorada/latón (`#C59B47`) para paneles activos.
- **Tinta / texto:** marfil (`#FAF6EE`) principal, arena suave (`#CBB89D`) secundario y dorado (`#E8C675`) para títulos/FPS.
- **Codificación de recursos (sincronizada con el terreno 3D):**
  - Madera: `#2E5A36` · Arcilla: `#B84A32` · Oveja: `#7FA653` · Trigo: `#D99B26` · Mineral: `#5A6675`.
- **Tipografía:** _serif_ robusta (`Cinzel` / `Georgia`) para encabezados y banners de turno; _sans_ limpia con `font-variant-numeric: tabular-nums` para contadores, dados y PV.
- **Layout de partida (M3):** barra superior compacta (turno/fase/dados/costos), columna lateral de jugadores (PV, cartas, mayor ruta, mayor ejército) y dock inferior (mano de recursos + acciones).
- **Motion:** transiciones ágiles `150–250ms ease-out`, botones táctiles con rebote `2–3px` y vuelo de iconos de recurso desde el hexágono al dock.

---

## 9. Arquitectura de despliegue (confirmada)

| Pieza | Servicio | Detalle |
| :--- | :--- | :--- |
| **Frontend (`apps/web`)** | **Cloudflare Pages** | Build `bun run build`, output `apps/web/dist`, servido en raíz `/`. |
| **Backend (`apps/server`)** | **Azure Container Apps** (*Consumption*) | Docker (`oven/bun`), WebSockets (`wss://`), `minReplicas: 0`, `maxReplicas: 1` mientras las salas vivan en memoria (`Map`), health check `/health`. |
| **Registro Docker** | **GitHub Container Registry (`ghcr.io`)** | Imagen pública para evitar costo fijo de ACR. |
| **Dominio** | **`catan.altobelli.qzz.io`** | Subdominio bajo `altobelli.qzz.io` apuntando al frontend en Cloudflare Pages (el backend tendrá su propio subdominio `wss://` cuando se conecte M5). |
| **Repositorio** | **`https://github.com/altobellidardo/catanland`** | Público, rama principal `main`. |
