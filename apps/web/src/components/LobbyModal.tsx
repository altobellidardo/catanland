import { useState } from "react";
import type { PlayerId } from "@catan/shared";

export type GameModePreset = "vs_bots" | "duo_bots" | "hotseat";

export interface NewGameConfig {
  mode: GameModePreset;
  botPlayers: PlayerId[];
  randomBoard: boolean;
  seed: number;
  targetVp: 8 | 10;
}

const MODE_BOTS: Record<GameModePreset, PlayerId[]> = {
  vs_bots: [1, 2, 3],
  duo_bots: [2, 3],
  hotseat: [],
};

export function LobbyModal({
  initialSeed,
  canResume,
  onStart,
  onResume,
}: {
  initialSeed: number;
  canResume: boolean;
  onStart: (config: NewGameConfig) => void;
  onResume: () => void;
}) {
  const [mode, setMode] = useState<GameModePreset>("vs_bots");
  const [randomBoard, setRandomBoard] = useState(true);
  const [seedText, setSeedText] = useState(String(initialSeed));
  const [targetVp, setTargetVp] = useState<8 | 10>(10);

  const randomizeSeed = () => {
    setSeedText(String(Math.floor(Math.random() * 900_000) + 100_000));
  };

  const handleStart = () => {
    const parsed = Number.parseInt(seedText.replace(/\D/g, ""), 10);
    const seed = Number.isFinite(parsed) && parsed > 0 ? parsed : Math.floor(Math.random() * 1_000_000);
    onStart({
      mode,
      botPlayers: MODE_BOTS[mode],
      randomBoard,
      seed,
      targetVp,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="lobby-title"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
    >
      <div className="hud-panel hud-scroll flex w-full max-w-md flex-col gap-4 px-9 py-7 text-xs">
        <div className="text-center">
          <h1
            id="lobby-title"
            className="font-display text-2xl font-extrabold tracking-wide text-hud-gold uppercase drop-shadow"
          >
            Catan 3D Diorama
          </h1>
          <p className="mt-0.5 text-sm text-hud-muted">
            Elegí el modo y empezá a construir en segundos
          </p>
        </div>

        {/* Modo de juego */}
        <div className="flex flex-col gap-1.5">
          <span className="font-display text-xs font-bold tracking-wider text-hud-gold uppercase">
            Modo de partida
          </span>
          <div className="grid grid-cols-3 gap-1.5">
            {[
              { id: "vs_bots" as const, label: "Solo vs 3 Bots" },
              { id: "duo_bots" as const, label: "2 Jug. + 2 Bots" },
              { id: "hotseat" as const, label: "4 Humanos" },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={mode === opt.id}
                onClick={() => setMode(opt.id)}
                className={`hud-btn cursor-pointer px-2 py-2 text-center text-xs ${
                  mode === opt.id ? "hud-btn-active-amber" : ""
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Objetivo de puntos */}
        <div className="flex items-center justify-between gap-2">
          <span className="font-display text-xs font-bold tracking-wider text-hud-gold uppercase">
            Objetivo
          </span>
          <div className="flex gap-1.5">
            <button
              type="button"
              aria-pressed={targetVp === 8}
              onClick={() => setTargetVp(8)}
              className={`hud-btn min-w-[96px] cursor-pointer px-3 py-1.5 text-center text-xs ${
                targetVp === 8 ? "hud-btn-active-teal" : ""
              }`}
            >
              8 PV (Rápida)
            </button>
            <button
              type="button"
              aria-pressed={targetVp === 10}
              onClick={() => setTargetVp(10)}
              className={`hud-btn min-w-[96px] cursor-pointer px-3 py-1.5 text-center text-xs ${
                targetVp === 10 ? "hud-btn-active-teal" : ""
              }`}
            >
              10 PV (Clásica)
            </button>
          </div>
        </div>

        {/* Mapa y Seed */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-display text-xs font-bold tracking-wider text-hud-gold uppercase">
              Tablero
            </span>
            <div className="flex gap-1.5">
              <button
                type="button"
                aria-pressed={randomBoard}
                onClick={() => setRandomBoard(true)}
                className={`hud-btn min-w-[96px] cursor-pointer px-3 py-1.5 text-center text-xs ${
                  randomBoard ? "hud-btn-active-leaf" : ""
                }`}
              >
                Balanceado
              </button>
              <button
                type="button"
                aria-pressed={!randomBoard}
                onClick={() => setRandomBoard(false)}
                className={`hud-btn min-w-[96px] cursor-pointer px-3 py-1.5 text-center text-xs ${
                  !randomBoard ? "hud-btn-active-leaf" : ""
                }`}
              >
                Clásico
              </button>
            </div>
          </div>

          {randomBoard && (
            <label className="flex items-center justify-between gap-2 text-hud-warm">
              <span className="font-semibold">Seed del mapa:</span>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  inputMode="numeric"
                  value={seedText}
                  onChange={(e) => setSeedText(e.target.value)}
                  className="font-num w-28 rounded-lg border border-hud-oak-border bg-hud-deep px-2.5 py-1 text-center text-xs font-bold text-hud-cream"
                  aria-label="Seed del mapa"
                />
                <button
                  type="button"
                  onClick={randomizeSeed}
                  className="hud-btn cursor-pointer px-2.5 py-1 text-xs"
                  title="Generar otra seed aleatoria"
                >
                  Azar
                </button>
              </div>
            </label>
          )}
        </div>

        {/* Acciones */}
        <div className="mt-1 flex flex-col gap-2">
          <button
            type="button"
            onClick={handleStart}
            className="hud-btn hud-btn-active-amber font-display w-full cursor-pointer py-2.5 text-sm font-extrabold tracking-wider uppercase shadow-lg"
          >
            ¡Comenzar partida!
          </button>
          {canResume && (
            <button
              type="button"
              onClick={onResume}
              className="hud-btn w-full cursor-pointer py-1.5 text-xs"
            >
              Seguir partida actual
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
