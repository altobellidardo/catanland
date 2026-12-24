import { Suspense, useCallback, useEffect, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { useGLTF, useProgress } from "@react-three/drei";
import {
  createClassicBoard,
  createGameState,
  createRandomBoard,
  dispatch,
  type GameCommand,
  type GameState,
} from "@catan/game-core";
import { MODEL_PATHS, PLAYER_COLORS } from "@catan/shared";
import { IslandScene, type PerfSnapshot } from "./components/IslandScene";
import { GameHud, type BuildMode } from "./components/GameHud";
import { sfx } from "./sound";

for (const url of Object.values(MODEL_PATHS)) {
  useGLTF.preload(url);
}

function LoadingOverlay() {
  const { active, progress, item } = useProgress();
  if (!active && progress >= 100) return null;

  const pct = Math.round(progress);
  const label = item ? item.split("/").pop() : "Preparando isla...";

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#1c546e]/92 backdrop-blur-sm">
      <div className="hud-panel flex w-80 flex-col gap-3 rounded-2xl p-5">
        <div className="flex items-center justify-between">
          <span className="font-display text-xs font-bold tracking-wider text-[#e8c675] uppercase">
            Catan 3D · Cargando isla
          </span>
          <span className="font-mono text-xs font-bold text-[#e8c675] tabular-nums">{pct}%</span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full border border-[#6b4b32] bg-[#140d08]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#c98a22] to-[#eab952] transition-all duration-150"
            style={{ width: `${pct}%` }}
          />
        </div>
        <span className="truncate text-xs text-[#cbb89d]">{label}</span>
      </div>
    </div>
  );
}

export function App() {
  const [game, setGame] = useState<GameState>(() =>
    createGameState(createClassicBoard(), 4, 2026)
  );
  const [buildMode, setBuildMode] = useState<BuildMode>("none");
  const [tradePulse, setTradePulse] = useState(0);
  const [rollPulse, setRollPulse] = useState(0);
  const [muted, setMuted] = useState(false);
  const [animate, setAnimate] = useState(true);
  const [topDown, setTopDown] = useState(false);
  const [shadows, setShadows] = useState(true);
  const [perf, setPerf] = useState<PerfSnapshot | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2400);
    return () => clearTimeout(t);
  }, [toast]);

  const handleCommand = useCallback(
    (cmd: GameCommand) => {
      setGame((prev) => {
        const res = dispatch(prev, cmd);
        const rej = res.events.find((e) => e.type === "COMMAND_REJECTED");
        if (rej && rej.type === "COMMAND_REJECTED") {
          setToast(rej.reason);
          if (!muted) sfx.error();
          return prev;
        }
        if (!muted) {
          if (res.events.some((e) => e.type === "GAME_WON")) sfx.win();
          else if (res.events.some((e) => e.type === "DICE_ROLLED")) sfx.dice();
          else if (res.events.some((e) => e.type === "ROBBER_MOVED")) sfx.robber();
          else if (res.events.some((e) => e.type === "BANK_TRADED" || e.type === "PLAYER_TRADED")) sfx.trade();
          else if (res.events.some((e) => e.type === "ROAD_BUILT" || e.type === "SETTLEMENT_PLACED" || e.type === "CITY_BUILT")) sfx.build();
        }
        if (res.events.some((e) => e.type === "DICE_ROLLED")) {
          setRollPulse((k) => k + 1);
        }
        if (res.events.some((e) => e.type === "BANK_TRADED" || e.type === "PLAYER_TRADED")) {
          setTradePulse((k) => k + 1);
          setToast("¡Intercambio realizado!");
        }
        const won = res.events.find((e) => e.type === "GAME_WON");
        if (won && won.type === "GAME_WON") {
          setToast(`¡Ganó ${PLAYER_COLORS[won.winner].name}!`);
        }
        return res.state;
      });
    },
    [muted]
  );

  const handleNewGame = useCallback((randomBoard: boolean) => {
    const seed = Math.floor(Math.random() * 1_000_000);
    const board = randomBoard ? createRandomBoard(seed) : createClassicBoard();
    setGame(createGameState(board, 4, seed));
    setBuildMode("none");
    setToast(randomBoard ? "Nuevo mapa aleatorio balanceado" : "Mapa clásico");
  }, []);

  return (
    <div className="relative h-screen w-screen overflow-hidden select-none">
      <Canvas
        shadows={shadows}
        dpr={[1, 1.5]}
        camera={{ position: [9.5, 9.2, 11.5], fov: 38, near: 0.1, far: 100 }}
        gl={{ antialias: true, toneMappingExposure: 1.05 }}
      >
        <Suspense fallback={null}>
          <IslandScene
            game={game}
            buildMode={buildMode}
            onCommand={handleCommand}
            onClearMode={() => setBuildMode("none")}
            tradePulse={tradePulse}
            rollPulse={rollPulse}
            animate={animate}
            topDown={topDown}
            shadows={shadows}
            onPerf={setPerf}
          />
        </Suspense>
      </Canvas>

      <LoadingOverlay />

      <GameHud
        game={game}
        buildMode={buildMode}
        setBuildMode={setBuildMode}
        onCommand={handleCommand}
        onNewGame={handleNewGame}
        animate={animate}
        setAnimate={setAnimate}
        topDown={topDown}
        setTopDown={setTopDown}
        shadows={shadows}
        setShadows={setShadows}
        muted={muted}
        setMuted={setMuted}
        fpsText={perf ? `${perf.fps} FPS` : null}
        toast={toast}
      />
    </div>
  );
}
