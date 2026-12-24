import { useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  HEX_HEIGHT,
  MODEL_PATHS,
  PLAYER_COLORS,
  axialToWorld,
} from "@catan/shared";
import type { GameCommand, GameState } from "@catan/game-core";
import type { BuildMode } from "./GameHud";
import { PlacedModel, useMergedModel } from "./ModelHelpers";

const PROB_DOTS: Record<number, number> = {
  2: 1, 12: 1, 3: 2, 11: 2, 4: 3, 10: 3, 5: 4, 9: 4, 6: 5, 8: 5,
};

function makeTokenTexture(value: number): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  const isRed = value === 6 || value === 8;

  // Parchment disk with dark oak border
  ctx.fillStyle = isRed ? "#f6e5c4" : "#f4ead2";
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2 - 7, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineWidth = 13;
  ctx.strokeStyle = isRed ? "#8c231b" : "#5c402b";
  ctx.stroke();

  // Subtle brass inner accent ring
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = isRed ? "rgba(197, 155, 71, 0.7)" : "rgba(197, 155, 71, 0.55)";
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2 - 15, 0, Math.PI * 2);
  ctx.stroke();

  // Number text
  ctx.fillStyle = isRed ? "#b92d22" : "#2b2118";
  ctx.font = "bold 54px Roboto, Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(value), size / 2, size / 2 - 6);

  // Probability dots underneath
  const dots = PROB_DOTS[value] ?? 0;
  const spacing = 14;
  const startX = size / 2 - ((dots - 1) * spacing) / 2;
  ctx.fillStyle = isRed ? "#b92d22" : "#5c402b";
  for (let i = 0; i < dots; i++) {
    ctx.beginPath();
    ctx.arc(startX + i * spacing, size / 2 + 30, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  return tex;
}

const _tokenTexCache = new Map<number, THREE.CanvasTexture>();
function getTokenTexture(value: number): THREE.CanvasTexture {
  if (!_tokenTexCache.has(value)) {
    _tokenTexCache.set(value, makeTokenTexture(value));
  }
  return _tokenTexCache.get(value)!;
}

/**
 * Pure 3D number token disk (0 DOM overhead, eliminates Html unmount race).
 */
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
  const tex = useMemo(() => (token !== null ? getTokenTexture(token) : null), [token]);

  return (
    <group position={[x, surfaceY, z]}>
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

      {token !== null && !isRobber && tex && (
        <mesh
          position={[0, 0.08, 0.58]}
          rotation={[-Math.PI / 2, 0, 0]}
          renderOrder={10}
        >
          <circleGeometry args={[0.42, 20]} />
          <meshBasicMaterial map={tex} depthTest={false} depthWrite={false} />
        </mesh>
      )}
    </group>
  );
}

/** Animated merchant caravan gliding across the island whenever a trade executes. */
export function TradeCaravan({ pulseKey }: { pulseKey: number }) {
  const ref = useRef<THREE.Group>(null);
  const cartObj = useMergedModel(MODEL_PATHS.cart);
  const progress = useRef(1);
  const lastKey = useRef(pulseKey);

  useFrame((_, rawDelta) => {
    if (pulseKey !== lastKey.current && pulseKey > 0) {
      lastKey.current = pulseKey;
      progress.current = 0;
    }
    if (!ref.current) return;
    if (progress.current >= 1) {
      ref.current.visible = false;
      return;
    }
    progress.current = Math.min(1, progress.current + Math.min(rawDelta, 0.05) * 0.65);
    const p = progress.current;
    ref.current.visible = true;
    const x = THREE.MathUtils.lerp(-4.2, 4.2, p);
    const z = Math.sin(p * Math.PI) * 1.6;
    const y = HEX_HEIGHT * 0.92 + Math.abs(Math.sin(p * Math.PI * 10)) * 0.05;
    ref.current.position.set(x, y, z);
    ref.current.rotation.y = Math.PI / 2 - Math.cos(p * Math.PI) * 0.35;
  });

  return (
    <group ref={ref} scale={0.44} visible={false}>
      <primitive object={cartObj} />
    </group>
  );
}

export function InteractiveBoardOverlay({
  game,
  buildMode,
  onCommand,
  onClearMode,
  tradePulse,
}: {
  game: GameState;
  buildMode: BuildMode;
  onCommand: (cmd: GameCommand) => void;
  onClearMode: () => void;
  tradePulse: number;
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

      <TradeCaravan pulseKey={tradePulse} />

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

      {Object.entries(game.buildings).map(([vId, b]) => {
        const v = game.topology.vertices[vId];
        if (!v) return null;
        return (
          <PlacedModel
            key={vId}
            url={b.type === "city" ? MODEL_PATHS.city : MODEL_PATHS.settlement}
            position={[v.x, surfaceY, v.z]}
            scale={0.42}
            playerHex={PLAYER_COLORS[b.owner].hex}
          />
        );
      })}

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
