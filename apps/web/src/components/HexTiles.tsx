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

  useFrame(({ clock }) => {
    if (!animate || !ref.current) return;
    const t = clock.getElapsedTime() * 0.45 + phase;
    const x = origin[0] + Math.cos(t) * radius;
    const z = origin[2] + Math.sin(t) * radius * 0.72;
    const dx = -Math.sin(t) * radius;
    const dz = Math.cos(t) * radius * 0.72;
    ref.current.position.set(x, origin[1] + Math.abs(Math.sin(t * 6)) * 0.015, z);
    ref.current.rotation.y = Math.atan2(dx, dz) - Math.PI / 2;
    // Periodic gentle grazing dip
    const graze = Math.sin(t * 2.2) > 0.55 ? 0.14 : 0;
    ref.current.rotation.z = THREE.MathUtils.lerp(ref.current.rotation.z, -graze, 0.1);
  });

  return (
    <group ref={ref} position={origin} scale={0.34}>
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
      scale={0.44}
    />
  );
}

function ForgeSmoke({
  position,
  animate = true,
}: {
  position: [number, number, number];
  animate?: boolean;
}) {
  const puffs = useRef<Array<THREE.Mesh | null>>([]);
  useFrame(({ clock }) => {
    if (!animate) return;
    const t = clock.getElapsedTime();
    puffs.current.forEach((m, i) => {
      if (!m) return;
      const cycle = ((t * 0.45 + i * 0.33) % 1);
      m.position.set(
        position[0] + Math.sin(t + i) * 0.06,
        position[1] + cycle * 1.15,
        position[2] + cycle * 0.18
      );
      const s = 0.06 + cycle * 0.13;
      m.scale.setScalar(s);
    });
  });

  return (
    <group>
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          ref={(el) => {
            puffs.current[i] = el;
          }}
          position={[position[0], position[1] + i * 0.3, position[2]]}
        >
          <icosahedronGeometry args={[1, 0]} />
          <meshStandardMaterial color="#e5e7eb" transparent opacity={0.62} flatShading />
        </mesh>
      ))}
    </group>
  );
}

function HexDecor({ tile, animate }: { tile: HexTile; animate: boolean }) {
  const seed = tile.coord.q * 17 + tile.coord.r * 31;

  if (tile.biome === "forest") {
    return (
      <group>
        <PlacedModel url={MODEL_PATHS.pineTree} position={[-0.55, 0, -0.35]} scale={0.46} rotation={[0, seed * 0.4, 0]} />
        <PlacedModel url={MODEL_PATHS.pineTree} position={[0.42, 0, -0.45]} scale={0.54} rotation={[0, seed * 0.7, 0]} />
        <PlacedModel url={MODEL_PATHS.pineTree} position={[-0.12, 0, 0.35]} scale={0.50} rotation={[0, seed * 0.2, 0]} />
        <PlacedModel url={MODEL_PATHS.pineTree} position={[0.62, 0, 0.28]} scale={0.38} rotation={[0, seed * 0.9, 0]} />
        <PlacedModel url={MODEL_PATHS.pineTree} position={[-0.68, 0, 0.34]} scale={0.36} rotation={[0, seed * 1.1, 0]} />
      </group>
    );
  }

  if (tile.biome === "wheat") {
    return (
      <group>
        <PlacedModel url={MODEL_PATHS.wheatPatch} position={[-0.38, 0, 0.22]} scale={0.56} rotation={[0, 0.2, 0]} />
        <PlacedModel url={MODEL_PATHS.wheatPatch} position={[0.42, 0, 0.30]} scale={0.52} rotation={[0, -0.5, 0]} />
        <AnimatedWindmill position={[0.04, 0, -0.38]} rotationY={0.4} animate={animate} />
      </group>
    );
  }

  if (tile.biome === "pasture") {
    return (
      <group>
        <PlacedModel url={MODEL_PATHS.fence} position={[-0.55, 0, -0.55]} scale={0.38} rotation={[0, 0.55, 0]} />
        <PlacedModel url={MODEL_PATHS.fence} position={[0.55, 0, -0.52]} scale={0.38} rotation={[0, -0.55, 0]} />
        <GrazingSheep origin={[0.05, 0, 0.05]} phase={seed * 0.2} radius={0.34} animate={animate} />
        <GrazingSheep origin={[-0.15, 0, 0.25]} phase={seed * 0.2 + 2.4} radius={0.28} animate={animate} />
      </group>
    );
  }

  if (tile.biome === "clay") {
    return (
      <group>
        {/* Terracotta mound */}
        <mesh position={[-0.18, 0.16, -0.15]} castShadow receiveShadow>
          <coneGeometry args={[0.72, 0.42, 6]} />
          <meshStandardMaterial color="#b45934" roughness={0.92} flatShading />
        </mesh>
        <PlacedModel url={MODEL_PATHS.rock} position={[0.46, 0, 0.36]} scale={0.36} rotation={[0, seed, 0]} />
        <PlacedModel url={MODEL_PATHS.fence} position={[-0.44, 0, 0.56]} scale={0.30} rotation={[0, 0.2, 0]} />
      </group>
    );
  }

  if (tile.biome === "mountain") {
    return (
      <group>
        {/* Low-poly mountain peak + snow cap */}
        <mesh position={[-0.12, 0.72, -0.12]} castShadow receiveShadow>
          <coneGeometry args={[1.02, 1.44, 6]} />
          <meshStandardMaterial color="#737270" roughness={0.94} flatShading />
        </mesh>
        <mesh position={[-0.12, 1.21, -0.12]} castShadow>
          <coneGeometry args={[0.36, 0.50, 6]} />
          <meshStandardMaterial color="#f2efe8" roughness={0.85} flatShading />
        </mesh>
        <PlacedModel url={MODEL_PATHS.rock} position={[-0.58, 0, 0.52]} scale={0.36} />
        <PlacedModel url={MODEL_PATHS.forge} position={[0.50, 0, 0.42]} scale={0.32} rotation={[0, -0.5, 0]} />
        <ForgeSmoke position={[0.56, 0.58, 0.46]} animate={animate} />
      </group>
    );
  }

  // Desert hex with robber + small rocky spires
  return (
    <group>
      <PlacedModel url={MODEL_PATHS.rock} position={[-0.64, 0, -0.44]} scale={0.34} />
      <PlacedModel url={MODEL_PATHS.rock} position={[0.66, 0, 0.42]} scale={0.28} rotation={[0, 1.2, 0]} />
      {tile.hasRobber && (
        <PlacedModel url={MODEL_PATHS.robber} position={[0, 0, 0]} scale={0.62} rotation={[0, 0.25, 0]} />
      )}
    </group>
  );
}

