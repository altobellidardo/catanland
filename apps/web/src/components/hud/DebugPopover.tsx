import type { DebugActions } from "../../fx";
import { IconClose } from "./hudConstants";

export function DebugPopover({
  debugActions,
  onClose,
}: {
  debugActions: DebugActions;
  onClose: () => void;
}) {
  return (
    <div
      data-hud-popover="true"
      role="region"
      aria-label="Panel de debuggeo"
      className="hud-panel hud-scroll hud-landscape-popover fixed right-3 bottom-32 z-30 max-h-[calc(100dvh-8.5rem)] w-84 max-w-[calc(100vw-1.5rem)] text-xs"
    >
      <div className="hud-scroll-body flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="font-display text-sm font-bold tracking-wider text-hud-sky uppercase">
            Modo Debug
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modo debug"
            className="cursor-pointer rounded p-1 text-hud-muted hover:text-white"
          >
            <IconClose />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={debugActions.skipSetup}
            className="hud-btn hud-btn-active-teal cursor-pointer px-2 py-1 text-xs"
          >
            Saltar Setup
          </button>
          <button
            type="button"
            onClick={debugActions.grantResources}
            className="hud-btn hud-btn-active-amber cursor-pointer px-2 py-1 text-xs"
          >
            +5 Recursos
          </button>
          <button
            type="button"
            onClick={() => debugActions.forceRoll(6)}
            className="hud-btn cursor-pointer px-2 py-1 text-xs"
          >
            Tirar 6 (prod.)
          </button>
          <button
            type="button"
            onClick={() => debugActions.forceRoll(8)}
            className="hud-btn cursor-pointer px-2 py-1 text-xs"
          >
            Tirar 8 (prod.)
          </button>
          <button
            type="button"
            onClick={() => debugActions.forceRoll(7)}
            className="hud-btn cursor-pointer px-2 py-1 text-xs"
          >
            Forzar 7 (ladrón)
          </button>
          <button
            type="button"
            onClick={debugActions.moveRobberToMountain}
            className="hud-btn cursor-pointer px-2 py-1 text-xs"
          >
            Ladrón → Montaña
          </button>
          <button
            type="button"
            onClick={debugActions.nextPlayer}
            className="hud-btn cursor-pointer px-2 py-1 text-xs"
          >
            Sig. Jugador
          </button>
          <button
            type="button"
            onClick={debugActions.testBanner}
            className="hud-btn cursor-pointer px-2 py-1 text-xs"
          >
            Probar Banner
          </button>
          <button
            type="button"
            onClick={debugActions.testCollect}
            className="hud-btn cursor-pointer px-2 py-1 text-xs"
          >
            Probar Recolección
          </button>
          <button
            type="button"
            onClick={debugActions.testCaravan}
            className="hud-btn cursor-pointer px-2 py-1 text-xs"
          >
            Probar Caravana
          </button>
        </div>
        <button
          type="button"
          onClick={debugActions.forceWin}
          className="hud-btn hud-btn-active-leaf cursor-pointer py-1 text-xs"
        >
          Forzar Victoria
        </button>
      </div>
    </div>
  );
}
