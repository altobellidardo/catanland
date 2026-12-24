import { type ComponentRef, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { createClassicBoard } from "@catan/game-core";
import {
  HEX_HEIGHT,
  MODEL_PATHS,
  PLAYER_COLORS,
  getHexEdgeTransform,
  getHexVertexWorld,
} from "@catan/shared";
import { Ocean } from "./Ocean";
import { HarborDock, HexTileMesh } from "./HexTiles";
import { PlacedModel, useMergedModel } from "./ModelHelpers";

const _topDownPos = new THREE.Vector3(0, 19.5, 0.01);
const _origin = new THREE.Vector3(0, 0, 0);

export interface PerfSnapshot {
  fps: number;
  frameMs: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
}

function SailingShip({
  radius,
  speed,
  phase,
  playerHex,
  animate,
}: {
  radius: number;
  speed: number;
  phase: number;
  playerHex: string;
  animate: boolean;
}) {
  const ref = useRef<THREE.Group>(null);
  const shipObj = useMergedModel(MODEL_PATHS.ship, playerHex, [
    "Sail_Cream",
    "PlayerColor",
    "Wood_Hull",
  ]);

  useFrame(({ clock }) => {
    if (!ref.current) return;
    const rawTime = animate ? clock.getElapsedTime() : 0;
    const t = rawTime * speed + phase;
    // Gentle lateral wave sway perpendicular to orbit path
    const surge = animate ? Math.sin(rawTime * 1.15 + phase) * 0.14 : 0;
    const r = radius + surge;
    const x = Math.cos(t) * r;
    const z = Math.sin(t) * r;
    const vx = -Math.sin(t) * speed;
    const vz = Math.cos(t) * speed;
    const bob = animate ? Math.sin(rawTime * 1.9 + phase) * 0.022 : 0;
    // Keel stays submerged below ocean (-0.20) while deck stays above max wave crest (-0.138)
    ref.current.position.set(x, -0.22 + bob, z);
    // Bow exports along -Z in glTF, +Math.PI aligns bow forward with velocity
    ref.current.rotation.y = Math.atan2(vx, vz) + Math.PI;
    // Roll & pitch rocking from ocean waves
    ref.current.rotation.z = animate ? Math.sin(rawTime * 1.6 + phase) * 0.055 : 0;
    ref.current.rotation.x = animate ? Math.cos(rawTime * 1.3 + phase) * 0.03 : 0;
  });

  return (
    <group ref={ref} scale={0.60}>
      <primitive object={shipObj} />
    </group>
  );
}

function PerfReporter({ onPerf }: { onPerf?: (snap: PerfSnapshot) => void }) {
  const { gl } = useThree();
  const accum = useRef({ frames: 0, elapsed: 0 });

  useFrame((_, delta) => {
    if (!onPerf) return;
    accum.current.frames += 1;
    accum.current.elapsed += delta;
    if (accum.current.elapsed >= 0.5) {
      const fps = Math.round(accum.current.frames / accum.current.elapsed);
      const frameMs = Number(((accum.current.elapsed / accum.current.frames) * 1000).toFixed(1));
      onPerf({
        fps,
        frameMs,
        drawCalls: gl.info.render.calls,
        triangles: gl.info.render.triangles,
        geometries: gl.info.memory.geometries,
        textures: gl.info.memory.textures,
      });
      accum.current.frames = 0;
      accum.current.elapsed = 0;
    }
  });

  return null;
}

export function IslandScene({
  animate,
  topDown,
  shadows,
  onPerf,
}: {
  animate: boolean;
  topDown: boolean;
  shadows: boolean;
  onPerf?: (snap: PerfSnapshot) => void;
}) {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);
  const board = useMemo(() => createClassicBoard(), []);

  const surfaceY = HEX_HEIGHT * 0.84;
  const redRoadEdge = useMemo(() => getHexEdgeTransform({ q: 0, r: 0 }, 5), []);
  const blueRoadEdge = useMemo(() => getHexEdgeTransform({ q: 0, r: 0 }, 2), []);
  const redSettlementPos = useMemo(() => getHexVertexWorld({ q: 0, r: 0 }, 1), []);
  const blueCityPos = useMemo(() => getHexVertexWorld({ q: 0, r: 0 }, 4), []);

  useFrame(({ camera }) => {
    if (topDown && controlsRef.current) {
      camera.position.lerp(_topDownPos, 0.08);
      controlsRef.current.target.lerp(_origin, 0.1);
      controlsRef.current.update();
    }
  });

  return (
    <>
      <color attach="background" args={["#223b4c"]} />
      <fog attach="fog" args={["#223b4c", 22, 46]} />

      {/* Nordic warm-vs-cool lighting with clean non-clipping shadow frustum */}
      <hemisphereLight args={["#9ab8d3", "#1c2d3b", 0.56]} />
      <directionalLight
        position={[11, 18, 9]}
        intensity={2.65}
        color="#ffd591"
        castShadow={shadows}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
        shadow-camera-left={-16}
        shadow-camera-right={16}
        shadow-camera-top={16}
        shadow-camera-bottom={-16}
        shadow-camera-near={2}
        shadow-camera-far={44}
      />

      <OrbitControls
        ref={controlsRef}
        enableDamping
        dampingFactor={0.06}
        minDistance={6.0}
        maxDistance={30}
        maxPolarAngle={Math.PI / 2.15}
      />

      <Ocean animate={animate} />

      {board.hexes.map((tile) => (
        <HexTileMesh key={tile.id} tile={tile} animate={animate} />
      ))}

      {board.ports.map((port) => (
        <HarborDock key={port.id} port={port} />
      ))}

      <SailingShip radius={10.2} speed={0.048} phase={0.0} playerHex={PLAYER_COLORS[0].hex} animate={animate} />
      <SailingShip radius={11.4} speed={0.040} phase={2.1} playerHex={PLAYER_COLORS[1].hex} animate={animate} />
      <SailingShip radius={12.6} speed={0.034} phase={4.2} playerHex={PLAYER_COLORS[2].hex} animate={animate} />

      <PlacedModel
        url={MODEL_PATHS.road}
        position={[redRoadEdge.position[0], surfaceY, redRoadEdge.position[1]]}
        scale={[0.42, 0.42, 0.85]}
        rotation={[0, redRoadEdge.rotationY, 0]}
        playerHex={PLAYER_COLORS[0].hex}
      />
      <PlacedModel
        url={MODEL_PATHS.road}
        position={[blueRoadEdge.position[0], surfaceY, blueRoadEdge.position[1]]}
        scale={[0.42, 0.42, 0.85]}
        rotation={[0, blueRoadEdge.rotationY, 0]}
        playerHex={PLAYER_COLORS[1].hex}
      />

      <PlacedModel
        url={MODEL_PATHS.settlement}
        position={[redSettlementPos[0], surfaceY, redSettlementPos[1]]}
        scale={0.44}
        rotation={[0, 0.4, 0]}
        playerHex={PLAYER_COLORS[0].hex}
      />
      <PlacedModel
        url={MODEL_PATHS.city}
        position={[blueCityPos[0], surfaceY, blueCityPos[1]]}
        scale={0.44}
        rotation={[0, -0.5, 0]}
        playerHex={PLAYER_COLORS[1].hex}
      />
      <PlacedModel
        url={MODEL_PATHS.cart}
        position={[redRoadEdge.position[0], surfaceY + 0.10, redRoadEdge.position[1]]}
        scale={0.30}
        rotation={[0, redRoadEdge.rotationY, 0]}
      />

      <PerfReporter onPerf={onPerf} />
    </>
  );
}
