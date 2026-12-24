import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  BIOME_COLORS,
  EDGE_DIRECTIONS,
  HEX_HEIGHT,
  HEX_RADIUS,
  MODEL_PATHS,
  PORT_COLORS,
  axialToWorld,
  type HarborPort,
  type HexTile,
} from "@catan/shared";
import { PlacedModel, useClonedModel } from "./ModelHelpers";

function GrazingSheep({
  origin,
  phase,
  radius = 0.42,
  animate = true,
}: {
  origin: [number, number, number];
  phase: number;
  radius?: number;
  animate?: boolean;
}) {
  const ref = useRef<THREE.Group>(null);
  const sheepObj = useClonedModel(MODEL_PATHS.sheep);
  const walkAngle = useRef(phase);
  const grazeClock = useRef(phase * 1.7);
  const speedBlend = useRef(1);

  const legs = useMemo(() => {
    const pick = (name: string) => sheepObj.getObjectByName(name) ?? null;
    return [
      { leg: pick("Leg_FL"), hoof: pick("Hoof_FL"), side: 1 },
      { leg: pick("Leg_BR"), hoof: pick("Hoof_BR"), side: 1 },
      { leg: pick("Leg_FR"), hoof: pick("Hoof_FR"), side: -1 },
      { leg: pick("Leg_BL"), hoof: pick("Hoof_BL"), side: -1 },
    ].map((entry) => ({
      ...entry,
      baseLegX: entry.leg ? entry.leg.position.x : 0,
      baseHoofX: entry.hoof ? entry.hoof.position.x : 0,
    }));
  }, [sheepObj]);

  useFrame((_, rawDelta) => {
    if (!animate || !ref.current) return;
    const dt = Math.min(rawDelta, 0.05);
    grazeClock.current += dt;
    // Periodically pause smoothly to graze, then resume from the exact same spot!
    const wantGraze = Math.sin(grazeClock.current * 0.72) > 0.58;
    speedBlend.current = THREE.MathUtils.lerp(speedBlend.current, wantGraze ? 0 : 1, Math.min(1, dt * 4));
    walkAngle.current += dt * 0.42 * speedBlend.current;

    const a = walkAngle.current;
    const x = origin[0] + Math.cos(a) * radius;
    const z = origin[2] + Math.sin(a) * radius * 0.72;
    const dx = -Math.sin(a) * radius;
    const dz = Math.cos(a) * radius * 0.72;

    const bob = Math.abs(Math.sin(a * 8)) * 0.014 * speedBlend.current;
    ref.current.position.set(x, origin[1] + bob, z);
    ref.current.rotation.y = Math.atan2(dx, dz) - Math.PI / 2;

    // Gentle dipping tilt when grazing
    ref.current.rotation.z = THREE.MathUtils.lerp(
      ref.current.rotation.z,
      wantGraze ? -0.15 : 0,
      Math.min(1, dt * 5)
    );

    // Continuous diagonal leg gait scaled by speedBlend (zero snapping!)
    const stride = Math.sin(a * 16) * speedBlend.current;
    for (const entry of legs) {
      const swing = stride * 0.28 * entry.side;
      if (entry.leg) {
        entry.leg.rotation.z = swing;
        entry.leg.position.x = entry.baseLegX + stride * 0.045 * entry.side;
      }
      if (entry.hoof) {
        entry.hoof.position.x = entry.baseHoofX + stride * 0.08 * entry.side;
      }
    }
  });

  return (
    <group ref={ref} position={origin} scale={0.36}>
      <primitive object={sheepObj} />
    </group>
  );
}

function AnimatedWindmill({
  position,
  rotationY = 0,
  animate = true,
}: {
  position: [number, number, number];
  rotationY?: number;
  animate?: boolean;
}) {
  const obj = useClonedModel(MODEL_PATHS.windmill);
  const bladesRef = useRef<THREE.Object3D | null>(null);

  useMemo(() => {
    bladesRef.current = obj.getObjectByName("Windmill_Blades") ?? null;
  }, [obj]);

  useFrame((_, delta) => {
    if (!animate || !bladesRef.current) return;
    bladesRef.current.rotation.z += delta * 0.85;
  });

  return (
    <primitive
      object={obj}
      position={position}
      rotation={[0, rotationY, 0]}
      scale={0.46}
    />
  );
}

