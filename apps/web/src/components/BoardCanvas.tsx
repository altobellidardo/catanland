import { type RefObject, Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { useGLTF, useProgress } from "@react-three/drei";
import type { GameCommand, GameState } from "@catan/game-core";
import { MODEL_PATHS } from "@catan/shared";
import { IslandScene } from "./IslandScene";
import type { LightingPreset } from "./Ocean";
import type { BuildMode } from "./GameHud";
import type { BuildFxEvent, CaravanTrip, CollectBurst } from "../fx";

for (const url of Object.values(MODEL_PATHS)) {
  useGLTF.preload(url);
}

function LoadingOverlay() {
  const { active, progress, item } = useProgress();
  if (!active && progress >= 100) return null;

  const pct = Math.round(progress);
  const label = item ? item.split("/").pop() : "Preparando isla...";

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-hud-ocean/92 backdrop-blur-sm">
      <div className="hud-panel hud-corners flex w-80 flex-col gap-3 rounded-2xl p-5">
        <div className="flex items-center justify-between">
          <span className="font-display text-sm font-bold tracking-wider text-hud-gold uppercase">
            Catan 3D · Cargando isla
          </span>
          <span className="font-num text-sm font-bold text-hud-gold">{pct}%</span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full border border-hud-oak-border bg-hud-deep">
          <div
            className="h-full rounded-full bg-gradient-to-r from-hud-amber-dark to-hud-amber transition-all duration-150"
            style={{ width: `${pct}%` }}
          />
        </div>
        <span className="truncate text-xs text-hud-muted">{label}</span>
      </div>
    </div>
  );
}

export interface BoardCanvasProps {
  game: GameState;
  isBotTurn: boolean;
  buildMode: BuildMode;
  onCommand: (cmd: GameCommand) => void;
  onClearMode: () => void;
  caravanTrip: CaravanTrip | null;
  rollPulse: number;
  animate: boolean;
  topDown: boolean;
  shadows: boolean;
  lighting: LightingPreset;
  fpsRef: RefObject<HTMLSpanElement | null>;
  collectBursts: CollectBurst[];
  buildFxList: BuildFxEvent[];
}

export default function BoardCanvas({
  game,
  isBotTurn,
  buildMode,
  onCommand,
  onClearMode,
  caravanTrip,
  rollPulse,
  animate,
  topDown,
  shadows,
  lighting,
  fpsRef,
  collectBursts,
  buildFxList,
}: BoardCanvasProps) {
  return (
    <>
      <Canvas
        shadows={shadows}
        dpr={[1, 1.5]}
        camera={{ position: [9.5, 9.2, 11.5], fov: 38, near: 0.1, far: 100 }}
        gl={{ antialias: true, toneMappingExposure: 1.05 }}
      >
        <Suspense fallback={null}>
          <IslandScene
            game={game}
            isBotTurn={isBotTurn}
            buildMode={buildMode}
            onCommand={onCommand}
            onClearMode={onClearMode}
            caravanTrip={caravanTrip}
            rollPulse={rollPulse}
            animate={animate}
            topDown={topDown}
            shadows={shadows}
            lighting={lighting}
            fpsRef={fpsRef}
            collectBursts={collectBursts}
            buildFxList={buildFxList}
          />
        </Suspense>
      </Canvas>
      <LoadingOverlay />
    </>
  );
}
