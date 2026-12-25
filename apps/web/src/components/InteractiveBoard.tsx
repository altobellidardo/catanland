import { memo, useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  HEX_HEIGHT,
  MODEL_PATHS,
  PLAYER_COLORS,
  axialToWorld,
  type Biome,
} from "@catan/shared";
import type { GameCommand, GameState, Resource } from "@catan/game-core";
import type { BuildMode } from "./GameHud";
import type { BuildFxEvent, CaravanTrip, CollectBurst } from "../fx";
import { ChimneySmoke } from "./HexTiles";
import { PlacedModel, useMergedModel } from "./ModelHelpers";

/* Geometrías y materiales compartidos para targets, tokens y efectos */
const _robberTargetGeo = new THREE.CylinderGeometry(1.05, 1.05, 0.45, 6);
const _robberTargetMat = new THREE.MeshBasicMaterial({ color: "#eab952", transparent: true, opacity: 0.28 });
const _tokenCircleGeo = new THREE.CircleGeometry(0.42, 20);
const _robberTokenRingGeo = new THREE.RingGeometry(0.41, 0.51, 28);
const _robberTokenRingMat = new THREE.MeshBasicMaterial({
  color: "#d13a2e",
  depthTest: false,
  depthWrite: false,
});
const _vertexTargetGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.2, 8);
const _edgeTargetGeo = new THREE.BoxGeometry(0.26, 0.14, 1.25);
const _hoverTargetMat = new THREE.MeshBasicMaterial({ color: "#f5d896", transparent: true, opacity: 0.92 });
const _dustPuffGeo = new THREE.IcosahedronGeometry(0.11, 0);
const _hexFlashGeo = new THREE.RingGeometry(1.12, 1.44, 6);

const _playerTargetMats = new Map<number, { vertex: THREE.MeshBasicMaterial; edge: THREE.MeshBasicMaterial }>();
function getPlayerTargetMats(playerId: number) {
  let pair = _playerTargetMats.get(playerId);
  if (!pair) {
    const hex = PLAYER_COLORS[playerId as keyof typeof PLAYER_COLORS].hex;
    pair = {
      vertex: new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.58 }),
      edge: new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.52 }),
    };
    _playerTargetMats.set(playerId, pair);
  }
  return pair;
}

const PROB_DOTS: Record<number, number> = {
  2: 1, 12: 1, 3: 2, 11: 2, 4: 3, 10: 3, 5: 4, 9: 4, 6: 5, 8: 5,
};

const RESOURCE_BADGE_COLOR: Record<Resource, string> = {
  wood: "#3e7a48",
  clay: "#cc593c",
  sheep: "#8ab65b",
  wheat: "#e5a934",
  ore: "#738294",
};

/** Offset per biome so the robber always stands on open ground and never clips inside mountains or windmills. */
const ROBBER_BIOME_OFFSET: Record<Biome, [number, number]> = {
  mountain: [-0.62, 0.56],
  wheat: [-0.62, 0.54],
  forest: [-0.62, 0.54],
  pasture: [-0.62, 0.52],
  clay: [-0.62, 0.54],
  desert: [0.0, 0.0],
};

function makeTokenTexture(value: number): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  const isRed = value === 6 || value === 8;

  ctx.fillStyle = isRed ? "#f6e5c4" : "#f4ead2";
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2 - 7, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineWidth = 13;
  ctx.strokeStyle = isRed ? "#8c231b" : "#5c402b";
  ctx.stroke();

  ctx.lineWidth = 2.5;
  ctx.strokeStyle = isRed ? "rgba(197, 155, 71, 0.7)" : "rgba(197, 155, 71, 0.55)";
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2 - 15, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = isRed ? "#b92d22" : "#2b2118";
  ctx.font = "bold 54px Alegreya, Georgia, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(value), size / 2, size / 2 - 6);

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

const _collectTexCache = new Map<string, THREE.CanvasTexture>();
function getCollectTexture(resource: Resource, amount: number): THREE.CanvasTexture {
  const key = `${resource}:${amount}`;
  const existing = _collectTexCache.get(key);
  if (existing) return existing;

  const w = 160;
  const h = 80;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  // Pill background
  ctx.fillStyle = "rgba(26, 18, 13, 0.92)";
  ctx.beginPath();
  ctx.roundRect(4, 8, w - 8, h - 16, 32);
  ctx.fill();

  ctx.lineWidth = 4;
  ctx.strokeStyle = RESOURCE_BADGE_COLOR[resource];
  ctx.stroke();

  ctx.fillStyle = "#ffe596";
  ctx.font = "bold 40px Alegreya, Georgia, serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(`+${amount}`, 78, h / 2 + 1);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const img = new Image();
  img.src = `/ui/icons/${resource}.webp`;
  img.onload = () => {
    ctx.drawImage(img, 20, 16, 48, 48);
    tex.needsUpdate = true;
  };

  _collectTexCache.set(key, tex);
  return tex;
}