export function HexTileMesh({ tile, animate }: { tile: HexTile; animate: boolean }) {
  const [wx, wz] = axialToWorld(tile.coord);
  const colors = BIOME_COLORS[tile.biome];

  return (
    <group position={[wx, 0, wz]}>
      {/* Warm sandy outer bevel rim */}
      <mesh position={[0, HEX_HEIGHT * 0.32, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[HEX_RADIUS * 0.99, HEX_RADIUS * 1.03, HEX_HEIGHT * 0.7, 6]} />
        <meshStandardMaterial color={colors.rim} roughness={0.92} flatShading />
      </mesh>
      {/* Inner biome top plate */}
      <mesh position={[0, HEX_HEIGHT * 0.72, 0]} receiveShadow>
        <cylinderGeometry args={[HEX_RADIUS * 0.91, HEX_RADIUS * 0.94, HEX_HEIGHT * 0.24, 6]} />
        <meshStandardMaterial color={colors.top} roughness={0.9} flatShading />
      </mesh>
      {/* Props resting cleanly on top surface */}
      <group position={[0, HEX_HEIGHT * 0.84, 0]}>
        <HexDecor tile={tile} animate={animate} />
      </group>
    </group>
  );
}

export function HarborDock({ port }: { port: HarborPort }) {
  const [lx, lz] = axialToWorld(port.landCoord);
  const dir = EDGE_DIRECTIONS[port.edgeIndex];
  const [dx, dz] = axialToWorld(dir, 1.0);
  const len = Math.hypot(dx, dz) || 1;
  const nx = dx / len;
  const nz = dz / len;
  const dist = HEX_RADIUS * 1.08;
  const yaw = Math.atan2(nx, nz);

  return (
    <group position={[lx + nx * dist, -0.22, lz + nz * dist]} rotation={[0, yaw, 0]}>
      <PlacedModel url={MODEL_PATHS.dock} scale={0.56} />
      {/* Tiny buoy/beacon matching port resource color */}
      <mesh position={[0.42, 0.36, 0.42]}>
        <sphereGeometry args={[0.12, 8, 6]} />
        <meshStandardMaterial color={PORT_COLORS[port.kind]} roughness={0.6} flatShading />
      </mesh>
    </group>
  );
}
