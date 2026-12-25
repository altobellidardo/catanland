import { memo, useMemo, useRef } from "react";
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
import {
  InstancedModelBatch,
  type InstanceTransform,
  PlacedModel,
  useClonedModel,
} from "./ModelHelpers";

/* Geometrías y materiales compartidos para evitar duplicados en GPU */
const _hexRimGeo = new THREE.CylinderGeometry(
  HEX_RADIUS * 1.005,
  HEX_RADIUS * 1.03,
  HEX_HEIGHT * 0.7,
  6,
);
const _hexTopGeo = new THREE.CylinderGeometry(
  HEX_RADIUS * 0.91,
  HEX_RADIUS * 0.94,
  HEX_HEIGHT * 0.24,
  6,
);
const _mountainConeGeo = new THREE.ConeGeometry(0.94, 1.5, 6);
const _mountainSnowGeo = new THREE.ConeGeometry(0.34, 0.5, 6);
const _dockPostGeo = new THREE.CylinderGeometry(0.045, 0.055, 0.56, 6);
const _portBadgeGeo = new THREE.CircleGeometry(0.42, 20);
const _smokeGeo = new THREE.IcosahedronGeometry(0.08, 0);

const _mountainMat = new THREE.MeshStandardMaterial({
  color: "#737270",
  roughness: 0.94,
  flatShading: true,
});
const _snowMat = new THREE.MeshStandardMaterial({
  color: "#f2efe8",
  roughness: 0.85,
  flatShading: true,
});
const _dockPostMat = new THREE.MeshStandardMaterial({
  color: "#5c402b",
  roughness: 0.9,
  flatShading: true,
});
const _smokeMat = new THREE.MeshStandardMaterial({
  color: "#d8d4cc",
  roughness: 1,
  transparent: true,
  opacity: 0.52,
  depthWrite: false,
});

/** Subtle looping chimney smoke puffs (used on mountain forges and cities). */
export const ChimneySmoke = memo(function ChimneySmoke({
  position,
  animate = true,
  phaseOffset = 0,
}: {
  position: [number, number, number];
  animate?: boolean;
  phaseOffset?: number;
}) {
  const puffs = useRef<Array<THREE.Mesh | null>>([]);

  useFrame(({ clock }) => {
    if (!animate) return;
    const t = clock.getElapsedTime() * 0.42 + phaseOffset;
    for (let i = 0; i < 3; i++) {
      const m = puffs.current[i];
      if (!m) continue;
      const p = (t + i / 3) % 1;
      m.position.set(
        Math.sin(p * Math.PI * 2 + i) * 0.06,
        p * 0.72,
        Math.cos(p * Math.PI * 2 + i) * 0.05,
      );
      const s = 0.45 + Math.sin(p * Math.PI) * 0.95;
      m.scale.setScalar(s);
    }
  });

  return (
    <group position={position}>
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          ref={(el) => {
            puffs.current[i] = el;
          }}
          geometry={_smokeGeo}
          material={_smokeMat}
        />
      ))}
    </group>
  );
});

const _biomeMats = new Map<
  HexTile["biome"],
  { rim: THREE.MeshStandardMaterial; top: THREE.MeshStandardMaterial }
