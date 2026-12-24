import { type ComponentRef, type RefObject, useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { MODEL_PATHS, PLAYER_COLORS } from "@catan/shared";
import type { GameCommand, GameState } from "@catan/game-core";
import { Ocean } from "./Ocean";
import { HarborDock, HexTileMesh, InstancedBoardDecor } from "./HexTiles";
import { useMergedModel } from "./ModelHelpers";
import { InteractiveBoardOverlay } from "./InteractiveBoard";
import { Dice3D } from "./Dice3D";
import type { BuildMode } from "./GameHud";
import type { BuildFxEvent, CollectBurst } from "../fx";

const _topDownPos = new THREE.Vector3(0, 19.5, 0.01);
const _topDownPortraitPos = new THREE.Vector3(0, 26.5, 0.01);
const _orbitalPos = new THREE.Vector3(9.5, 9.2, 11.5);
const _orbitalPortraitPos = new THREE.Vector3(12.8, 13.8, 15.8);
const _origin = new THREE.Vector3(0, 0, 0);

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
  const initialized = useRef(false);
  const shipObj = useMergedModel(MODEL_PATHS.ship, playerHex, [
    "Sail_Cream",
    "PlayerColor",
    "Wood_Hull",
  ]);

  useFrame(({ clock }) => {
    if (!ref.current) return;
    if (!animate && initialized.current) return;
    initialized.current = true;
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
    <group ref={ref} scale={0.6}>
      <primitive object={shipObj} />
    </group>
  );
}

/** Updates the FPS badge directly via DOM ref without triggering React re-renders. */
function PerfReporter({ fpsRef }: { fpsRef?: RefObject<HTMLSpanElement | null> }) {
  const accum = useRef({ frames: 0, elapsed: 0 });

  useFrame((_, delta) => {
    if (!fpsRef?.current) return;
    accum.current.frames += 1;
    accum.current.elapsed += delta;
    if (accum.current.elapsed >= 0.5) {
      const fps = Math.round(accum.current.frames / accum.current.elapsed);
      fpsRef.current.textContent = `${fps} FPS`;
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
  fpsRef,
  collectBursts,
  buildFxList,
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
  fpsRef?: RefObject<HTMLSpanElement | null>;
  collectBursts: CollectBurst[];
  buildFxList: BuildFxEvent[];
}) {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);
  const { camera, size } = useThree();
  const isPortrait = size.width < size.height;
  const prevTopDown = useRef(topDown);
  const returningToOrbital = useRef(false);
  const appliedInitialPortrait = useRef(false);

  /* Zoom out initial camera on narrow portrait viewports so outer hexes stay visible */
  useEffect(() => {
    if (!appliedInitialPortrait.current && isPortrait && !topDown) {
      appliedInitialPortrait.current = true;
      camera.position.copy(_orbitalPortraitPos);
      controlsRef.current?.target.copy(_origin);
      controlsRef.current?.update();
    }
  }, [isPortrait, topDown, camera]);

  /* Smoothly return to orbital angle when toggling Cenital -> Orbital */
  useEffect(() => {
    if (prevTopDown.current && !topDown) {
      returningToOrbital.current = true;
    }
    prevTopDown.current = topDown;
  }, [topDown]);

  useFrame(({ camera: cam }) => {
    if (!controlsRef.current) return;
    if (topDown) {
      const targetPos = isPortrait ? _topDownPortraitPos : _topDownPos;
      cam.position.lerp(targetPos, 0.08);
      controlsRef.current.target.lerp(_origin, 0.1);
      controlsRef.current.update();
    } else if (returningToOrbital.current) {
      const targetPos = isPortrait ? _orbitalPortraitPos : _orbitalPos;
      cam.position.lerp(targetPos, 0.08);
      controlsRef.current.target.lerp(_origin, 0.1);
      controlsRef.current.update();
      if (cam.position.distanceTo(targetPos) < 0.18) {
        returningToOrbital.current = false;
      }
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
        maxDistance={32}
        maxPolarAngle={Math.PI / 2.15}
        onStart={() => {
          returningToOrbital.current = false;
        }}
      />

      <Ocean animate={animate} />

      {game.board.hexes.map((tile) => (
        <HexTileMesh key={tile.id} tile={tile} animate={animate} />
      ))}

      <InstancedBoardDecor hexes={game.board.hexes} />

      {game.board.ports.map((port) => (
        <HarborDock key={port.id} port={port} />
      ))}

      <InteractiveBoardOverlay
        game={game}
        buildMode={buildMode}
        onCommand={onCommand}
        onClearMode={onClearMode}
        tradePulse={tradePulse}
        collectBursts={collectBursts}
        buildFxList={buildFxList}
      />

      <SailingShip radius={10.2} speed={0.048} phase={0.0} playerHex={PLAYER_COLORS[0].hex} animate={animate} />
      <SailingShip radius={11.4} speed={0.040} phase={2.1} playerHex={PLAYER_COLORS[1].hex} animate={animate} />
      <SailingShip radius={12.6} speed={0.034} phase={4.2} playerHex={PLAYER_COLORS[2].hex} animate={animate} />

      <Dice3D
        die1={game.lastRoll?.die1 ?? 1}
        die2={game.lastRoll?.die2 ?? 1}
        rollPulse={rollPulse}
        topDown={topDown}
      />

      <PerfReporter fpsRef={fpsRef} />
    </>
  );
}