function HexDecor({ tile, animate }: { tile: HexTile; animate: boolean }) {
  const seed = tile.coord.q * 17 + tile.coord.r * 31;

  if (tile.biome === "forest") {
    return (
      <group>
        <PlacedModel url={MODEL_PATHS.pineTree} position={[-0.64, 0, -0.40]} scale={0.48} rotation={[0, seed * 0.4, 0]} />
        <PlacedModel url={MODEL_PATHS.pineTree} position={[0.48, 0, -0.50]} scale={0.56} rotation={[0, seed * 0.7, 0]} />
        <PlacedModel url={MODEL_PATHS.pineTree} position={[-0.12, 0, 0.40]} scale={0.52} rotation={[0, seed * 0.2, 0]} />
        <PlacedModel url={MODEL_PATHS.pineTree} position={[0.72, 0, 0.34]} scale={0.40} rotation={[0, seed * 0.9, 0]} />
        <PlacedModel url={MODEL_PATHS.pineTree} position={[-0.78, 0, 0.38]} scale={0.38} rotation={[0, seed * 1.1, 0]} />
      </group>
    );
  }

  if (tile.biome === "wheat") {
    return (
      <group>
        <PlacedModel url={MODEL_PATHS.wheatPatch} position={[-0.44, 0, 0.24]} scale={0.60} rotation={[0, 0.2, 0]} />
        <PlacedModel url={MODEL_PATHS.wheatPatch} position={[0.48, 0, 0.34]} scale={0.54} rotation={[0, -0.5, 0]} />
        <AnimatedWindmill position={[0.04, 0, -0.46]} rotationY={0.4} animate={animate} />
      </group>
    );
  }

  if (tile.biome === "pasture") {
    return (
      <group>
        <PlacedModel url={MODEL_PATHS.fence} position={[-0.64, 0, -0.62]} scale={0.40} rotation={[0, 0.55, 0]} />
        <PlacedModel url={MODEL_PATHS.fence} position={[0.64, 0, -0.58]} scale={0.40} rotation={[0, -0.55, 0]} />
        <GrazingSheep origin={[0.06, 0, 0.06]} phase={seed * 0.2} radius={0.38} animate={animate} />
        <GrazingSheep origin={[-0.18, 0, 0.30]} phase={seed * 0.2 + 2.4} radius={0.32} animate={animate} />
      </group>
    );
  }

  if (tile.biome === "clay") {
    return (
      <group>
        <PlacedModel url={MODEL_PATHS.clayQuarry} position={[0, 0, 0]} scale={0.96} rotation={[0, seed * 0.4, 0]} />
      </group>
    );
  }

  if (tile.biome === "mountain") {
    return (
      <group>
        <mesh position={[-0.14, 0.75, -0.32]} castShadow receiveShadow>
          <coneGeometry args={[0.94, 1.50, 6]} />
          <meshStandardMaterial color="#737270" roughness={0.94} flatShading />
        </mesh>
        <mesh position={[-0.14, 1.26, -0.32]} castShadow>
          <coneGeometry args={[0.34, 0.50, 6]} />
          <meshStandardMaterial color="#f2efe8" roughness={0.85} flatShading />
        </mesh>
        <PlacedModel url={MODEL_PATHS.rockB} position={[-0.66, 0, 0.58]} scale={0.44} />
        <PlacedModel url={MODEL_PATHS.forge} position={[0.58, 0, 0.48]} scale={0.34} rotation={[0, -0.5, 0]} />
      </group>
    );
  }

  return (
    <group>
      <PlacedModel url={MODEL_PATHS.rockC} position={[-0.74, 0, -0.50]} scale={0.52} />
      <PlacedModel url={MODEL_PATHS.rockC} position={[0.76, 0, 0.48]} scale={0.42} rotation={[0, 1.4, 0]} />
    </group>
  );
}

