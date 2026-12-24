# Catálogo de Assets 3D — Catan 3D Diorama

Registro de modelos básicos *low-poly* exportados en `.glb` (ver reglas de exportación en [AGENTS.md](../AGENTS.md)).

## Estado general

| Categoría | Asset | Fuente | Triángulos | Ruta | Estado |
| :--- | :--- | :--- | :---: | :--- | :--- |
| **Animales** | Oveja (`Sheep`) | Blender | 276 | `assets/models/animals/sheep.glb` | Exportado |
| **Naturaleza** | Pino (`PineTree`) | Blender | — | `assets/models/nature/pine_tree.glb` | Pendiente |
| **Naturaleza** | Trigo / espigas (`WheatPatch`) | Blender | — | `assets/models/nature/wheat_patch.glb` | Pendiente |
| **Naturaleza** | Roca / peñasco (`Rock`) | Blender | — | `assets/models/nature/rock.glb` | Pendiente |
| **Naturaleza** | Cerco de madera (`Fence`) | Blender | — | `assets/models/nature/fence.glb` | Pendiente |
| **Estructuras** | Molino de viento (`Windmill`) | Blender | — | `assets/models/structures/windmill.glb` | Pendiente |
| **Estructuras** | Forja de montaña (`Forge`) | Blender | — | `assets/models/structures/forge.glb` | Pendiente |
| **Estructuras** | Muelle / puerto (`Dock`) | Blender | — | `assets/models/structures/dock.glb` | Pendiente |
| **Piezas jugador** | Camino (`Road`) | Blender | — | `assets/models/pieces/road.glb` | Pendiente |
| **Piezas jugador** | Poblado (`Settlement`) | Blender | — | `assets/models/pieces/settlement.glb` | Pendiente |
| **Piezas jugador** | Ciudad / castillo (`City`) | Blender | — | `assets/models/pieces/city.glb` | Pendiente |
| **Unidades** | Barco mercante (`Ship`) | Blender | — | `assets/models/units/ship.glb` | Pendiente |
| **Unidades** | Caravana comercial (`Cart`) | Blender | — | `assets/models/units/cart.glb` | Pendiente |
| **Unidades** | Ladrón (`Robber`) | Blender / Tripo 3D | — | `assets/models/units/robber.glb` | Pendiente |

## Notas de integración
- Todos los `.glb` usan *flat shading*, pivote en la base (`Z = 0` en Blender → `Y = 0` en Three.js) y materiales sólidos.
- Las piezas que llevan color del jugador (`Road`, `Settlement`, `City`, velas del `Ship`) usan un material dedicado (`PlayerColor`) para que Three.js pueda recolorarlos dinámicamente por jugador.
