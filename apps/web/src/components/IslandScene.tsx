import { type ComponentRef, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { MODEL_PATHS, PLAYER_COLORS } from "@catan/shared";
import type { GameCommand, GameState } from "@catan/game-core";
import { Ocean } from "./Ocean";
import { HarborDock, HexTileMesh } from "./HexTiles";
import { useMergedModel } from "./ModelHelpers";
import { InteractiveBoardOverlay } from "./InteractiveBoard";
import { Dice3D } from "./Dice3D";
import type { BuildMode } from "./GameHud";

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
    const surge = animate ? Math.sin(rawTime * 1.15 + phase) * 0.14 : 0;
    const r = radius + surge;
    const x = Math.cos(t) * r;
    const z = Math.sin(t) * r;
    const vx = -Math.sin(t) * speed;
    const vz = Math.cos(t) * speed;
    const bob = animate ? Math.sin(rawTime * 1.9 + phase) * 0.022 : 0;
    ref.current.position.set(x, -0.22 + bob, z);
    ref.current.rotation.y = Math.atan2(vx, vz) + Math.PI;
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
  game,
  buildMode,
  onCommand,
  onClearMode,
  tradePulse,
  rollPulse,
  animate,
  topDown,
  shadows,
  onPerf,
}: {
  game: GameState;
  buildMode: BuildMode;
  onCommand: (cmd: GameCommand) => void;
  onClearMode: () => void;
  tradePulse: number;
  rollPulse: number;
  animate: boolean;
  topDown: boolean;
  shadows: boolean;
  onPerf?: (snap: PerfSnapshot) => void;
}) {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);

  useFrame(({ camera }) => {
    if (topDown && controlsRef.current) {
      camera.position.lerp(_topDownPos, 0.08);
      controlsRef.current.target.lerp(_origin, 0.1);
      controlsRef.current.update();
    }
  });

  return (
    <>
      <color attach="background" args={["#9bd4ea"]} />
      <fog attach="fog" args={["#9bd4ea", 26, 52]} />

      <hemisphereLight args={["#fff4d6", "#2a7da0", 0.72]} />
      <directionalLight
        position={[13, 16, 11]}
        intensity={2.6}
        color="#ffe8bd"
        castShadow={shadows}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0005}
        shadow-normalBias={0.03}
        shadow-camera-left={-13}
        shadow-camera-right={13}
        shadow-camera-top={13}
        shadow-camera-bottom={-13}
        shadow-camera-near={2}
        shadow-camera-far={40}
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

      {game.board.hexes.map((tile) => (
        <HexTileMesh key={tile.id} tile={tile} animate={animate} />
      ))}

      {game.board.ports.map((port) => (
        <HarborDock key={port.id} port={port} />
      ))}

      <InteractiveBoardOverlay
        game={game}
        buildMode={buildMode}
        onCommand={onCommand}
        onClearMode={onClearMode}
        tradePulse={tradePulse}
      />

      <SailingShip radius={10.2} speed={0.048} phase={0.0} playerHex={PLAYER_COLORS[0].hex} animate={animate} />
      <SailingShip radius={11.4} speed={0.040} phase={2.1} playerHex={PLAYER_COLORS[1].hex} animate={animate} />
      <SailingShip radius={12.6} speed={0.034} phase={4.2} playerHex={PLAYER_COLORS[2].hex} animate={animate} />

      <Dice3D
        die1={game.lastRoll?.die1 ?? 1}
        die2={game.lastRoll?.die2 ?? 1}
        rollPulse={rollPulse}
      />

      <PerfReporter onPerf={onPerf} />
    </>
  );
}
