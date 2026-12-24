import { Suspense, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { useGLTF, useProgress } from "@react-three/drei";
import { MODEL_PATHS } from "@catan/shared";
import { IslandScene, type PerfSnapshot } from "./components/IslandScene";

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
  const [animate, setAnimate] = useState(true);
  const [topDown, setTopDown] = useState(false);
  const [shadows, setShadows] = useState(true);
  const [perf, setPerf] = useState<PerfSnapshot | null>(null);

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
            animate={animate}
            topDown={topDown}
            shadows={shadows}
            onPerf={setPerf}
          />
        </Suspense>
      </Canvas>

      <LoadingOverlay />

      <div className="hud-panel fixed top-4 left-4 flex flex-col gap-2.5 rounded-2xl px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#8ab65b]" />
          <span className="font-display text-xs font-bold tracking-wider text-[#e8c675] uppercase">
            Catan 3D · Isla Viva
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            onClick={() => setAnimate((v) => !v)}
            className={`hud-btn cursor-pointer px-3 py-1 text-xs ${
              animate ? "hud-btn-active-amber" : ""
            }`}
          >
            {animate ? "Animación: ON" : "Animación: OFF"}
          </button>
          <button
            onClick={() => setTopDown((v) => !v)}
            className={`hud-btn cursor-pointer px-3 py-1 text-xs ${
              topDown ? "hud-btn-active-teal" : ""
            }`}
          >
            {topDown ? "Vista cenital" : "Vista orbital"}
          </button>
          <button
            onClick={() => setShadows((v) => !v)}
            className={`hud-btn cursor-pointer px-3 py-1 text-xs ${
              shadows ? "hud-btn-active-leaf" : ""
            }`}
          >
            {shadows ? "Sombras: ON" : "Sombras: OFF"}
          </button>
        </div>
      </div>

      {perf && (
        <div className="hud-panel fixed top-4 right-4 rounded-2xl px-3.5 py-2 font-mono text-xs tabular-nums">
          <div className="flex items-center gap-3">
            <span className="font-bold text-[#eab952]">{perf.fps} FPS</span>
            <span className="text-[#cbb89d]">{perf.frameMs} ms</span>
            <span className="text-[#cbb89d]">{perf.drawCalls} calls</span>
            <span className="text-[#cbb89d]">{perf.triangles.toLocaleString()} tris</span>
          </div>
        </div>
      )}

      <div className="hud-panel fixed bottom-3 left-1/2 -translate-x-1/2 rounded-full px-4 py-1.5 text-xs font-medium text-[#d8c8ae]">
        Arrastrá para rotar · Rueda para zoom · Click derecho para mover
      </div>
    </div>
  );
}