export const NumberToken = memo(function NumberToken({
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
          geometry={_robberTargetGeo}
          material={_robberTargetMat}
          onClick={(e) => {
            e.stopPropagation();
            onSelectHex();
          }}
        />
      )}

      {token !== null && tex && (
        <group position={[isRobber ? 0.32 : 0, 0.08, 0.58]}>
          {isRobber && (
            <mesh
              position={[0, -0.005, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              geometry={_robberTokenRingGeo}
              material={_robberTokenRingMat}
              renderOrder={10}
            />
          )}
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            geometry={_tokenCircleGeo}
            renderOrder={11}
          >
            <meshBasicMaterial
              map={tex}
              color={isRobber ? "#f29b90" : "#ffffff"}
              transparent={isRobber}
              opacity={isRobber ? 0.95 : 1}
              depthTest={false}
              depthWrite={false}
            />
          </mesh>
        </group>
      )}
    </group>
  );
});

/** Straight vertical drop + micro-settle animation when placing a structure or road. */
function DropInPiece({
  url,
  position,
  rotation = [0, 0, 0],
  scale = 1,
  playerHex,
  animateDrop,
}: {
  url: string;
  position: [number, number, number];
  rotation?: [number, number, number];
  scale?: number | [number, number, number];
  playerHex?: string;
  animateDrop: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const progress = useRef(animateDrop ? 0 : 1);
  const settled = useRef(!animateDrop);

  useFrame((_, rawDelta) => {
    if (settled.current || !groupRef.current) return;
    const dt = Math.min(rawDelta, 0.05);
    progress.current = Math.min(1, progress.current + dt * 3.4);
    const p = progress.current;

    if (p < 0.72) {
      // Straight accelerated drop
      const t = p / 0.72;
      const dropY = (1 - t * t) * 1.45;
      groupRef.current.position.set(position[0], position[1] + dropY, position[2]);
      groupRef.current.scale.set(1, 1, 1);
    } else {
      // Brief landing squash & settle
      const t = (p - 0.72) / 0.28;
      const squash = Math.sin(t * Math.PI) * 0.14;
      groupRef.current.position.set(position[0], position[1], position[2]);
      groupRef.current.scale.set(1 + squash * 0.5, 1 - squash, 1 + squash * 0.5);
    }

    if (p >= 1) {
      groupRef.current.position.set(position[0], position[1], position[2]);
      groupRef.current.scale.set(1, 1, 1);
      settled.current = true;
    }
  });

  return (
    <group
      ref={groupRef}
      position={[position[0], position[1] + (animateDrop ? 1.45 : 0), position[2]]}
    >
      <PlacedModel url={url} rotation={rotation} scale={scale} playerHex={playerHex} />
    </group>
  );
}

/** Expanding ring of low-poly dust/smoke puffs at the base when a piece lands. */
function DustPuffRing({ pos }: { pos: [number, number, number] }) {
  const puffs = useRef<Array<THREE.Mesh | null>>([]);
  const clock = useRef(0);
  const done = useRef(false);

  const puffMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#ece2ce",
        roughness: 1,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      }),
    []
  );

  useEffect(() => () => puffMat.dispose(), [puffMat]);

  const dirs = useMemo(
    () =>
      Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2 + 0.2;
        return [Math.cos(a), Math.sin(a)] as const;
      }),
    []
  );

  useFrame((_, rawDelta) => {
    if (done.current) return;
    clock.current += Math.min(rawDelta, 0.05);
    const localT = (clock.current - 0.18) / 0.55;
    if (localT < 0) return;

    if (localT >= 1) {
      done.current = true;
      for (const m of puffs.current) {
        if (m) m.visible = false;
      }
      return;
    }

    const ease = 1 - Math.pow(1 - localT, 2);
    const radius = 0.12 + ease * 0.48;
    const height = 0.05 + ease * 0.24;
    const scale = Math.sin(localT * Math.PI) * 1.15;
    puffMat.opacity = (1 - localT) * 0.72;

    puffs.current.forEach((m, i) => {
      if (!m) return;
      m.visible = true;
      const [dx, dz] = dirs[i];
      m.position.set(dx * radius, height, dz * radius);
      m.scale.setScalar(Math.max(0.01, scale));
    });
  });

  return (
    <group position={pos}>
      {dirs.map((_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            puffs.current[i] = el;
          }}
          geometry={_dustPuffGeo}
          material={puffMat}
          visible={false}
        />
      ))}
    </group>
  );
}

