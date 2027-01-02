import {
  type ComponentRef,
  type RefObject,
  useEffect,
  useMemo,
  useRef,
} from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  AdaptiveDpr,
  OrbitControls,
  PerformanceMonitor,
} from "@react-three/drei";
import * as THREE from "three";
import { MODEL_PATHS, PLAYER_COLORS } from "@catan/shared";
import type { GameCommand, GameState } from "@catan/game-core";
import { Ocean, type LightingPreset } from "./Ocean";
import { HarborDock, HexTileMesh, InstancedBoardDecor } from "./HexTiles";
import { PlacedModel, useClonedModel, useMergedModel } from "./ModelHelpers";
import { InteractiveBoardOverlay } from "./InteractiveBoard";
import { Dice3D } from "./Dice3D";
import type { BuildMode } from "./GameHud";
import type {
  BuildFxEvent,
  CaravanTrip,
  CollectBurst,
  PendingPlacement,
} from "../fx";

const _topDownPos = new THREE.Vector3(0, 19.5, 0.01);
const _topDownPortraitPos = new THREE.Vector3(0, 26.5, 0.01);
const _orbitalPos = new THREE.Vector3(9.5, 9.2, 11.5);
const _orbitalPortraitPos = new THREE.Vector3(12.8, 13.8, 15.8);
const _victoryPos = new THREE.Vector3(7.2, 6.8, 8.8);
const _origin = new THREE.Vector3(0, 0, 0);
const _lobbyCamPos = new THREE.Vector3();
const _lobbyTarget = new THREE.Vector3();

const LIGHTING_CONFIG: Record<
  LightingPreset,
  {
    bg: string;
    fog: string;
    hemiSky: string;
    hemiGround: string;
    hemiIntensity: number;
    sunPos: [number, number, number];
    sunColor: string;
    sunIntensity: number;
  }
> = {
  day: {
    bg: "#9bd4ea",
    fog: "#9bd4ea",
    hemiSky: "#fff4d6",
    hemiGround: "#2a7da0",
    hemiIntensity: 0.72,
    sunPos: [13, 16, 11],
    sunColor: "#ffe8bd",
    sunIntensity: 2.6,
  },
  sunset: {
    bg: "#e8a882",
    fog: "#e39f78",
    hemiSky: "#ffd3a3",
    hemiGround: "#3b4868",
    hemiIntensity: 0.68,
    sunPos: [19, 8.5, 9],
    sunColor: "#ffae62",
    sunIntensity: 2.8,
  },
  night: {
    bg: "#132338",
    fog: "#132338",
    hemiSky: "#6f98cc",
    hemiGround: "#152336",
    hemiIntensity: 0.55,
    sunPos: [-10, 15, 10],
    sunColor: "#9cc2f2",
    sunIntensity: 1.5,
  },
};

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
    ref.current.rotation.z = animate
      ? Math.sin(rawTime * 1.6 + phase) * 0.055
      : 0;
    ref.current.rotation.x = animate
      ? Math.cos(rawTime * 1.3 + phase) * 0.03
      : 0;
  });

  return (
    <group ref={ref} scale={0.6}>
      <primitive object={shipObj} />
    </group>
  );
}

/** Low-poly cloud drifting slowly around the outer sky perimeter. */
function DriftingCloud({
  radius,
  height,
  speed,
  phase,
  scale,
  animate,
}: {
  radius: number;
  height: number;
  speed: number;
  phase: number;
  scale: number;
  animate: boolean;
}) {
  const ref = useRef<THREE.Group>(null);
  const initialized = useRef(false);
  const cloudObj = useMergedModel(MODEL_PATHS.cloud);

  useFrame(({ clock }) => {
    if (!ref.current) return;
    if (!animate && initialized.current) return;
    initialized.current = true;
    const t = (animate ? clock.getElapsedTime() : 0) * speed + phase;
    ref.current.position.set(
      Math.cos(t) * radius,
      height + Math.sin(t * 2.1) * 0.18,
      Math.sin(t) * radius,
    );
    ref.current.rotation.y = -t + Math.PI / 2;
  });

  return (
    <group ref={ref} scale={scale}>
      <primitive object={cloudObj} />
    </group>
  );
}

