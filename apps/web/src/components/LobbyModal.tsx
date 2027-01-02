import { useEffect, useState } from "react";
import type { PlayerId } from "@catan/shared";
import { BrandLogo } from "./BrandLogo";
import { HelpModal } from "./hud/HelpModal";

export type GameModePreset = "vs_bots" | "duo_bots" | "hotseat";

export interface NewGameConfig {
  mode: GameModePreset;
  botPlayers: PlayerId[];
  randomBoard: boolean;
  seed: number;
  targetVp: 8 | 10;
}

const MODE_OPTIONS: Array<{
  id: GameModePreset;
  title: string;
  desc: string;
  players: string;
  bots: PlayerId[];
}> = [
  {
    id: "vs_bots",
    title: "Solo contra 3 bots",
    desc: "Partida inmediata frente a rivales IA",
    players: "1P",
    bots: [1, 2, 3],
  },
  {
    id: "duo_bots",
    title: "2 humanos y 2 bots",
    desc: "Rojo y Azul en mesa + 2 rivales IA",
    players: "2P",
    bots: [2, 3],
  },
  {
    id: "hotseat",
    title: "Mesa local",
    desc: "4 jugadores turnándose en este equipo",
    players: "4P",
    bots: [],
  },
];

function ModeIcon({ id }: { id: GameModePreset }) {
  if (id === "vs_bots") {
    return (
      <svg
        viewBox="0 0 20 20"
        fill="none"
        aria-hidden="true"
        className="h-[18px] w-[18px] shrink-0"
      >
        <circle
          cx="10"
          cy="6.5"
          r="3"
          stroke="currentColor"
          strokeWidth="1.6"
        />
        <path
          d="M4.5 16.2c.6-2.9 2.7-4.5 5.5-4.5s4.9 1.6 5.5 4.5"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (id === "duo_bots") {
    return (
      <svg
        viewBox="0 0 20 20"
        fill="none"
        aria-hidden="true"
        className="h-[18px] w-[18px] shrink-0"
      >
        <circle
          cx="7.2"
          cy="7"
          r="2.5"
          stroke="currentColor"
          strokeWidth="1.6"
        />
        <path
          d="M2.8 16c.5-2.4 2.1-3.8 4.4-3.8s3.9 1.4 4.4 3.8"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <circle
          cx="14"
          cy="7.8"
          r="2"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeOpacity="0.8"
        />
        <path
          d="M12.6 12.6c1.9.2 3.4 1.3 4 3.4"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeOpacity="0.8"
        />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className="h-[18px] w-[18px] shrink-0"
    >
      <path
        d="M10 3.2L15.8 6.6V13.4L10 16.8L4.2 13.4V6.6L10 3.2Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <circle cx="10" cy="10" r="2.1" fill="currentColor" />
    </svg>
  );
}

function ShuffleIcon() {
  return (
    <svg
      viewBox="0 0 18 18"
      fill="none"
      aria-hidden="true"
      className="h-3.5 w-3.5 shrink-0"
    >
      <path
        d="M13.5 3.5l2 2-2 2M13.5 10.5l2 2-2 2M3 5.5h2.5c1.5 0 2.6 1 3.5 3s2 3 3.5 3h3M3 12.5h2.5c1.5 0 2.6-1 3.5-3s2-3 3.5-3h3"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className="h-3.5 w-3.5 shrink-0"
    >
      <path d="M5 3.5L12.5 8L5 12.5V3.5Z" fill="currentColor" />
    </svg>
  );
}

export function LobbyModal({
  initialSeed,
  canResume,
  onStart,
  onResume,
  onReplayIntro,
  onPreviewBoard,
}: {
  initialSeed: number;
  canResume: boolean;
  onStart: (config: NewGameConfig) => void;
  onResume: () => void;
  onReplayIntro: () => void;
  onPreviewBoard?: (randomBoard: boolean, seed: number) => void;
}) {
  const [mode, setMode] = useState<GameModePreset>("vs_bots");
  const [randomBoard, setRandomBoard] = useState(true);
  const [seedText, setSeedText] = useState(String(initialSeed));
  const [targetVp, setTargetVp] = useState<8 | 10>(10);
  const [showHelp, setShowHelp] = useState(false);
  const [copiedSeed, setCopiedSeed] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (showHelp) {
        setShowHelp(false);
      } else if (canResume) {
        onResume();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [canResume, onResume, showHelp]);

  const parseSeed = (raw: string): number => {
    const parsed = Number.parseInt(raw.replace(/\D/g, ""), 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : initialSeed;
  };

  const handleBoardToggle = (nextRandom: boolean) => {
    setRandomBoard(nextRandom);
    onPreviewBoard?.(nextRandom, parseSeed(seedText));
  };

  const randomizeSeed = () => {
    const nextSeed = Math.floor(Math.random() * 900_000) + 100_000;
    setSeedText(String(nextSeed));
    onPreviewBoard?.(true, nextSeed);
  };

  const handleSeedChange = (value: string) => {
    const cleaned = value.replace(/\D/g, "").slice(0, 7);
    setSeedText(cleaned);
    const parsed = Number.parseInt(cleaned, 10);
    if (Number.isFinite(parsed) && parsed > 0) {
      onPreviewBoard?.(true, parsed);
    }
  };

  const handleStart = () => {
    const seed = parseSeed(seedText);
    const chosen = MODE_OPTIONS.find((m) => m.id === mode) ?? MODE_OPTIONS[0];
    onStart({
      mode,
      botPlayers: chosen.bots,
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
      className="pointer-events-none fixed inset-0 z-40 flex flex-col justify-end md:flex-row md:items-stretch md:justify-start"
    >
      {/* Directional scrim: preserves the live sunlit 3D island on desktop & top mobile */}
      <div
        className="lobby-scrim pointer-events-none fixed inset-0"
        aria-hidden="true"
      />

      {/* Left-docked tabletop ledger (desktop) / bottom sheet (mobile) */}
      <aside className="lobby-ledger pointer-events-auto relative z-10 flex max-h-[72dvh] w-full flex-col justify-between overflow-y-auto px-6 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:max-h-none md:w-[412px] md:max-w-[42vw] md:px-9 md:py-9">
        <div className="flex flex-col gap-6 md:my-auto">
          {/* Brand lockup */}
          <header className="flex items-center gap-3.5">
            <BrandLogo />
            <div className="flex flex-col">
              <h1
                id="lobby-title"
                className="font-display text-[2rem] leading-none font-extrabold tracking-[0.07em] text-hud-ivory uppercase drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)] md:text-[2.45rem]"
              >
                CATANLAND
              </h1>
              <p className="mt-1 text-[13px] text-hud-muted">
                Diorama hexagonal 3D · Estrategia de mesa
              </p>
            </div>
          </header>

          {/* Game mode selector */}
          <section
            className="flex flex-col gap-2"
            aria-labelledby="lobby-mode-label"
          >
            <h2
              id="lobby-mode-label"
              className="font-display text-[12px] font-bold tracking-[0.12em] text-hud-gold uppercase"
            >
              Modo de partida
            </h2>

            <div
              role="radiogroup"
              aria-labelledby="lobby-mode-label"
              className="divide-y divide-hud-oak-border/35 overflow-hidden rounded-xl border border-hud-oak-border/55 bg-hud-deep/65"
            >
              {MODE_OPTIONS.map((opt) => {
                const selected = mode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setMode(opt.id)}
                    className={`group flex w-full cursor-pointer items-center gap-3 px-3.5 py-2.5 text-left transition-colors duration-150 ${
                      selected
                        ? "bg-hud-amber/[0.13] text-hud-ivory"
                        : "text-hud-warm/90 hover:bg-hud-oak/25 hover:text-hud-ivory"
                    }`}
                  >
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors ${
                        selected
                          ? "border-hud-amber bg-hud-amber/20"
                          : "border-hud-oak-border group-hover:border-hud-brass/80"
                      }`}
                    >
                      {selected && (
                        <span className="h-2 w-2 rounded-full bg-hud-amber" />
                      )}
                    </span>

                    <span
                      className={selected ? "text-hud-gold" : "text-hud-muted"}
                    >
                      <ModeIcon id={opt.id} />
                    </span>

                    <span className="min-w-0 flex-1">
                      <span className="font-display block text-[15px] leading-tight font-bold">
                        {opt.title}
                      </span>
                      <span className="mt-0.5 block text-[12px] leading-snug text-hud-muted">
                        {opt.desc}
                      </span>
                    </span>

                    <span
                      className={`font-num shrink-0 text-xs font-bold tracking-wide ${
                        selected ? "text-hud-gold" : "text-hud-muted/75"
                      }`}
                    >
                      {opt.players}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Rules & Map configuration */}
          <section className="flex flex-col gap-3.5 border-t border-hud-oak-border/40 pt-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <span className="font-display text-[11px] font-bold tracking-[0.11em] text-hud-gold uppercase">
                  Victoria
                </span>
                <div className="grid grid-cols-2 gap-1 rounded-lg border border-hud-oak-border/55 bg-hud-deep/75 p-1">
                  <button
                    type="button"
                    aria-pressed={targetVp === 8}
                    onClick={() => setTargetVp(8)}
                    className={`cursor-pointer rounded-md px-2 py-1.5 text-center text-xs font-semibold transition-colors ${
                      targetVp === 8
                        ? "border border-hud-brass/70 bg-hud-oak text-hud-ivory shadow-[0_2px_6px_rgba(0,0,0,0.35)]"
                        : "border border-transparent text-hud-muted hover:text-hud-ivory"
                    }`}
                  >
                    8 PV
                  </button>
                  <button
                    type="button"
                    aria-pressed={targetVp === 10}
                    onClick={() => setTargetVp(10)}
                    className={`cursor-pointer rounded-md px-2 py-1.5 text-center text-xs font-semibold transition-colors ${
                      targetVp === 10
                        ? "border border-hud-brass/70 bg-hud-oak text-hud-ivory shadow-[0_2px_6px_rgba(0,0,0,0.35)]"
                        : "border border-transparent text-hud-muted hover:text-hud-ivory"
                    }`}
                  >
                    10 PV
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="font-display text-[11px] font-bold tracking-[0.11em] text-hud-gold uppercase">
                  Tablero
                </span>
                <div className="grid grid-cols-2 gap-1 rounded-lg border border-hud-oak-border/55 bg-hud-deep/75 p-1">
                  <button
                    type="button"
                    aria-pressed={randomBoard}
                    onClick={() => handleBoardToggle(true)}
                    className={`cursor-pointer rounded-md px-2 py-1.5 text-center text-xs font-semibold transition-colors ${
                      randomBoard
                        ? "border border-hud-brass/70 bg-hud-oak text-hud-ivory shadow-[0_2px_6px_rgba(0,0,0,0.35)]"
                        : "border border-transparent text-hud-muted hover:text-hud-ivory"
                    }`}
                  >
                    Balanceado
                  </button>
                  <button
                    type="button"
                    aria-pressed={!randomBoard}
                    onClick={() => handleBoardToggle(false)}
                    className={`cursor-pointer rounded-md px-2 py-1.5 text-center text-xs font-semibold transition-colors ${
                      !randomBoard
                        ? "border border-hud-brass/70 bg-hud-oak text-hud-ivory shadow-[0_2px_6px_rgba(0,0,0,0.35)]"
                        : "border border-transparent text-hud-muted hover:text-hud-ivory"
                    }`}
                  >
                    Clásico
                  </button>
                </div>
              </div>
            </div>

            {randomBoard && (
              <div className="flex items-center justify-between gap-3">
                <label
                  htmlFor="lobby-seed-input"
                  className="text-xs font-medium text-hud-warm/90"
                >
                  Semilla del mapa
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    id="lobby-seed-input"
                    type="text"
                    inputMode="numeric"
                    value={seedText}
                    onChange={(e) => handleSeedChange(e.target.value)}
                    className="font-num w-24 rounded-lg border border-hud-oak-border/70 bg-hud-deep/85 px-2.5 py-1.5 text-center text-xs font-bold text-hud-cream caret-hud-amber focus:border-hud-brass focus:outline-none"
                    aria-label="Semilla del mapa"
                  />
                  <button
                    type="button"
                    onClick={randomizeSeed}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-hud-oak-border/70 bg-hud-deep/75 px-2.5 py-1.5 text-xs font-semibold text-hud-warm transition-colors hover:border-hud-brass/75 hover:bg-hud-oak/45 hover:text-hud-ivory"
                    title="Generar otra isla aleatoria"
                  >
                    <ShuffleIcon />
                    <span>Otra</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (typeof window === "undefined") return;
                      const url = new URL(window.location.href);
                      url.searchParams.set("seed", String(parseSeed(seedText)));
                      navigator.clipboard
                        ?.writeText(url.toString())
                        .then(() => {
                          setCopiedSeed(true);
                          setTimeout(() => setCopiedSeed(false), 1600);
                        })
                        .catch(() => {});
                    }}
                    className="inline-flex cursor-pointer items-center rounded-lg border border-hud-oak-border/70 bg-hud-deep/75 px-2.5 py-1.5 text-xs font-semibold text-hud-warm transition-colors hover:border-hud-brass/75 hover:bg-hud-oak/45 hover:text-hud-ivory"
                    title="Copiar enlace con esta semilla"
                    aria-label="Copiar enlace del mapa"
                  >
                    {copiedSeed ? "✓" : "Link"}
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Primary CTA & quiet secondary actions */}
          <div className="flex flex-col gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleStart}
              className="hud-btn hud-btn-active-amber font-display w-full cursor-pointer py-3 text-[15px] font-extrabold tracking-[0.1em] uppercase shadow-[0_10px_24px_rgba(0,0,0,0.42)]"
            >
              {canResume ? "Iniciar nueva partida" : "Comenzar partida"}
            </button>

            <div className="flex items-center justify-between gap-2 pt-0.5 text-xs">
              {canResume ? (
                <button
                  type="button"
                  onClick={onResume}
                  className="cursor-pointer font-semibold text-hud-cream underline-offset-4 transition-colors hover:text-hud-ivory hover:underline"
                >
                  ← Seguir partida actual
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowHelp(true)}
                  className="cursor-pointer rounded-md px-1.5 py-1 font-medium text-hud-muted transition-colors hover:bg-hud-oak/35 hover:text-hud-ivory"
                >
                  ? Guía y reglas
                </button>
              )}

              <div className="flex items-center gap-1">
                {canResume && (
                  <button
                    type="button"
                    onClick={() => setShowHelp(true)}
                    className="cursor-pointer rounded-md px-2 py-1 font-medium text-hud-muted transition-colors hover:bg-hud-oak/35 hover:text-hud-ivory"
                  >
                    ? Guía
                  </button>
                )}
                <button
                  type="button"
                  onClick={onReplayIntro}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 font-medium text-hud-muted transition-colors hover:bg-hud-oak/35 hover:text-hud-ivory"
                >
                  <PlayIcon />
                  <span>Ver intro</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </aside>

      {showHelp && (
        <div className="pointer-events-auto">
          <HelpModal onClose={() => setShowHelp(false)} />
        </div>
      )}
    </div>
  );
}
