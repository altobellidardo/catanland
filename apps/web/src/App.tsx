import { useState } from "react";
import { Canvas } from "@react-three/fiber";
import { IslandScene, type PerfSnapshot } from "./components/IslandScene";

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
        <IslandScene
          animate={animate}
          topDown={topDown}
          shadows={shadows}
          onPerf={setPerf}
        />
      </Canvas>

      {/* Top-left title & compact controls */}
      <div className="fixed top-4 left-4 flex flex-col gap-2 rounded-xl border border-white/15 bg-slate-900/75 px-4 py-3 text-slate-100 backdrop-blur-md">
        <div className="flex items-center justify-between gap-4">
          <span className="text-xs font-semibold tracking-wider text-amber-300 uppercase">
            Catan 3D · Isla Viva (M1)
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            onClick={() => setAnimate((v) => !v)}
            className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
              animate
                ? "border-amber-300/60 bg-amber-300/20 text-amber-100"
                : "border-white/15 bg-white/5 text-slate-300"
            }`}
          >
            {animate ? "Animación: ON" : "Animación: OFF"}
          </button>
          <button
            onClick={() => setTopDown((v) => !v)}
            className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
              topDown
                ? "border-sky-300/60 bg-sky-300/20 text-sky-100"
                : "border-white/15 bg-white/5 text-slate-300"
            }`}
          >
            {topDown ? "Vista cenital" : "Vista orbital"}
          </button>
          <button
            onClick={() => setShadows((v) => !v)}
            className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
              shadows
                ? "border-emerald-300/60 bg-emerald-300/20 text-emerald-100"
                : "border-white/15 bg-white/5 text-slate-300"
            }`}
          >
            {shadows ? "Sombras: ON" : "Sombras: OFF"}
          </button>
        </div>
      </div>

      {/* Top-right compact perf readout */}
      {perf && (
        <div className="fixed top-4 right-4 rounded-xl border border-white/15 bg-slate-900/75 px-3.5 py-2.5 font-mono text-xs text-slate-200 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <span className="font-semibold text-amber-300">{perf.fps} FPS</span>
            <span>{perf.frameMs} ms</span>
            <span>{perf.drawCalls} calls</span>
            <span>{perf.triangles.toLocaleString()} tris</span>
          </div>
        </div>
      )}

      {/* Bottom hint */}
      <div className="fixed bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-slate-900/60 px-4 py-1.5 text-xs text-slate-200 backdrop-blur-sm">
        Arrastrá para rotar · Rueda para zoom · Click derecho para mover
      </div>
    </div>
  );
}