/** Golden pulsing hex-rim flash when a hex produces resources. */
function HexProduceFlash({ position }: { position: [number, number, number] }) {
  const matRef = useRef<THREE.MeshBasicMaterial>(null);
  const meshRef = useRef<THREE.Mesh>(null);
  const elapsed = useRef(0);
  const done = useRef(false);

  useFrame((_, rawDelta) => {
    if (done.current || !matRef.current || !meshRef.current) return;
    elapsed.current += Math.min(rawDelta, 0.05);
    const t = elapsed.current / 1.15;
    if (t >= 1) {
      done.current = true;
      meshRef.current.visible = false;
      return;
    }
    const pulse = Math.sin(t * Math.PI);
    matRef.current.opacity = pulse * 0.72;
    meshRef.current.scale.setScalar(0.95 + t * 0.12);
  });

  return (
    <mesh
      ref={meshRef}
      position={[position[0], position[1] + 0.06, position[2]]}
      rotation={[-Math.PI / 2, 0, Math.PI / 6]}
      geometry={_hexFlashGeo}
      renderOrder={9}
    >
      <meshBasicMaterial
        ref={matRef}
        color="#ffe27a"
        transparent
        opacity={0}
        depthWrite={false}
      />
    </mesh>
  );
}

/** Robber that leaps in a smooth parabolic arc when moved, and gently looks around while idle. */
function AnimatedRobber({
  targetPos,
  animate,
}: {
  targetPos: [number, number, number];
  animate: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const fromPos = useRef<[number, number, number]>(targetPos);
  const currTarget = useRef<[number, number, number]>(targetPos);
  const progress = useRef(1);

  if (
    targetPos[0] !== currTarget.current[0] ||
    targetPos[1] !== currTarget.current[1] ||
    targetPos[2] !== currTarget.current[2]
  ) {
    fromPos.current = groupRef.current
      ? [groupRef.current.position.x, groupRef.current.position.y, groupRef.current.position.z]
      : currTarget.current;
    currTarget.current = targetPos;
    progress.current = 0;
  }

  useFrame(({ clock }, rawDelta) => {
    if (!groupRef.current) return;

    if (progress.current < 1) {
      progress.current = Math.min(1, progress.current + Math.min(rawDelta, 0.05) * 1.9);
      const t = progress.current;
      const ease = 1 - Math.pow(1 - t, 3);
      const [fx, fy, fz] = fromPos.current;
      const [tx, ty, tz] = currTarget.current;
      const arcY = Math.sin(t * Math.PI) * 1.75;
      groupRef.current.position.set(
        THREE.MathUtils.lerp(fx, tx, ease),
        THREE.MathUtils.lerp(fy, ty, ease) + arcY,
        THREE.MathUtils.lerp(fz, tz, ease)
      );
      groupRef.current.rotation.set(0, 0.25 + (1 - ease) * Math.PI * 1.5, 0);
      groupRef.current.scale.set(1, 1, 1);
      return;
    }

    if (!animate) return;

    // Subtle bandit idle: breathing + glancing side-to-side + slight cloak sway
    const t = clock.getElapsedTime();
    const [tx, ty, tz] = currTarget.current;
    const breathe = 1 + Math.sin(t * 2.2) * 0.028;
    const lookAround = Math.sin(t * 0.75) * 0.38 + Math.sin(t * 1.9) * 0.06;
    const sway = Math.sin(t * 1.15) * 0.032;

    groupRef.current.position.set(tx, ty, tz);
    groupRef.current.rotation.set(0, 0.25 + lookAround, sway);
    groupRef.current.scale.set(1 / Math.sqrt(breathe), breathe, 1 / Math.sqrt(breathe));
  });

  return (
    <group ref={groupRef} position={targetPos} rotation={[0, 0.25, 0]}>
      <PlacedModel
        url={MODEL_PATHS.robber}
        scale={0.44}
        doubleSidedMats={["Robber_Cloak"]}
      />
    </group>
  );
}

/** Floating +1/+2 resource sprite rising above a producing hex. */
function FloatingResourceSprite({
  position,
  resource,
  amount,
}: {
  position: [number, number, number];
  resource: Resource;
  amount: number;
}) {
  const spriteRef = useRef<THREE.Sprite>(null);
  const matRef = useRef<THREE.SpriteMaterial>(null);
  const elapsed = useRef(0);
  const done = useRef(false);
  const tex = useMemo(() => getCollectTexture(resource, amount), [resource, amount]);

  useFrame((_, rawDelta) => {
    if (done.current || !spriteRef.current || !matRef.current) return;
    elapsed.current += Math.min(rawDelta, 0.05);
    const t = elapsed.current / 1.35;
    if (t >= 1) {
      done.current = true;
      spriteRef.current.visible = false;
      return;
    }
    const ease = 1 - Math.pow(1 - t, 2);
    spriteRef.current.position.set(position[0], position[1] + 0.55 + ease * 1.55, position[2]);
    matRef.current.opacity = t < 0.2 ? t / 0.2 : 1 - (t - 0.2) / 0.8;
  });

  return (
    <sprite
      ref={spriteRef}
      position={[position[0], position[1] + 0.55, position[2]]}
      scale={[1.25, 0.62, 1]}
      renderOrder={20}
    >
      <spriteMaterial ref={matRef} map={tex} transparent depthTest={false} depthWrite={false} />
    </sprite>
  );
}

/** Animated merchant caravan travelling from settlement to partner/harbor with smooth pop-in/out + dust. */
export function TradeCaravan({ trip }: { trip: CaravanTrip | null }) {
  const ref = useRef<THREE.Group>(null);
  const cartObj = useMergedModel(MODEL_PATHS.cart);
  const progress = useRef(1);
  const lastId = useRef<number>(0);

  const curve = useMemo(() => {
    if (!trip) return null;
    const [fx, fz] = trip.from;
    const [tx, tz] = trip.to;
    const mx = (fx + tx) * 0.5;
    const mz = (fz + tz) * 0.5;
    const dx = tx - fx;
    const dz = tz - fz;
    const len = Math.hypot(dx, dz) || 1;
    // Gentle lateral bow so the cart curves naturally across the island
    const bow = Math.min(1.6, len * 0.22);
    const cx = mx - (dz / len) * bow;
    const cz = mz + (dx / len) * bow;
    return { fx, fz, cx, cz, tx, tz };
  }, [trip]);

  useFrame((_, rawDelta) => {
    if (trip && trip.id !== lastId.current) {
      lastId.current = trip.id;
      progress.current = 0;
    }
    if (!ref.current || !curve) return;
    if (progress.current >= 1) {
      ref.current.visible = false;
      return;
    }
    progress.current = Math.min(1, progress.current + Math.min(rawDelta, 0.05) * 0.52);
    const p = progress.current;
    const inv = 1 - p;

    // Quadratic Bezier position & tangent
    const x = inv * inv * curve.fx + 2 * inv * p * curve.cx + p * p * curve.tx;
    const z = inv * inv * curve.fz + 2 * inv * p * curve.cz + p * p * curve.tz;
    const dx = 2 * inv * (curve.cx - curve.fx) + 2 * p * (curve.tx - curve.cx);
    const dz = 2 * inv * (curve.cz - curve.fz) + 2 * p * (curve.tz - curve.cz);

    // Smooth pop-in (0..0.15) and shrink-out (0.85..1.0)
    let scaleFactor = 1;
    if (p < 0.15) {
      const t = p / 0.15;
      scaleFactor = 1 - Math.pow(1 - t, 3);
    } else if (p > 0.85) {
      const t = (1 - p) / 0.15;
      scaleFactor = t * t;
    }

    const y = HEX_HEIGHT * 0.9 + Math.abs(Math.sin(p * Math.PI * 10)) * 0.04 * scaleFactor;
    ref.current.visible = true;
    ref.current.position.set(x, y, z);
    ref.current.scale.setScalar(Math.max(0.001, 0.44 * scaleFactor));
    ref.current.rotation.y = Math.atan2(dx, dz);
  });

  const surfaceY = HEX_HEIGHT * 0.84;

  return (
    <group>
      <group ref={ref} scale={0.44} visible={false}>
        <primitive object={cartObj} />
      </group>
      {trip && <DustPuffRing key={`caravan-start-${trip.id}`} pos={[trip.from[0], surfaceY, trip.from[1]]} />}
    </group>
  );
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
  const { vertex: playerVertexMat, edge: playerEdgeMat } = getPlayerTargetMats(game.currentPlayer);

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
    [buildFxList]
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

      {/* Robber positioned on clear ground per biome, leaping in an arc when moved */}
      {(() => {
        const hex = game.board.hexes.find((h) => h.id === game.robberHexId);
        if (!hex) return null;
        const [rx, rz] = axialToWorld(hex.coord);
        const [ox, oz] = ROBBER_BIOME_OFFSET[hex.biome];
        return <AnimatedRobber targetPos={[rx + ox, surfaceY, rz + oz]} animate={animate} />;
      })()}

      {/* Buildings with drop-in animation + gentle smoke on cities */}
      {Object.entries(game.buildings).map(([vId, b]) => {
        const v = game.topology.vertices[vId];
        if (!v) return null;
        return (
          <group key={`${vId}-${b.type}`}>
            <DropInPiece
              url={b.type === "city" ? MODEL_PATHS.city : MODEL_PATHS.settlement}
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
              position={[edge.midX, surfaceY + (isHover ? 0.18 : 0.1), edge.midZ]}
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
