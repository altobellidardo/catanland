import { useMemo, useState } from "react";
import * as THREE from "three";
import {
  HEX_HEIGHT,
  MODEL_PATHS,
  PLAYER_COLORS,
  axialToWorld,
} from "@catan/shared";
import type { GameCommand, GameState } from "@catan/game-core";
import type { BuildMode } from "./GameHud";
import type { BuildFxEvent, CaravanTrip, CollectBurst } from "../fx";
import { ChimneySmoke } from "./HexTiles";
import {
  AnimatedRobber,
  ROBBER_BIOME_OFFSET,
  TradeCaravan,
} from "./board/BoardActors";
import {
  DropInPiece,
  DustPuffRing,
  FloatingResourceSprite,
  HexProduceFlash,
} from "./board/BoardEffects";
import { NumberToken } from "./board/NumberToken";

export { NumberToken, TradeCaravan };

const _vertexTargetGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.2, 8);
const _edgeTargetGeo = new THREE.BoxGeometry(0.26, 0.14, 1.25);
const _hoverTargetMat = new THREE.MeshBasicMaterial({
  color: "#f5d896",
  transparent: true,
  opacity: 0.92,
});

const _playerTargetMats = new Map<
  number,
  { vertex: THREE.MeshBasicMaterial; edge: THREE.MeshBasicMaterial }
>();
function getPlayerTargetMats(playerId: number) {
  let pair = _playerTargetMats.get(playerId);
  if (!pair) {
    const hex = PLAYER_COLORS[playerId as keyof typeof PLAYER_COLORS].hex;
    pair = {
      vertex: new THREE.MeshBasicMaterial({
        color: hex,
        transparent: true,
        opacity: 0.58,
      }),
      edge: new THREE.MeshBasicMaterial({
        color: hex,
        transparent: true,
        opacity: 0.52,
      }),
    };
    _playerTargetMats.set(playerId, pair);
  }
  return pair;
}

