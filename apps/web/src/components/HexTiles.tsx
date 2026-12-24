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

function ForgeSmoke({
  position,
  animate = true,
}: {
  position: [number, number, number];
  animate?: boolean;
}) {
  const puffs = useRef<Array<THREE.Mesh | null>>([]);
  const mats = useRef<Array<THREE.MeshBasicMaterial | null>>([]);

  useFrame(({ clock }) => {
    if (!animate) return;
    const t = clock.getElapsedTime();
    puffs.current.forEach((m, i) => {
      if (!m) return;
      const cycle = (t * 0.34 + i * 0.25) % 1;
      m.position.set(
        position[0] + Math.sin(t * 0.8 + i * 1.4) * 0.05 + cycle * 0.14,
        position[1] + cycle * 0.92,
        position[2] + cycle * 0.12
      );
      const s = 0.045 + cycle * 0.105;
      m.scale.setScalar(s);
      const mat = mats.current[i];
      if (mat) {
        mat.opacity = Math.sin(cycle * Math.PI) * 0.34;
      }
    });
  });

  return (
    <group>
      {[0, 1, 2, 3].map((i) => (
        <mesh
          key={i}
          ref={(el) => {
            puffs.current[i] = el;
          }}
          position={[position[0], position[1] + i * 0.2, position[2]]}
        >
          <sphereGeometry args={[1, 6, 5]} />
          <meshBasicMaterial
            ref={(el) => {
              mats.current[i] = el;
            }}
            color="#f5f3ee"
            transparent
            opacity={0.28}
            depthWrite={false}
          />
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
        <mesh position={[-0.14, 0.78, -0.14]} castShadow receiveShadow>
          <coneGeometry args={[1.12, 1.56, 6]} />
          <meshStandardMaterial color="#737270" roughness={0.94} flatShading />
        </mesh>
        <mesh position={[-0.14, 1.31, -0.14]} castShadow>
          <coneGeometry args={[0.40, 0.54, 6]} />
          <meshStandardMaterial color="#f2efe8" roughness={0.85} flatShading />
        </mesh>
        <PlacedModel url={MODEL_PATHS.rockB} position={[-0.66, 0, 0.58]} scale={0.44} />
        <PlacedModel url={MODEL_PATHS.forge} position={[0.58, 0, 0.48]} scale={0.34} rotation={[0, -0.5, 0]} />
        <ForgeSmoke position={[0.64, 0.64, 0.52]} animate={animate} />
      </group>
    );
  }

  return (
    <group>
      <PlacedModel url={MODEL_PATHS.rockC} position={[-0.74, 0, -0.50]} scale={0.52} />
      <PlacedModel url={MODEL_PATHS.rockC} position={[0.76, 0, 0.48]} scale={0.42} rotation={[0, 1.4, 0]} />
      {tile.hasRobber && (
        <PlacedModel
          url={MODEL_PATHS.robber}
          position={[0, 0, 0]}
          scale={0.44}
          rotation={[0, 0.25, 0]}
          doubleSidedMats={["Robber_Cloak"]}
        />
      )}
    </group>
  );
}

export function HexTileMesh({ tile, animate }: { tile: HexTile; animate: boolean }) {
  const [wx, wz] = axialToWorld(tile.coord);
  const colors = BIOME_COLORS[tile.biome];

  return (
    <group position={[wx, 0, wz]}>
      <mesh position={[0, HEX_HEIGHT * 0.32, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[HEX_RADIUS * 0.99, HEX_RADIUS * 1.03, HEX_HEIGHT * 0.7, 6]} />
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

export function HarborDock({ port }: { port: HarborPort }) {
  const [lx, lz] = axialToWorld(port.landCoord);
  const dir = EDGE_DIRECTIONS[port.edgeIndex];
  const [dx, dz] = axialToWorld(dir, 1.0);
  const len = Math.hypot(dx, dz) || 1;
  const nx = dx / len;
  const nz = dz / len;
  const dist = HEX_RADIUS * 1.06;
  const yaw = Math.atan2(nx, nz);

  return (
    <group position={[lx + nx * dist, -0.22, lz + nz * dist]} rotation={[0, yaw, 0]}>
      <PlacedModel url={MODEL_PATHS.dock} scale={0.58} />
      <mesh position={[0.42, 0.36, 0.42]}>
        <sphereGeometry args={[0.12, 8, 6]} />
        <meshStandardMaterial color={PORT_COLORS[port.kind]} roughness={0.6} flatShading />
      </mesh>
    </group>
  );
}
