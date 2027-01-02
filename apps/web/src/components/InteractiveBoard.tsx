import { useMemo, useState } from "react";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import {
  HEX_HEIGHT,
  MODEL_PATHS,
  PLAYER_COLORS,
  axialToWorld,
} from "@catan/shared";
import type { GameCommand, GameState } from "@catan/game-core";
import type { BuildMode } from "./GameHud";
import type {
  BuildFxEvent,
  CaravanTrip,
  CollectBurst,
  PendingPlacement,
} from "../fx";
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

function tokenToPips(token: number | null | undefined): number {
  if (!token || token < 2 || token > 12 || token === 7) return 0;
  return 6 - Math.abs(7 - token);
}

const _pendingTargetMat = new THREE.MeshBasicMaterial({
  color: "#eab952",
  transparent: true,
  opacity: 0.96,
});

export function InteractiveBoardOverlay({
  game,
  isBotTurn,
  buildMode,
  onCommand,
  onClearMode,
  showPipOverlay,
  pendingPlacement,
  onPendingPlacementChange,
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
  showPipOverlay: boolean;
  pendingPlacement: PendingPlacement | null;
  onPendingPlacementChange: (next: PendingPlacement | null) => void;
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

  const hexById = useMemo(() => {
    const map = new Map<string, (typeof game.board.hexes)[number]>();
    for (const h of game.board.hexes) map.set(h.id, h);
    return map;
  }, [game.board.hexes]);

  const showPipsNow =
    showPipOverlay &&
    (game.phase === "setup_settlement" || buildMode === "settlement");

  const isCoarsePointer = (e: { nativeEvent?: Event }) =>
    (e.nativeEvent as PointerEvent | undefined)?.pointerType === "touch" ||
    (typeof window !== "undefined" &&
      window.matchMedia("(pointer: coarse)").matches);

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
          const isPending =
            pendingPlacement?.kind === "vertex" &&
            pendingPlacement.id === v.id;
          const pips = showPipsNow
            ? v.hexIds.reduce(
                (acc, hId) => acc + tokenToPips(hexById.get(hId)?.token),
                0,
              )
            : 0;
          const actionKind: "settlement" | "city" =
            buildMode === "city" ? "city" : "settlement";

          const executeVertex = () => {
            onPendingPlacementChange(null);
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
          };

          return (
            <group key={v.id}>
              <mesh
                position={[
                  v.x,
                  surfaceY + (isPending ? 0.28 : isHover ? 0.24 : 0.14),
                  v.z,
                ]}
                scale={isPending ? [1.28, 1.35, 1.28] : [1, 1, 1]}
                geometry={_vertexTargetGeo}
                material={
                  isPending
                    ? _pendingTargetMat
                    : isHover
                      ? _hoverTargetMat
                      : playerVertexMat
                }
                onPointerOver={(e) => {
                  e.stopPropagation();
                  setHoverVertex(v.id);
                }}
                onPointerOut={() => setHoverVertex(null)}
                onClick={(e) => {
                  e.stopPropagation();
                  if (isCoarsePointer(e) && !isPending) {
                    onPendingPlacementChange({
                      kind: "vertex",
                      id: v.id,
                      action: actionKind,
                    });
                    return;
                  }
                  executeVertex();
                }}
              />
              {isPending && (
                <group position={[v.x, surfaceY + 0.04, v.z]}>
                  <DropInPiece
                    url={
                      actionKind === "city"
                        ? MODEL_PATHS.city
                        : MODEL_PATHS.settlement
                    }
                    position={[0, 0, 0]}
                    scale={0.44}
                    playerHex={PLAYER_COLORS[game.currentPlayer].hex}
                    animateDrop={false}
                  />
                </group>
              )}
              {showPipsNow && pips > 0 && (
                <Html
                  position={[v.x, surfaceY + (isPending ? 0.85 : 0.52), v.z]}
                  center
                  zIndexRange={[5, 0]}
                  style={{ pointerEvents: "none" }}
                >
                  <span
                    className={`font-num inline-flex min-w-[20px] items-center justify-center rounded-full border px-1 py-0.5 text-[10px] font-extrabold leading-none shadow-md ${
                      pips >= 11
                        ? "border-hud-ink-dark/70 bg-hud-amber text-hud-ink-dark"
                        : pips >= 8
                          ? "border-hud-brass bg-hud-card/90 text-hud-ivory"
                          : "border-hud-oak-border/80 bg-hud-deep/85 text-hud-muted"
                    }`}
                  >
                    {pips}
                  </span>
                </Html>
              )}
            </group>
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
          const isPending =
            pendingPlacement?.kind === "edge" &&
            pendingPlacement.id === edge.id;

          const executeEdge = () => {
            onPendingPlacementChange(null);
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
          };

          return (
            <group key={edge.id}>
              <mesh
                position={[
                  edge.midX,
                  surfaceY + (isPending ? 0.2 : isHover ? 0.18 : 0.1),
                  edge.midZ,
                ]}
                scale={isPending ? [1.2, 1.3, 1.04] : [1, 1, 1]}
                rotation={[0, rotY, 0]}
                geometry={_edgeTargetGeo}
                material={
                  isPending
                    ? _pendingTargetMat
                    : isHover
                      ? _hoverTargetMat
                      : playerEdgeMat
                }
                onPointerOver={(e) => {
                  e.stopPropagation();
                  setHoverEdge(edge.id);
                }}
                onPointerOut={() => setHoverEdge(null)}
                onClick={(e) => {
                  e.stopPropagation();
                  if (isCoarsePointer(e) && !isPending) {
                    onPendingPlacementChange({
                      kind: "edge",
                      id: edge.id,
                      action: "road",
                    });
                    return;
                  }
                  executeEdge();
                }}
              />
              {isPending && (
                <DropInPiece
                  url={MODEL_PATHS.road}
                  position={[edge.midX, surfaceY + 0.04, edge.midZ]}
                  scale={[0.42, 0.42, 0.88]}
                  rotation={[0, rotY, 0]}
                  playerHex={PLAYER_COLORS[game.currentPlayer].hex}
                  animateDrop={false}
                />
              )}
            </group>
          );
        })}
    </group>
  );
}