/** Low-poly seagull circling above the island with flapping Wing_L / Wing_R. */
function FlyingSeagull({
  radius,
  height,
  speed,
  phase,
  animate,
}: {
  radius: number;
  height: number;
  speed: number;
  phase: number;
  animate: boolean;
}) {
  const ref = useRef<THREE.Group>(null);
  const initialized = useRef(false);
  const gullObj = useClonedModel(MODEL_PATHS.seagull);

  const wings = useMemo(
    () => ({
      left: gullObj.getObjectByName("Wing_L") ?? null,
      right: gullObj.getObjectByName("Wing_R") ?? null,
    }),
    [gullObj],
  );

  useFrame(({ clock }) => {
    if (!ref.current) return;
    if (!animate && initialized.current) return;
    initialized.current = true;
    const raw = animate ? clock.getElapsedTime() : 0;
    const t = raw * speed + phase;
    const x = Math.cos(t) * radius;
    const z = Math.sin(t) * radius;
    const vx = -Math.sin(t) * speed;
    const vz = Math.cos(t) * speed;
    const flap = animate ? Math.sin(raw * 6.4 + phase * 3.0) : 0.15;

    ref.current.position.set(x, height + Math.sin(raw * 1.4 + phase) * 0.22, z);
    ref.current.rotation.y = Math.atan2(vx, vz) + Math.PI;
    ref.current.rotation.z = 0.18;

    if (wings.left) wings.left.rotation.z = flap * 0.42;
    if (wings.right) wings.right.rotation.z = -flap * 0.42;
  });

  return (
    <group ref={ref} scale={0.55}>
      <primitive object={gullObj} />
    </group>
  );
}

/** Small fishing rowboat gently bobbing near the coast. */
function BobbingFishingBoat({
  position,
  rotationY,
  animate,
}: {
  position: [number, number, number];
  rotationY: number;
  animate: boolean;
}) {
  const ref = useRef<THREE.Group>(null);
  const boatObj = useMergedModel(MODEL_PATHS.fishingBoat);

  useFrame(({ clock }) => {
    if (!ref.current || !animate) return;
    const t = clock.getElapsedTime();
    ref.current.position.y = position[1] + Math.sin(t * 1.7) * 0.025;
    ref.current.rotation.z = Math.sin(t * 1.4) * 0.05;
    ref.current.rotation.x = Math.cos(t * 1.1) * 0.035;
  });

  return (
    <group
      ref={ref}
      position={position}
      rotation={[0, rotationY, 0]}
      scale={0.72}
    >
      <primitive object={boatObj} />
    </group>
  );
}

/** Rotating 3D trophy miniature displayed beside the island when a player holds Road/Army. */
function TrophyDisplay({
  url,
  position,
  playerHex,
  animate,
}: {
  url: string;
  position: [number, number, number];
  playerHex: string;
  animate: boolean;
}) {
  const ref = useRef<THREE.Group>(null);
  const obj = useMergedModel(url, playerHex);

  useFrame(({ clock }) => {
    if (!ref.current || !animate) return;
    const t = clock.getElapsedTime();
    ref.current.rotation.y = t * 0.45;
    ref.current.position.y = position[1] + Math.sin(t * 1.6) * 0.05;
  });

  return (
    <group ref={ref} position={position} scale={0.85}>
      <primitive object={obj} />
    </group>
  );
}

/** Updates the FPS badge directly via DOM ref (with draw calls & triangles in title tooltip). */
function PerfReporter({
  fpsRef,
}: {
  fpsRef?: RefObject<HTMLSpanElement | null>;
}) {
  const { gl } = useThree();
  const accum = useRef({ frames: 0, elapsed: 0 });

  useFrame((_, delta) => {
    if (!fpsRef?.current) return;
    accum.current.frames += 1;
    accum.current.elapsed += delta;
    if (accum.current.elapsed >= 0.5) {
      const fps = Math.round(accum.current.frames / accum.current.elapsed);
      const ms = (
        (accum.current.elapsed / accum.current.frames) *
        1000
      ).toFixed(1);
      const calls = gl.info.render.calls;
      const tris = Math.round(gl.info.render.triangles / 1000);
      fpsRef.current.textContent = `${fps} FPS`;
      fpsRef.current.title = `${fps} FPS · ${ms} ms/frame · ${calls} draw calls · ~${tris}k tris · ${gl.info.memory.geometries} geos`;
      accum.current.frames = 0;
      accum.current.elapsed = 0;
    }
  });

  return null;
}

