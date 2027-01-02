import { useEffect, useState } from "react";
import type { LightingPreset } from "../Ocean";
import { IconClose } from "./hudConstants";

export function SettingsPopover({
  animate,
  setAnimate,
  topDown,
  setTopDown,
  lighting,
  setLighting,
  shadows,
  setShadows,
  muted,
  setMuted,
  ambientOn,
  setAmbientOn,
  showFps,
  setShowFps,
  showPipOverlay,
  setShowPipOverlay,
  showDebug,
  setShowDebug,
  onOpenLobby,
  onClose,
}: {
  animate: boolean;
  setAnimate: (fn: (v: boolean) => boolean) => void;
  topDown: boolean;
  setTopDown: (fn: (v: boolean) => boolean) => void;
  lighting: LightingPreset;
  setLighting: (preset: LightingPreset) => void;
  shadows: boolean;
  setShadows: (fn: (v: boolean) => boolean) => void;
  muted: boolean;
  setMuted: (fn: (v: boolean) => boolean) => void;
  ambientOn: boolean;
  setAmbientOn: (fn: (v: boolean) => boolean) => void;
  showFps: boolean;
  setShowFps: (fn: (v: boolean) => boolean) => void;
  showPipOverlay: boolean;
  setShowPipOverlay: (fn: (v: boolean) => boolean) => void;
  showDebug: boolean;
  setShowDebug: (fn: (v: boolean) => boolean) => void;
  onOpenLobby: () => void;
  onClose: () => void;
}) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const canFullscreen =
    typeof document !== "undefined" && Boolean(document.fullscreenEnabled);

  useEffect(() => {
    const onFsChange = () =>
      setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const toggleFullscreen = () => {
    if (!canFullscreen) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      document.documentElement.requestFullscreen().catch(() => {});
    }
  };

  return (
    <div
      data-hud-popover="true"
      role="region"
      aria-label="Configuraciones"
      className="hud-panel hud-scroll hud-landscape-popover fixed top-[calc(env(safe-area-inset-top)+4rem)] right-[max(0.75rem,env(safe-area-inset-right))] z-30 max-h-[calc(100dvh-5.5rem)] w-80 max-w-[calc(100vw-1.5rem)] text-xs min-[900px]:top-24"
    >
      <div className="hud-scroll-body flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <span className="font-display text-sm font-bold tracking-wider text-hud-gold uppercase">
            Configuraciones
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar configuraciones"
            className="cursor-pointer rounded p-1 text-hud-muted hover:text-white"
          >
            <IconClose />
          </button>
        </div>

        <div className="flex flex-col gap-2 text-hud-warm">
          <div className="flex items-center justify-between gap-2">
            <span>Animaciones 3D</span>
            <button
              type="button"
              aria-pressed={animate}
              onClick={() => setAnimate((v) => !v)}
              className={`hud-btn min-w-[78px] cursor-pointer px-2.5 py-1 text-center text-xs ${
                animate ? "hud-btn-active-amber" : ""
              }`}
            >
              {animate ? "Activas" : "Pausadas"}
            </button>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span>Cámara</span>
            <button
              type="button"
              aria-pressed={topDown}
              onClick={() => setTopDown((v) => !v)}
              className={`hud-btn min-w-[78px] cursor-pointer px-2.5 py-1 text-center text-xs ${
                topDown ? "hud-btn-active-teal" : ""
              }`}
            >
              {topDown ? "Cenital" : "Orbital"}
            </button>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span>Iluminación</span>
            <button
              type="button"
              onClick={() =>
                setLighting(
                  lighting === "day"
                    ? "sunset"
                    : lighting === "sunset"
                      ? "night"
                      : "day",
                )
              }
              className={`hud-btn min-w-[78px] cursor-pointer px-2.5 py-1 text-center text-xs ${
                lighting === "sunset"
                  ? "hud-btn-active-amber"
                  : lighting === "night"
                    ? "hud-btn-active-teal"
                    : ""
              }`}
            >
              {lighting === "day"
                ? "Mediodía"
                : lighting === "sunset"
                  ? "Atardecer"
                  : "Noche"}
            </button>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span>Sombras</span>
            <button
              type="button"
              aria-pressed={shadows}
              onClick={() => setShadows((v) => !v)}
              className={`hud-btn min-w-[78px] cursor-pointer px-2.5 py-1 text-center text-xs ${
                shadows ? "hud-btn-active-leaf" : ""
              }`}
            >
              {shadows ? "ON" : "OFF"}
            </button>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span>Efectos de sonido</span>
            <button
              type="button"
              aria-pressed={!muted}
              onClick={() => setMuted((v) => !v)}
              className={`hud-btn min-w-[78px] cursor-pointer px-2.5 py-1 text-center text-xs ${
                !muted ? "hud-btn-active-amber" : ""
              }`}
            >
              {muted ? "Silenciado" : "ON"}
            </button>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span>Ambiente mar</span>
            <button
              type="button"
              aria-pressed={ambientOn}
              onClick={() => setAmbientOn((v) => !v)}
              className={`hud-btn min-w-[78px] cursor-pointer px-2.5 py-1 text-center text-xs ${
                ambientOn ? "hud-btn-active-teal" : ""
              }`}
            >
              {ambientOn ? "ON" : "OFF"}
            </button>
          </div>

          {canFullscreen && (
            <div className="flex items-center justify-between gap-2">
              <span>Pantalla completa</span>
              <button
                type="button"
                aria-pressed={isFullscreen}
                onClick={toggleFullscreen}
                className={`hud-btn min-w-[78px] cursor-pointer px-2.5 py-1 text-center text-xs ${
                  isFullscreen ? "hud-btn-active-teal" : ""
                }`}
              >
                {isFullscreen ? "Activa" : "Activar"}
              </button>
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <span>Pips en vértices</span>
            <button
              type="button"
              aria-pressed={showPipOverlay}
              onClick={() => setShowPipOverlay((v) => !v)}
              className={`hud-btn min-w-[78px] cursor-pointer px-2.5 py-1 text-center text-xs ${
                showPipOverlay ? "hud-btn-active-amber" : ""
              }`}
            >
              {showPipOverlay ? "Visible" : "Oculto"}
            </button>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span>Contador FPS</span>
            <button
              type="button"
              aria-pressed={showFps}
              onClick={() => setShowFps((v) => !v)}
              className={`hud-btn min-w-[78px] cursor-pointer px-2.5 py-1 text-center text-xs ${
                showFps ? "hud-btn-active-amber" : ""
              }`}
            >
              {showFps ? "Visible" : "Oculto"}
            </button>
          </div>

          <div className="mt-1 border-t border-hud-oak-border/60 pt-2">
            <div className="flex items-center justify-between gap-2">
              <span>Modo Debug (Ctrl+Shift+D)</span>
              <button
                type="button"
                aria-pressed={showDebug}
                onClick={() => {
                  setShowDebug((v) => !v);
                  onClose();
                }}
                className={`hud-btn min-w-[78px] cursor-pointer px-2.5 py-1 text-center text-xs ${
                  showDebug ? "hud-btn-active-teal" : ""
                }`}
              >
                {showDebug ? "Activo" : "Abrir"}
              </button>
            </div>
          </div>

          <div className="border-t border-hud-oak-border/60 pt-2 sm:hidden">
            <button
              type="button"
              onClick={() => {
                onOpenLobby();
                onClose();
              }}
              className="hud-btn min-h-[40px] w-full cursor-pointer py-1.5 text-xs"
            >
              Nueva partida / Bots
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
