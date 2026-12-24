import { useState } from "react";
import { Html } from "@react-three/drei";
import {
  HEX_HEIGHT,
  MODEL_PATHS,
  PLAYER_COLORS,
  axialToWorld,
} from "@catan/shared";
import type { GameCommand, GameState } from "@catan/game-core";
import type { BuildMode } from "./GameHud";
import { PlacedModel } from "./ModelHelpers";

export function NumberToken({
  coord,
  token,
  isRobber,
  canSelectRobber,
  onSelectHex,
}: {
  coord: { q: number; r: number };
  token: number | null;
  isRobber: boolean;
  canSelectRobber: boolean;
  onSelectHex: () => void;
}) {
  const [x, z] = axialToWorld(coord);
  const surfaceY = HEX_HEIGHT * 0.86;
  const isRed = token === 6 || token === 8;

  return (
    <group position={[x, surfaceY, z]}>
      {/* Robber click hitbox when moving robber */}
      {canSelectRobber && !isRobber && (
        <mesh
          position={[0, 0.25, 0]}
          onClick={(e) => {
            e.stopPropagation();
            onSelectHex();
          }}
        >
          <cylinderGeometry args={[1.05, 1.05, 0.45, 6]} />
          <meshBasicMaterial color="#eab952" transparent opacity={0.28} />
        </mesh>
      )}

      {/* Crisp tabletop number token badge */}
      {token !== null && !isRobber && (
        <Html
          position={[0, 0.08, 0.78]}
          center
          distanceFactor={16}
          style={{ pointerEvents: "none" }}
        >
          <div
            className={`flex h-6 w-6 items-center justify-center rounded-full border text-xs font-bold shadow-md tabular-nums ${
              isRed
                ? "border-[#7a1e16] bg-[#f6e8c8] text-[#b92d22]"
                : "border-[#5c402b] bg-[#f4ead2] text-[#2b2118]"
            }`}
          >
            {token}
          </div>
        </Html>
      )}
    </group>
  );
}

export function InteractiveBoardOverlay({
  game,
  buildMode,
  onCommand,
  onClearMode,
}: {
  game: GameState;
  buildMode: BuildMode;
  onCommand: (cmd: GameCommand) => void;
  onClearMode: () => void;
}) {
  const [hoverVertex, setHoverVertex] = useState<string | null>(null);
  const [hoverEdge, setHoverEdge] = useState<string | null>(null);

  const surfaceY = HEX_HEIGHT * 0.84;
  const showVertexTargets =
    game.phase === "setup_settlement" ||
    (game.phase === "main" &&
      (buildMode === "settlement" || buildMode === "city"));
  const showEdgeTargets =
    game.phase === "setup_road" ||
    (game.phase === "main" && buildMode === "road");
  const showRobberTargets = game.phase === "move_robber";

  return (
    <group>
      {/* Number tokens & robber target overlays */}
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

      {/* Live robber model sitting on game.robberHexId */}
      {(() => {
        const hex = game.board.hexes.find((h) => h.id === game.robberHexId);
        if (!hex) return null;
        const [rx, rz] = axialToWorld(hex.coord);
        return (
          <PlacedModel
            url={MODEL_PATHS.robber}
            position={[rx, surfaceY, rz]}
            scale={0.44}
            rotation={[0, 0.25, 0]}
            doubleSidedMats={["Robber_Cloak"]}
          />
        );
      })()}

      {/* Built settlements & cities */}
      {Object.entries(game.buildings).map(([vId, b]) => {
        const v = game.topology.vertices[vId];
        if (!v) return null;
        const color = PLAYER_COLORS[b.owner].hex;
        return (
          <PlacedModel
            key={vId}
            url={b.type === "city" ? MODEL_PATHS.city : MODEL_PATHS.settlement}
            position={[v.x, surfaceY, v.z]}
            scale={0.42}
            playerHex={color}
          />
        );
      })}

      {/* Built roads aligned exactly along each hex edge */}
      {Object.entries(game.roads).map(([eId, owner]) => {
        const edge = game.topology.edges[eId];
        if (!edge) return null;
        const va = game.topology.vertices[edge.vertices[0]];
        const vb = game.topology.vertices[edge.vertices[1]];
        const rotY = Math.atan2(vb.x - va.x, vb.z - va.z);
        return (
          <PlacedModel
            key={eId}
            url={MODEL_PATHS.road}
            position={[edge.midX, surfaceY, edge.midZ]}
            scale={[0.40, 0.40, 0.86]}
            rotation={[0, rotY, 0]}
            playerHex={PLAYER_COLORS[owner].hex}
          />
        );
      })}

      {/* Interactive vertex hitboxes */}
      {showVertexTargets &&
        Object.values(game.topology.vertices).map((v) => {
          const existing = game.buildings[v.id];
          if (buildMode === "city") {
            if (!existing || existing.owner !== game.currentPlayer || existing.type !== "settlement") {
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
            >
              <cylinderGeometry args={[0.24, 0.24, 0.20, 8]} />
              <meshBasicMaterial
                color={isHover ? "#f5d896" : PLAYER_COLORS[game.currentPlayer].hex}
                transparent
                opacity={isHover ? 0.92 : 0.58}
              />
            </mesh>
          );
        })}

      {/* Interactive edge hitboxes */}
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
              position={[edge.midX, surfaceY + (isHover ? 0.18 : 0.10), edge.midZ]}
              rotation={[0, rotY, 0]}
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
            >
              <boxGeometry args={[0.26, 0.14, 1.25]} />
              <meshBasicMaterial
                color={isHover ? "#f5d896" : PLAYER_COLORS[game.currentPlayer].hex}
                transparent
                opacity={isHover ? 0.92 : 0.52}
              />
            </mesh>
          );
        })}
    </group>
  );
}