/**
 * Disables per-frame shadow-map recalculation and re-bakes shadows only when
 * lighting, board geometry, robber position, or dice roll actually change.
 */
function ShadowBaker({
  shadows,
  revision,
}: {
  shadows: boolean;
  revision: string;
}) {
  const { gl } = useThree();

  useEffect(() => {
    const prevAuto = gl.shadowMap.autoUpdate;
    gl.shadowMap.autoUpdate = false;
    return () => {
      gl.shadowMap.autoUpdate = prevAuto;
    };
  }, [gl]);

  useEffect(() => {
    if (!shadows) return;
    gl.shadowMap.needsUpdate = true;
    // Re-bake once more after drop-in / leap / dice animations settle
    const timer = setTimeout(() => {
      gl.shadowMap.needsUpdate = true;
    }, 950);
    return () => clearTimeout(timer);
  }, [gl, shadows, revision]);

  return null;
}

export function IslandScene({
  game,
  isBotTurn,
  lobbyMode,
  buildMode,
  onCommand,
  onClearMode,
  showPipOverlay,
  pendingPlacement,
  onPendingPlacementChange,
  caravanTrip,
  rollPulse,
  cameraResetPulse,
  animate,
  topDown,
  shadows,
  lighting,
  fpsRef,
  collectBursts,
  buildFxList,
}: {
  game: GameState;
  isBotTurn: boolean;
  lobbyMode: boolean;
  buildMode: BuildMode;
  onCommand: (cmd: GameCommand) => void;
  onClearMode: () => void;
  showPipOverlay: boolean;
  pendingPlacement: PendingPlacement | null;
  onPendingPlacementChange: (next: PendingPlacement | null) => void;
  caravanTrip: CaravanTrip | null;
  rollPulse: number;
  cameraResetPulse: number;
  animate: boolean;
  topDown: boolean;
  shadows: boolean;
  lighting: LightingPreset;
  fpsRef?: RefObject<HTMLSpanElement | null>;
  collectBursts: CollectBurst[];
  buildFxList: BuildFxEvent[];
}) {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);
  const { camera, size } = useThree();
  const isPortrait = size.width < size.height;
  const prevTopDown = useRef(topDown);
  const prevLobbyMode = useRef(lobbyMode);
  const prevCameraResetPulse = useRef(cameraResetPulse);
  const returningToOrbital = useRef(false);
  const lobbyUserInteracted = useRef(false);
  const lobbySnapped = useRef(false);
  const appliedInitialPortrait = useRef(false);

  /* Zoom out initial camera on narrow portrait viewports so outer hexes stay visible */
  useEffect(() => {
    if (
      !appliedInitialPortrait.current &&
      isPortrait &&
      !topDown &&
      !lobbyMode
    ) {
      appliedInitialPortrait.current = true;
      camera.position.copy(_orbitalPortraitPos);
      controlsRef.current?.target.copy(_origin);
      controlsRef.current?.update();
    }
  }, [isPortrait, topDown, lobbyMode, camera]);

  /* Smoothly transition between lobby hero framing and gameplay orbital view */
  useEffect(() => {
    if (prevLobbyMode.current && !lobbyMode) {
      returningToOrbital.current = true;
      lobbyUserInteracted.current = false;
      lobbySnapped.current = false;
    } else if (!prevLobbyMode.current && lobbyMode) {
      lobbyUserInteracted.current = false;
      lobbySnapped.current = false;
    }
    prevLobbyMode.current = lobbyMode;
  }, [lobbyMode]);

  /* Smoothly return to orbital angle when toggling Cenital -> Orbital */
  useEffect(() => {
    if (prevTopDown.current && !topDown) {
      returningToOrbital.current = true;
    }
    prevTopDown.current = topDown;
  }, [topDown]);

  /* Trigger smooth camera reset from UI button (same as pressing 'R') */
  useEffect(() => {
    if (cameraResetPulse !== prevCameraResetPulse.current) {
      prevCameraResetPulse.current = cameraResetPulse;
      if (!topDown) returningToOrbital.current = true;
    }
  }, [cameraResetPulse, topDown]);

  /* Press 'R' to reset orbital camera framing smoothly */
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "r" || e.ctrlKey || e.metaKey || e.altKey)
        return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
      if (!topDown) returningToOrbital.current = true;
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [topDown]);

  useFrame(({ camera: cam, clock }) => {
    if (!controlsRef.current) return;
    if (lobbyMode && !lobbyUserInteracted.current) {
      const elapsed = animate ? clock.getElapsedTime() : 0;
      const angle = 0.68 + elapsed * 0.04;
      if (isPortrait) {
        const radius = 17.5;
        _lobbyCamPos.set(
          Math.sin(angle) * radius,
          11.4,
          Math.cos(angle) * radius,
        );
        _lobbyTarget.set(0, -2.8, 0);
      } else {
        const radius = 15.6;
        const leftShift = 2.6;
        _lobbyTarget.set(
          -Math.cos(angle) * leftShift,
          -0.25,
          Math.sin(angle) * leftShift,
        );
        _lobbyCamPos.set(
          _lobbyTarget.x + Math.sin(angle) * radius,
          9.2,
          _lobbyTarget.z + Math.cos(angle) * radius,
        );
      }
      if (!lobbySnapped.current) {
        lobbySnapped.current = true;
        cam.position.copy(_lobbyCamPos);
        controlsRef.current.target.copy(_lobbyTarget);
      } else {
        cam.position.lerp(_lobbyCamPos, 0.06);
        controlsRef.current.target.lerp(_lobbyTarget, 0.06);
      }
      controlsRef.current.update();
      return;
    }
    if (topDown) {
      const targetPos = isPortrait ? _topDownPortraitPos : _topDownPos;
      cam.position.lerp(targetPos, 0.08);
      controlsRef.current.target.lerp(_origin, 0.1);
      controlsRef.current.update();
    } else if (game.phase === "finished") {
      cam.position.lerp(_victoryPos, 0.03);
      controlsRef.current.target.lerp(_origin, 0.06);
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

  const light = LIGHTING_CONFIG[lighting];

  return (
    <>
      <color attach="background" args={[light.bg]} />
      <fog attach="fog" args={[light.fog, 26, 52]} />

      <hemisphereLight
        args={[light.hemiSky, light.hemiGround, light.hemiIntensity]}
      />
      <directionalLight
        position={light.sunPos}
        intensity={light.sunIntensity}
        color={light.sunColor}
        castShadow={shadows}
        shadow-mapSize={size.width < 768 ? [512, 512] : [1024, 1024]}
        shadow-bias={-0.0005}
        shadow-normalBias={0.03}
        shadow-camera-left={-13}
        shadow-camera-right={13}
        shadow-camera-top={13}
        shadow-camera-bottom={-13}
        shadow-camera-near={2}
        shadow-camera-far={40}
      />
      {lighting === "night" && (
        <pointLight
          position={[0, 4.5, 0]}
          intensity={12}
          distance={18}
          color="#ffb966"
        />
      )}

      <OrbitControls
        ref={controlsRef}
        enableDamping
        dampingFactor={0.06}
        minDistance={6.0}
        maxDistance={32}
        maxPolarAngle={Math.PI / 2.15}
        onStart={() => {
          returningToOrbital.current = false;
          if (lobbyMode) lobbyUserInteracted.current = true;
        }}
      />

      <Ocean animate={animate} lighting={lighting} />

      {game.board.hexes.map((tile) => (
        <HexTileMesh key={tile.id} tile={tile} animate={animate} />
      ))}

      <InstancedBoardDecor hexes={game.board.hexes} />

      {game.board.ports.map((port) => (
        <HarborDock key={port.id} port={port} />
      ))}

      <InteractiveBoardOverlay
        game={game}
        isBotTurn={isBotTurn || lobbyMode}
        buildMode={buildMode}
        onCommand={onCommand}
        onClearMode={onClearMode}
        showPipOverlay={showPipOverlay}
        pendingPlacement={pendingPlacement}
        onPendingPlacementChange={onPendingPlacementChange}
        caravanTrip={caravanTrip}
        collectBursts={collectBursts}
        buildFxList={buildFxList}
        animate={animate}
      />

      <SailingShip
        radius={10.2}
        speed={0.048}
        phase={0.0}
        playerHex={PLAYER_COLORS[0].hex}
        animate={animate}
      />
      <SailingShip
        radius={11.4}
        speed={0.04}
        phase={2.1}
        playerHex={PLAYER_COLORS[1].hex}
        animate={animate}
      />
      <SailingShip
        radius={12.6}
        speed={0.034}
        phase={4.2}
        playerHex={PLAYER_COLORS[2].hex}
        animate={animate}
      />

      {/* Coastal lighthouse + fishing rowboat */}
      <group position={[8.6, -0.22, -6.2]} rotation={[0, -0.7, 0]}>
        <PlacedModel url={MODEL_PATHS.lighthouse} scale={0.92} />
        {(lighting === "night" || lighting === "sunset") && (
          <pointLight
            position={[0, 1.85, 0]}
            intensity={8}
            distance={9}
            color="#ffd97a"
          />
        )}
      </group>
      <BobbingFishingBoat
        position={[-8.4, -0.22, 5.2]}
        rotationY={0.8}
        animate={animate}
      />

      {/* Drifting low-poly clouds + circling seagulls */}
      <DriftingCloud
        radius={15.5}
        height={5.8}
        speed={0.014}
        phase={0.4}
        scale={1.35}
        animate={animate}
      />
      <DriftingCloud
        radius={17.5}
        height={6.6}
        speed={0.011}
        phase={2.2}
        scale={1.6}
        animate={animate}
      />
      <DriftingCloud
        radius={16.0}
        height={6.1}
        speed={0.013}
        phase={4.1}
        scale={1.2}
        animate={animate}
      />
      <DriftingCloud
        radius={18.5}
        height={7.0}
        speed={0.009}
        phase={5.4}
        scale={1.45}
        animate={animate}
      />

      <FlyingSeagull
        radius={7.4}
        height={4.2}
        speed={0.28}
        phase={0.0}
        animate={animate}
      />
      <FlyingSeagull
        radius={8.6}
        height={4.6}
        speed={0.23}
        phase={2.1}
        animate={animate}
      />
      <FlyingSeagull
        radius={6.8}
        height={3.9}
        speed={0.31}
        phase={4.3}
        animate={animate}
      />

      {/* 3D Trophies for Longest Road & Largest Army leaders */}
      {game.longestRoadOwner !== null && (
        <TrophyDisplay
          url={MODEL_PATHS.trophyRoad}
          position={[-8.6, -0.1, -5.8]}
          playerHex={PLAYER_COLORS[game.longestRoadOwner].hex}
          animate={animate}
        />
      )}
      {game.largestArmyOwner !== null && (
        <TrophyDisplay
          url={MODEL_PATHS.trophyArmy}
          position={[8.8, -0.1, 4.6]}
          playerHex={PLAYER_COLORS[game.largestArmyOwner].hex}
          animate={animate}
        />
      )}

      <Dice3D
        die1={game.lastRoll?.die1 ?? 1}
        die2={game.lastRoll?.die2 ?? 1}
        rollPulse={rollPulse}
        topDown={topDown}
      />

      <ShadowBaker
        shadows={shadows}
        revision={`${lighting}:${Object.keys(game.buildings).length}:${Object.keys(game.roads).length}:${game.robberHexId}:${rollPulse}:${game.board.hexes.length}`}
      />
      <PerformanceMonitor />
      <AdaptiveDpr />
      <PerfReporter fpsRef={fpsRef} />
    </>
  );
}
