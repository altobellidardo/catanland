# Catálogo de Assets 3D — Catan 3D Diorama

Registro de modelos básicos _low-poly_ exportados en `.glb` (ver reglas de exportación en [AGENTS.md](../AGENTS.md)).

## Estado general

| Categoría          | Asset                                | Fuente  | Triángulos | Ruta                                      | Estado    |
| :----------------- | :----------------------------------- | :------ | :--------: | :---------------------------------------- | :-------- |
| **Animales**       | Oveja (`Sheep`)                      | Blender |    276     | `assets/models/animals/sheep.glb`         | Exportado |
| **Animales**       | Gaviota (`Seagull`)                  | Blender |    176     | `assets/models/animals/seagull.glb`       | Exportado |
| **Naturaleza**     | Nube (`Cloud`)                       | Blender |    140     | `assets/models/nature/cloud.glb`          | Exportado |
| **Naturaleza**     | Pino (`PineTree`)                    | Blender |    132     | `assets/models/nature/pine_tree.glb`      | Exportado |
| **Naturaleza**     | Trigo / espigas (`WheatPatch`)       | Blender |    612     | `assets/models/nature/wheat_patch.glb`    | Exportado |
| **Naturaleza**     | Roca / peñasco (`Rock`)              | Blender |    200     | `assets/models/nature/rock.glb`           | Exportado |
| **Naturaleza**     | Roca montaña / veta (`RockB`)        | Blender |    100     | `assets/models/nature/rock_b.glb`         | Exportado |
| **Naturaleza**     | Roca desierto / arenisca (`RockC`)   | Blender |    100     | `assets/models/nature/rock_c.glb`         | Exportado |
| **Naturaleza**     | Cantera de arcilla (`ClayQuarry`)    | Blender |    448     | `assets/models/nature/clay_quarry.glb`    | Exportado |
| **Naturaleza**     | Cerco de madera (`Fence`)            | Blender |     84     | `assets/models/nature/fence.glb`          | Exportado |
| **Estructuras**    | Molino de viento (`Windmill`)        | Blender |    272     | `assets/models/structures/windmill.glb`   | Exportado |
| **Estructuras**    | Forja de montaña (`Forge`)           | Blender |    400     | `assets/models/structures/forge.glb`      | Exportado |
| **Estructuras**    | Muelle / puerto (`Dock`)             | Blender |    400     | `assets/models/structures/dock.glb`       | Exportado |
| **Estructuras**    | Faro costero (`Lighthouse`)          | Blender |    616     | `assets/models/structures/lighthouse.glb` | Exportado |
| **Piezas jugador** | Camino (`Road`)                      | Blender |    216     | `assets/models/pieces/road.glb`           | Exportado |
| **Piezas jugador** | Poblado (`Settlement`)               | Blender |    188     | `assets/models/pieces/settlement.glb`     | Exportado |
| **Piezas jugador** | Ciudad / castillo (`City`)           | Blender |    508     | `assets/models/pieces/city.glb`           | Exportado |
| **Piezas jugador** | Trofeo Ruta más larga (`TrophyRoad`) | Blender |    220     | `assets/models/pieces/trophy_road.glb`    | Exportado |
| **Piezas jugador** | Trofeo Mayor ejército (`TrophyArmy`) | Blender |    404     | `assets/models/pieces/trophy_army.glb`    | Exportado |
| **Unidades**       | Barco mercante (`Ship`)              | Blender |    224     | `assets/models/units/ship.glb`            | Exportado |
| **Unidades**       | Bote pesquero (`FishingBoat`)        | Blender |    179     | `assets/models/units/fishing_boat.glb`    | Exportado |
| **Unidades**       | Caravana comercial (`Cart`)          | Blender |    664     | `assets/models/units/cart.glb`            | Exportado |
| **Unidades**       | Ladrón (`Robber`)                    | Blender |    1040    | `assets/models/units/robber.glb`          | Exportado |

## Notas de integración

- Todos los `.glb` usan _flat shading_, pivote en la base (`Z = 0` en Blender → `Y = 0` en Three.js) y materiales sólidos.
- Las piezas que llevan color del jugador (`Road`, `Settlement`, `City`, velas del `Ship`) usan un material dedicado (`PlayerColor`) para que Three.js pueda recolorarlos dinámicamente por jugador.
