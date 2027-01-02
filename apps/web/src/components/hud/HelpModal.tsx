import { useRef, useState } from "react";
import { IconClose, RESOURCE_META, useFocusTrap } from "./hudConstants";

export function HelpModal({
  onClose,
  initialTab = "controls",
}: {
  onClose: () => void;
  initialTab?: "controls" | "rules";
}) {
  const [tab, setTab] = useState<"controls" | "rules">(initialTab);
  const modalRef = useRef<HTMLDivElement | null>(null);
  useFocusTrap(modalRef, true);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-modal-title"
      className="fixed inset-0 z-45 flex items-center justify-center bg-black/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        ref={modalRef}
        onClick={(e) => e.stopPropagation()}
        className="hud-panel hud-scroll max-h-[calc(100dvh-2rem)] w-[min(28rem,calc(100vw-1.5rem))] text-xs"
      >
        <div className="hud-scroll-body flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span
              id="help-modal-title"
              className="font-display text-base font-bold tracking-wider text-hud-gold uppercase"
            >
              Guía de CATANLAND
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar guía"
              className="cursor-pointer rounded p-1 text-hud-muted hover:text-white"
            >
              <IconClose />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setTab("controls")}
              className={`hud-btn cursor-pointer py-1.5 text-xs ${
                tab === "controls" ? "hud-btn-active-teal" : ""
              }`}
            >
              Controles
            </button>
            <button
              type="button"
              onClick={() => setTab("rules")}
              className={`hud-btn cursor-pointer py-1.5 text-xs ${
                tab === "rules" ? "hud-btn-active-amber" : ""
              }`}
            >
              Reglas
            </button>
          </div>

          {tab === "controls" ? (
            <div className="flex flex-col gap-2.5 text-hud-warm">
              <div className="rounded-lg border border-hud-oak-border/55 bg-hud-deep/65 p-3">
                <h3 className="font-display mb-1.5 text-xs font-bold tracking-wider text-hud-gold uppercase">
                  Computadora (Mouse + Teclado)
                </h3>
                <ul className="flex flex-col gap-1.5 leading-snug">
                  <li>
                    <strong className="text-hud-cream">Arrastrar clic izq.:</strong>{" "}
                    orbitar la cámara alrededor de la isla.
                  </li>
                  <li>
                    <strong className="text-hud-cream">Rueda del mouse:</strong>{" "}
                    acercar o alejar zoom.
                  </li>
                  <li>
                    <strong className="text-hud-cream">Arrastrar clic der.:</strong>{" "}
                    desplazar el tablero.
                  </li>
                  <li>
                    <strong className="text-hud-cream">Tecla R:</strong>{" "}
                    volver al encuadre orbital inicial.
                  </li>
                  <li>
                    <strong className="text-hud-cream">Tecla Esc:</strong>{" "}
                    cerrar menús o cancelar modo de construcción.
                  </li>
                  <li>
                    <strong className="text-hud-cream">Ctrl + Shift + D:</strong>{" "}
                    abrir/cerrar modo Debug.
                  </li>
                </ul>
              </div>

              <div className="rounded-lg border border-hud-oak-border/55 bg-hud-deep/65 p-3">
                <h3 className="font-display mb-1.5 text-xs font-bold tracking-wider text-hud-gold uppercase">
                  Celular (Táctil)
                </h3>
                <ul className="flex flex-col gap-1.5 leading-snug">
                  <li>
                    <strong className="text-hud-cream">1 dedo:</strong> orbitar
                    la isla o tocar un círculo para construir.
                  </li>
                  <li>
                    <strong className="text-hud-cream">Pellizcar (2 dedos):</strong>{" "}
                    zoom y desplazamiento.
                  </li>
                  <li>
                    <strong className="text-hud-cream">Botón de mira:</strong>{" "}
                    acomoda la cámara (igual que la tecla R).
                  </li>
                  <li>
                    <strong className="text-hud-cream">Tip iPhone:</strong>{" "}
                    Compartir → <em>Agregar a pantalla de inicio</em> para jugar
                    sin barras del navegador.
                  </li>
                </ul>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-2 leading-snug text-hud-warm">
              <div className="rounded-lg border border-hud-oak-border/55 bg-hud-deep/65 p-2.5">
                <strong className="text-hud-gold">Objetivo:</strong> ser el
                primero en llegar a <strong className="text-hud-cream">8 o 10 Puntos de Victoria (PV)</strong>.
              </div>
              <div className="rounded-lg border border-hud-oak-border/55 bg-hud-deep/65 p-2.5">
                <strong className="text-hud-gold">Turnos y producción:</strong>{" "}
                tirás 2 dados; todo hexágono con ese número (si no tiene al ladrón) produce
                1 recurso por poblado y 2 por ciudad.
              </div>
              <div className="rounded-lg border border-hud-oak-border/55 bg-hud-deep/65 p-2.5">
                <strong className="text-hud-gold">Construcción:</strong>
                <ul className="mt-1 flex flex-col gap-0.5 text-[11px]">
                  <li>• <strong>Camino:</strong> 1 {RESOURCE_META.wood.label} + 1 {RESOURCE_META.clay.label}</li>
                  <li>• <strong>Poblado (+1 PV):</strong> 1 {RESOURCE_META.wood.label} + 1 {RESOURCE_META.clay.label} + 1 {RESOURCE_META.wheat.label} + 1 {RESOURCE_META.sheep.label}</li>
                  <li>• <strong>Ciudad (+2 PV):</strong> 2 {RESOURCE_META.wheat.label} + 3 {RESOURCE_META.ore.label}</li>
                  <li>• <strong>Desarrollo:</strong> 1 {RESOURCE_META.sheep.label} + 1 {RESOURCE_META.wheat.label} + 1 {RESOURCE_META.ore.label}</li>
                </ul>
              </div>
              <div className="rounded-lg border border-hud-oak-border/55 bg-hud-deep/65 p-2.5">
                <strong className="text-hud-gold">Ladrón (sale 7):</strong>{" "}
                quienes tengan 8+ cartas descartan la mitad. Movés el ladrón a otro hexágono,
                bloqueás su número y le robás 1 carta al azar a un rival adyacente.
              </div>
              <div className="rounded-lg border border-hud-oak-border/55 bg-hud-deep/65 p-2.5">
                <strong className="text-hud-gold">Comercio y puertos:</strong>{" "}
                podés lanzar una propuesta abierta a la mesa o cambiar con el banco{" "}
                <strong>4:1</strong> (o <strong>3:1</strong> / <strong>2:1</strong> si tenés un poblado en un puerto).
              </div>
              <div className="rounded-lg border border-hud-oak-border/55 bg-hud-deep/65 p-2.5">
                <strong className="text-hud-gold">Bonificaciones (+2 PV):</strong>{" "}
                <strong>Ruta más larga</strong> (≥ 5 caminos seguidos) y{" "}
                <strong>Mayor ejército</strong> (≥ 3 caballeros jugados).
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            className="hud-btn hud-btn-active-amber cursor-pointer py-2 text-xs"
          >
            ¡Entendido!
          </button>
        </div>
      </div>
    </div>
  );
}