>();
function getBiomeMaterials(biome: HexTile["biome"]) {
  let pair = _biomeMats.get(biome);
  if (!pair) {
    const colors = BIOME_COLORS[biome];
    pair = {
      rim: new THREE.MeshStandardMaterial({
        color: colors.rim,
        roughness: 0.92,
        flatShading: true,
        side: THREE.FrontSide,
      }),
      top: new THREE.MeshStandardMaterial({
        color: colors.top,
        roughness: 0.9,
        flatShading: true,
        side: THREE.FrontSide,
      }),
    };
    _biomeMats.set(biome, pair);
  }
  return pair;
}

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
    speedBlend.current = THREE.MathUtils.lerp(
      speedBlend.current,
      wantGraze ? 0 : 1,
      Math.min(1, dt * 4),
    );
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
      Math.min(1, dt * 5),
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
    /* Pine trees are rendered via GPU InstancedModelBatch in InstancedBoardDecor */
    return null;
  }

  if (tile.biome === "wheat") {
    return (
      <group>
        <PlacedModel
          url={MODEL_PATHS.wheatPatch}
          position={[-0.44, 0, 0.24]}
          scale={0.6}
          rotation={[0, 0.2, 0]}
        />
        <PlacedModel
          url={MODEL_PATHS.wheatPatch}
          position={[0.48, 0, 0.34]}
          scale={0.54}
          rotation={[0, -0.5, 0]}
        />
        <AnimatedWindmill
          position={[0.04, 0, -0.46]}
          rotationY={0.4}
          animate={animate}
        />
      </group>
    );
  }

  if (tile.biome === "pasture") {
    /* Fences are rendered via GPU InstancedModelBatch in InstancedBoardDecor */
    return (
      <group>
        <GrazingSheep
          origin={[0.06, 0, 0.06]}
          phase={seed * 0.2}
          radius={0.38}
          animate={animate}
        />
        <GrazingSheep
          origin={[-0.18, 0, 0.3]}
          phase={seed * 0.2 + 2.4}
          radius={0.32}
          animate={animate}
        />
      </group>
    );
  }

  if (tile.biome === "clay") {
    return (
      <group>
        <PlacedModel
          url={MODEL_PATHS.clayQuarry}
          position={[0, 0, 0]}
          scale={0.96}
          rotation={[0, seed * 0.4, 0]}
        />
      </group>
    );
  }

  if (tile.biome === "mountain") {
    return (
      <group>
        <mesh
          position={[-0.14, 0.75, -0.32]}
          geometry={_mountainConeGeo}
          material={_mountainMat}
          castShadow
          receiveShadow
        />
        <mesh
          position={[-0.14, 1.26, -0.32]}
          geometry={_mountainSnowGeo}
          material={_snowMat}
          castShadow
        />
        <PlacedModel
          url={MODEL_PATHS.rockB}
          position={[-0.66, 0, 0.58]}
          scale={0.44}
        />
        <PlacedModel
          url={MODEL_PATHS.forge}
          position={[0.58, 0, 0.48]}
          scale={0.34}
          rotation={[0, -0.5, 0]}
        />
        <ChimneySmoke
          position={[0.58, 0.58, 0.48]}
          animate={animate}
          phaseOffset={seed * 0.13}
        />
      </group>
    );
  }

  return (
    <group>
      <PlacedModel
        url={MODEL_PATHS.rockC}
        position={[-0.74, 0, -0.5]}
        scale={0.52}
      />
      <PlacedModel
        url={MODEL_PATHS.rockC}
        position={[0.76, 0, 0.48]}
        scale={0.42}
        rotation={[0, 1.4, 0]}
      />
    </group>
  );
}

export const HexTileMesh = memo(function HexTileMesh({
  tile,
  animate,
}: {
  tile: HexTile;
  animate: boolean;
}) {
  const [wx, wz] = axialToWorld(tile.coord);
  const mats = getBiomeMaterials(tile.biome);

  return (
    <group position={[wx, 0, wz]}>
      <mesh
        position={[0, HEX_HEIGHT * 0.32, 0]}
        geometry={_hexRimGeo}
        material={mats.rim}
        castShadow
        receiveShadow
      />
      <mesh
        position={[0, HEX_HEIGHT * 0.72, 0]}
        geometry={_hexTopGeo}
        material={mats.top}
        receiveShadow
      />
      <group position={[0, HEX_HEIGHT * 0.84, 0]}>
        <HexDecor tile={tile} animate={animate} />
      </group>
    </group>
  );
});

