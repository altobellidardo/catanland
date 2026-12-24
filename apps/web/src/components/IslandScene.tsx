import { type ComponentRef, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { createClassicBoard } from "@catan/game-core";
import { MODEL_PATHS, PLAYER_COLORS } from "@catan/shared";
import { Ocean } from "./Ocean";
import { HarborDock, HexTileMesh } from "./HexTiles";
import { PlacedModel, useClonedModel } from "./ModelHelpers";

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
  const shipObj = useClonedModel(MODEL_PATHS.ship, playerHex);

  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = (animate ? clock.getElapsedTime() : 0) * speed + phase;
    const x = Math.cos(t) * radius;
    const z = Math.sin(t) * radius;
    const bob = animate ? Math.sin(t * 9) * 0.055 : 0;
    ref.current.position.set(x, -0.14 + bob, z);
    ref.current.rotation.y = Math.atan2(-Math.sin(t), Math.cos(t));
    ref.current.rotation.z = animate ? Math.sin(t * 6) * 0.045 : 0;
  });

  return (
    <group ref={ref} scale={0.58}>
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
  const board = createClassicBoard();

  useFrame(({ camera }) => {
    const desired = topDown
      ? new THREE.Vector3(0, 17, 0.01)
      : null;
    if (desired && controlsRef.current) {
      camera.position.lerp(desired, 0.08);
      controlsRef.current.target.lerp(new THREE.Vector3(0, 0, 0), 0.1);
      controlsRef.current.update();
    }
  });

  return (
    <>
      <color attach="background" args={["#9bd4ea"]} />
      <fog attach="fog" args={["#9bd4ea", 22, 46]} />

      {/* Golden-hour lighting optimized for Intel iGPU */}
      <hemisphereLight args={["#fff4d6", "#2a7da0", 0.72]} />
      <directionalLight
        position={[11, 14, 9]}
        intensity={2.6}
        color="#ffe8bd"
        castShadow={shadows}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0005}
        shadow-normalBias={0.03}
        shadow-camera-left={-12}
        shadow-camera-right={12}
        shadow-camera-top={12}
        shadow-camera-bottom={-12}
        shadow-camera-near={2}
        shadow-camera-far={36}
      />

      <OrbitControls
        ref={controlsRef}
        enableDamping
        dampingFactor={0.06}
        minDistance={5.5}
        maxDistance={26}
        maxPolarAngle={Math.PI / 2.15}
      />

      <Ocean animate={animate} />

      {/* 19 classic hexes */}
      {board.hexes.map((tile) => (
        <HexTileMesh key={tile.id} tile={tile} animate={animate} />
      ))}

      {/* 9 harbor docks */}
      {board.ports.map((port) => (
        <HarborDock key={port.id} port={port} />
      ))}

      {/* Sailing ships orbiting coastal harbor routes */}
      <SailingShip radius={8.6} speed={0.14} phase={0.0} playerHex={PLAYER_COLORS[0].hex} animate={animate} />
      <SailingShip radius={9.2} speed={-0.11} phase={2.1} playerHex={PLAYER_COLORS[1].hex} animate={animate} />
      <SailingShip radius={8.9} speed={0.12} phase={4.3} playerHex={PLAYER_COLORS[2].hex} animate={animate} />

      {/* Sample player pieces (settlement, city, roads, cart) to verify scale on board */}
      <PlacedModel url={MODEL_PATHS.settlement} position={[1.4, 0.35, 0.85]} scale={0.42} rotation={[0, 0.4, 0]} playerHex={PLAYER_COLORS[0].hex} />
      <PlacedModel url={MODEL_PATHS.road} position={[1.0, 0.35, 1.55]} scale={0.42} rotation={[0, 0.55, 0]} playerHex={PLAYER_COLORS[0].hex} />
      <PlacedModel url={MODEL_PATHS.city} position={[-1.45, 0.35, -0.82]} scale={0.42} rotation={[0, -0.5, 0]} playerHex={PLAYER_COLORS[1].hex} />
      <PlacedModel url={MODEL_PATHS.road} position={[-0.95, 0.35, -1.55]} scale={0.42} rotation={[0, 0.52, 0]} playerHex={PLAYER_COLORS[1].hex} />
      <PlacedModel url={MODEL_PATHS.cart} position={[0.15, 0.35, 1.95]} scale={0.38} rotation={[0, 0.9, 0]} />

      <PerfReporter onPerf={onPerf} />
    </>
  );
}