export function InteractiveBoardOverlay({
  game,
  isBotTurn,
  buildMode,
  onCommand,
  onClearMode,
  caravanTrip,
  collectBursts,
  buildFxList,
  animate,
}: {
  game: GameState;
  isBotTurn: boolean;
  buildMode: BuildMode;
  onCommand: (cmd: GameCommand) => void;
  onClearMode: () => void;
  caravanTrip: CaravanTrip | null;
  collectBursts: CollectBurst[];
  buildFxList: BuildFxEvent[];
  animate: boolean;
}) {
  const [hoverVertex, setHoverVertex] = useState<string | null>(null);
  const [hoverEdge, setHoverEdge] = useState<string | null>(null);
  const { vertex: playerVertexMat, edge: playerEdgeMat } = getPlayerTargetMats(
    game.currentPlayer,
  );

  const surfaceY = HEX_HEIGHT * 0.84;
  const showVertexTargets =
    !isBotTurn &&
    (game.phase === "setup_settlement" ||
      (game.phase === "main" &&
        (buildMode === "settlement" || buildMode === "city")));
  const showEdgeTargets =
    !isBotTurn &&
    (game.phase === "setup_road" ||
      (game.phase === "main" && buildMode === "road"));
  const showRobberTargets = !isBotTurn && game.phase === "move_robber";

  const recentFxTargets = useMemo(
    () => new Set(buildFxList.map((f) => f.targetId)),
    [buildFxList],
  );

  return (
    <group>
      {game.board.hexes.map((hex) => (
        <NumberToken
          key={hex.id}
          coord={hex.coord}
          token={hex.token}
          isRobber={hex.id === game.robberHexId}
          canSelectRobber={showRobberTargets}
          onSelectHex={() =>
            onCommand({
              type: "MOVE_ROBBER",
              player: game.currentPlayer,
              hexId: hex.id,
            })
          }
        />
      ))}

      <TradeCaravan trip={caravanTrip} />

      {/* Robber positioned beside the token on clear ground per biome, leaping in an arc */}
      {(() => {
        const hex = game.board.hexes.find((h) => h.id === game.robberHexId);
        if (!hex) return null;
        const [rx, rz] = axialToWorld(hex.coord);
        const [ox, oz] = ROBBER_BIOME_OFFSET[hex.biome];
        return (
          <AnimatedRobber
            targetPos={[rx + ox, surfaceY, rz + oz]}
            animate={animate}
          />
        );
      })()}

      {/* Buildings with drop-in animation + gentle smoke on cities */}
      {Object.entries(game.buildings).map(([vId, b]) => {
        const v = game.topology.vertices[vId];
        if (!v) return null;
        return (
          <group key={`${vId}-${b.type}`}>
            <DropInPiece
              url={
                b.type === "city" ? MODEL_PATHS.city : MODEL_PATHS.settlement
              }
              position={[v.x, surfaceY, v.z]}
              scale={0.42}
              playerHex={PLAYER_COLORS[b.owner].hex}
              animateDrop={recentFxTargets.has(vId)}
            />
            {b.type === "city" && (
              <ChimneySmoke
                position={[v.x, surfaceY + 0.72, v.z]}
                animate={animate}
                phaseOffset={v.x * 0.37}
              />
            )}
          </group>
        );
      })}

      {/* Roads with drop-in animation */}
      {Object.entries(game.roads).map(([eId, owner]) => {
        const edge = game.topology.edges[eId];
        if (!edge) return null;
        const va = game.topology.vertices[edge.vertices[0]];
        const vb = game.topology.vertices[edge.vertices[1]];
        const rotY = Math.atan2(vb.x - va.x, vb.z - va.z);
        return (
          <DropInPiece
            key={eId}
            url={MODEL_PATHS.road}
            position={[edge.midX, surfaceY, edge.midZ]}
            scale={[0.4, 0.4, 0.86]}
            rotation={[0, rotY, 0]}
            playerHex={PLAYER_COLORS[owner].hex}
            animateDrop={recentFxTargets.has(eId)}
          />
        );
      })}

      {/* Dust puff rings on newly placed structures */}
      {buildFxList.map((fx) => (
        <DustPuffRing key={fx.id} pos={fx.pos} />
      ))}

      {/* Floating +1/+2 resource sprites + golden hex flash on producing hexes */}
      {collectBursts.map((burst) => {
        const hex = game.board.hexes.find((h) => h.id === burst.hexId);
        if (!hex) return null;
        const [hx, hz] = axialToWorld(hex.coord);
        return (
          <group key={burst.id}>
            <HexProduceFlash position={[hx, surfaceY, hz]} />
            <FloatingResourceSprite
              position={[hx, surfaceY, hz]}
              resource={burst.resource}
              amount={burst.amount}
            />
          </group>
        );
      })}

      {showVertexTargets &&
        Object.values(game.topology.vertices).map((v) => {
          const existing = game.buildings[v.id];
          if (buildMode === "city") {
            if (
              !existing ||
              existing.owner !== game.currentPlayer ||
              existing.type !== "settlement"
            ) {
              return null;
            }
          } else if (existing) {
            return null;
          } else if (v.neighborVertexIds.some((n) => game.buildings[n])) {
            return null;
          }

          const isHover = hoverVertex === v.id;
          return (
            <mesh
              key={v.id}
              position={[v.x, surfaceY + (isHover ? 0.24 : 0.14), v.z]}
              geometry={_vertexTargetGeo}
              material={isHover ? _hoverTargetMat : playerVertexMat}
              onPointerOver={(e) => {
                e.stopPropagation();
                setHoverVertex(v.id);
              }}
              onPointerOut={() => setHoverVertex(null)}
              onClick={(e) => {
                e.stopPropagation();
                if (game.phase === "setup_settlement") {
                  onCommand({
                    type: "PLACE_SETTLEMENT",
                    player: game.currentPlayer,
                    vertexId: v.id,
                  });
                } else if (buildMode === "settlement") {
                  onCommand({
                    type: "BUILD_SETTLEMENT",
                    player: game.currentPlayer,
                    vertexId: v.id,
                  });
                  onClearMode();
                } else if (buildMode === "city") {
                  onCommand({
                    type: "BUILD_CITY",
                    player: game.currentPlayer,
                    vertexId: v.id,
                  });
                  onClearMode();
                }
              }}
            />
          );
        })}

      {showEdgeTargets &&
        Object.values(game.topology.edges).map((edge) => {
          if (game.roads[edge.id] !== undefined) return null;
          if (
            game.phase === "setup_road" &&
            game.lastPlacedSettlement &&
            !edge.vertices.includes(game.lastPlacedSettlement)
          ) {
            return null;
          }
          const va = game.topology.vertices[edge.vertices[0]];
          const vb = game.topology.vertices[edge.vertices[1]];
          const rotY = Math.atan2(vb.x - va.x, vb.z - va.z);
          const isHover = hoverEdge === edge.id;
          return (
            <mesh
              key={edge.id}
              position={[
                edge.midX,
                surfaceY + (isHover ? 0.18 : 0.1),
                edge.midZ,
              ]}
              rotation={[0, rotY, 0]}
              geometry={_edgeTargetGeo}
              material={isHover ? _hoverTargetMat : playerEdgeMat}
              onPointerOver={(e) => {
                e.stopPropagation();
                setHoverEdge(edge.id);
              }}
              onPointerOut={() => setHoverEdge(null)}
              onClick={(e) => {
                e.stopPropagation();
                if (game.phase === "setup_road") {
                  onCommand({
                    type: "PLACE_ROAD",
                    player: game.currentPlayer,
                    edgeId: edge.id,
                  });
                } else if (buildMode === "road") {
                  onCommand({
                    type: "BUILD_ROAD",
                    player: game.currentPlayer,
                    edgeId: edge.id,
                  });
                  onClearMode();
                }
              }}
            />
          );
        })}
    </group>
  );
}