/** Batches all pine trees (20+) and pasture fences (8+) into GPU InstancedMeshes. */
export const InstancedBoardDecor = memo(function InstancedBoardDecor({
  hexes,
}: {
  hexes: HexTile[];
}) {
  const { pineTransforms, fenceTransforms } = useMemo(() => {
    const pines: InstanceTransform[] = [];
    const fences: InstanceTransform[] = [];
    const baseY = HEX_HEIGHT * 0.84;

    for (const tile of hexes) {
      const [wx, wz] = axialToWorld(tile.coord);
      const seed = tile.coord.q * 17 + tile.coord.r * 31;

      if (tile.biome === "forest") {
        pines.push(
          {
            position: [wx - 0.64, baseY, wz - 0.4],
            scale: 0.48,
            rotationY: seed * 0.4,
          },
          {
            position: [wx + 0.48, baseY, wz - 0.5],
            scale: 0.56,
            rotationY: seed * 0.7,
          },
          {
            position: [wx - 0.12, baseY, wz + 0.4],
            scale: 0.52,
            rotationY: seed * 0.2,
          },
          {
            position: [wx + 0.72, baseY, wz + 0.34],
            scale: 0.4,
            rotationY: seed * 0.9,
          },
          {
            position: [wx - 0.78, baseY, wz + 0.38],
            scale: 0.38,
            rotationY: seed * 1.1,
          },
        );
      } else if (tile.biome === "pasture") {
        fences.push(
          {
            position: [wx - 0.64, baseY, wz - 0.62],
            scale: 0.4,
            rotationY: 0.55,
          },
          {
            position: [wx + 0.64, baseY, wz - 0.58],
            scale: 0.4,
            rotationY: -0.55,
          },
        );
      }
    }

    return { pineTransforms: pines, fenceTransforms: fences };
  }, [hexes]);

  return (
    <group>
      <InstancedModelBatch
        url={MODEL_PATHS.pineTree}
        transforms={pineTransforms}
      />
      <InstancedModelBatch
        url={MODEL_PATHS.fence}
        transforms={fenceTransforms}
      />
    </group>
  );
});

const _portTexCache = new Map<string, THREE.CanvasTexture>();

function getPortBadgeTexture(
  kind: HarborPort["kind"],
  ratio: 2 | 3,
): THREE.CanvasTexture {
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
  ctx.fillText(
    `${ratio}:1`,
    size / 2,
    kind === "generic" ? size / 2 + 2 : size / 2 - 20,
  );

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;

  // Draw the illustrated resource icon right underneath 2:1 for specialized ports
  if (kind !== "generic") {
    const img = new Image();
    img.src = `/ui/icons/${kind}.webp`;
    img.onload = () => {
      ctx.drawImage(img, size / 2 - 26, size / 2 + 2, 52, 52);
      tex.needsUpdate = true;
    };
  }

  _portTexCache.set(key, tex);
  return tex;
}

export const HarborDock = memo(function HarborDock({
  port,
}: {
  port: HarborPort;
}) {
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
    [port.kind, port.ratio],
  );

  const dockX = lx + nx * dist;
  const dockZ = lz + nz * dist;
  const postWorldX = dockX + nx * 0.56;
  const postWorldZ = dockZ + nz * 0.56;

  return (
    <group>
      <group position={[dockX, -0.22, dockZ]} rotation={[0, yaw, 0]}>
        <PlacedModel url={MODEL_PATHS.dock} scale={0.58} />
        <mesh
          position={[0, 0.42, 0.56]}
          geometry={_dockPostGeo}
          material={_dockPostMat}
          castShadow
        />
      </group>
      {/* Unrotated world-space medallion so all 9 port badges read upright in the exact same orientation */}
      <mesh
        position={[postWorldX, 0.5, postWorldZ]}
        rotation={[-Math.PI / 2, 0, 0]}
        geometry={_portBadgeGeo}
        renderOrder={11}
      >
        <meshBasicMaterial
          map={badgeTex}
          depthTest={false}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
});