export function HexTileMesh({ tile, animate }: { tile: HexTile; animate: boolean }) {
  const [wx, wz] = axialToWorld(tile.coord);
  const colors = BIOME_COLORS[tile.biome];

  return (
    <group position={[wx, 0, wz]}>
      <mesh position={[0, HEX_HEIGHT * 0.32, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[HEX_RADIUS * 1.005, HEX_RADIUS * 1.03, HEX_HEIGHT * 0.7, 6]} />
        <meshStandardMaterial color={colors.rim} roughness={0.92} flatShading side={THREE.FrontSide} />
      </mesh>
      <mesh position={[0, HEX_HEIGHT * 0.72, 0]} receiveShadow>
        <cylinderGeometry args={[HEX_RADIUS * 0.91, HEX_RADIUS * 0.94, HEX_HEIGHT * 0.24, 6]} />
        <meshStandardMaterial color={colors.top} roughness={0.9} flatShading side={THREE.FrontSide} />
      </mesh>
      <group position={[0, HEX_HEIGHT * 0.84, 0]}>
        <HexDecor tile={tile} animate={animate} />
      </group>
    </group>
  );
}

const PORT_LABELS: Record<HarborPort["kind"], string> = {
  generic: "3:1",
  wood: "MAD",
  wheat: "TRI",
  sheep: "OVE",
  clay: "ARC",
  ore: "MIN",
};

const _portTexCache = new Map<string, THREE.CanvasTexture>();

function getPortBadgeTexture(kind: HarborPort["kind"], ratio: 2 | 3): THREE.CanvasTexture {
  const key = `${kind}:${ratio}`;
  if (_portTexCache.has(key)) return _portTexCache.get(key)!;

  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const accent = PORT_COLORS[kind];

  // Parchment shield disk with resource-colored thick rim
  ctx.fillStyle = "#f4ead2";
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2 - 7, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineWidth = 13;
  ctx.strokeStyle = kind === "generic" ? "#5c402b" : accent;
  ctx.stroke();

  // Inner brass ring
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = "rgba(197, 155, 71, 0.75)";
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2 - 15, 0, Math.PI * 2);
  ctx.stroke();

  // Ratio (2:1 or 3:1)
  ctx.fillStyle = "#2b2118";
  ctx.font = "bold 46px Roboto, Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`${ratio}:1`, size / 2, kind === "generic" ? size / 2 + 2 : size / 2 - 12);

  // Resource short code below ratio for 2:1 specialized ports
  if (kind !== "generic") {
    ctx.fillStyle = accent;
    ctx.font = "bold 24px Roboto, Arial, sans-serif";
    ctx.fillText(PORT_LABELS[kind], size / 2, size / 2 + 28);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  _portTexCache.set(key, tex);
  return tex;
}

export function HarborDock({ port }: { port: HarborPort }) {
  const [lx, lz] = axialToWorld(port.landCoord);
  const dir = EDGE_DIRECTIONS[port.edgeIndex];
  const [dx, dz] = axialToWorld(dir, 1.0);
  const len = Math.hypot(dx, dz) || 1;
  const nx = dx / len;
  const nz = dz / len;
  const dist = HEX_RADIUS * 1.06;
  const yaw = Math.atan2(nx, nz);
  const badgeTex = useMemo(
    () => getPortBadgeTexture(port.kind, port.ratio),
    [port.kind, port.ratio]
  );

  const dockX = lx + nx * dist;
  const dockZ = lz + nz * dist;
  const postWorldX = dockX + nx * 0.56;
  const postWorldZ = dockZ + nz * 0.56;

  return (
    <group>
      <group position={[dockX, -0.22, dockZ]} rotation={[0, yaw, 0]}>
        <PlacedModel url={MODEL_PATHS.dock} scale={0.58} />
        <mesh position={[0, 0.42, 0.56]} castShadow>
          <cylinderGeometry args={[0.045, 0.055, 0.56, 6]} />
          <meshStandardMaterial color="#5c402b" roughness={0.9} flatShading />
        </mesh>
      </group>
      {/* Unrotated world-space medallion so all 9 port badges read upright in the exact same orientation */}
      <mesh position={[postWorldX, 0.50, postWorldZ]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={11}>
        <circleGeometry args={[0.42, 20]} />
        <meshBasicMaterial map={badgeTex} depthTest={false} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}
