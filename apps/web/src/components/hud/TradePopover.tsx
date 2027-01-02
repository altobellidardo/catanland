import { useState } from "react";
import {
  getPlayerPortRatios,
  type GameCommand,
  type GameState,
  type Resource,
} from "@catan/game-core";
import { IconClose, RESOURCE_LIST, RESOURCE_META } from "./hudConstants";

const EMPTY_OFFER: Record<Resource, number> = {
  wood: 0,
  clay: 0,
  sheep: 0,
  wheat: 0,
  ore: 0,
};

function ResourceChipRow({
  label,
  total,
  counts,
  owned,
  ratios,
  singleSelect,
  onAdd,
  onSub,
  onClear,
}: {
  label: string;
  total?: number;
  counts: Record<Resource, number>;
  owned?: Record<Resource, number>;
  ratios?: Record<Resource, 2 | 3 | 4>;
  singleSelect?: boolean;
  onAdd: (r: Resource) => void;
  onSub?: (r: Resource) => void;
  onClear?: () => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <span className="font-display text-[11px] font-bold tracking-wider text-hud-gold uppercase">
          {label}
          {total !== undefined ? ` (${total})` : ""}
        </span>
        {!singleSelect && total !== undefined && total > 0 && onClear && (
          <button
            type="button"
            onClick={onClear}
            className="cursor-pointer text-[11px] text-hud-muted underline-offset-2 hover:text-hud-cream hover:underline"
          >
            Limpiar
          </button>
        )}
      </div>

      <div className="grid grid-cols-5 gap-1.5">
        {RESOURCE_LIST.map((r) => {
          const qty = counts[r];
          const ratio = ratios ? ratios[r] : undefined;
          const max = singleSelect
            ? ratio !== undefined
              ? ratio
              : 1
            : owned
              ? owned[r]
              : 99;
          const canSelect = singleSelect
            ? owned
              ? owned[r] >= (ratio ?? 1)
              : true
            : qty < max;

          return (
            <div key={r} className="flex flex-col items-center gap-1">
              <button
                type="button"
                disabled={!canSelect && qty === 0}
                aria-label={`${label} ${RESOURCE_META[r].label}`}
                onClick={() => {
                  if (singleSelect || canSelect) onAdd(r);
                }}
                className={`relative flex h-12 w-full cursor-pointer flex-col items-center justify-center rounded-lg border transition-transform active:scale-95 ${
                  qty > 0
                    ? "border-hud-amber bg-hud-amber/20 shadow-[0_0_8px_rgba(234,185,82,0.35)]"
                    : canSelect
                      ? "border-hud-oak-border/60 bg-hud-deep/75 hover:border-hud-brass/80"
                      : "cursor-not-allowed border-hud-oak-border/35 bg-hud-deep/40 opacity-45"
                }`}
              >
                <img
                  src={`/ui/icons/${r}.webp`}
                  alt={RESOURCE_META[r].label}
                  className="h-6 w-6 object-contain"
                />
                {owned && (
                  <span
                    className={`font-num text-[10px] font-semibold leading-none ${
                      owned[r] > 0 ? "text-hud-cream" : "text-hud-muted"
                    }`}
                  >
                    {owned[r]}
                  </span>
                )}
                {ratio !== undefined && (
                  <span
                    className={`font-num absolute -top-1.5 -left-1 rounded px-1 py-0.5 text-[10px] font-extrabold leading-none shadow ${
                      ratio < 4
                        ? "border border-hud-amber/70 bg-hud-amber/90 text-hud-ink-dark"
                        : "border border-hud-oak-border bg-hud-card text-hud-warm"
                    }`}
                  >
                    {ratio}:1
                  </span>
                )}
                {qty > 0 && !singleSelect && (
                  <span className="font-num absolute -top-1.5 -right-1.5 rounded-full border border-hud-amber bg-hud-card px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-hud-cream shadow">
                    {qty}
                  </span>
                )}
              </button>

              {!singleSelect && qty > 0 && onSub ? (
                <button
                  type="button"
                  aria-label={`Quitar 1 ${RESOURCE_META[r].label}`}
                  onClick={() => onSub(r)}
                  className="hud-btn min-h-[30px] w-full cursor-pointer text-xs leading-none sm:min-h-[26px]"
                >
                  −
                </button>
              ) : !singleSelect ? (
                <span className="h-[30px] sm:h-[26px]" aria-hidden="true" />
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function TradePopover({
  game,
  onCommand,
  onProposeOpenTrade,
  initialGive,
  initialReceive,
  onClose,
}: {
  game: GameState;
  onCommand: (cmd: GameCommand) => void;
  onProposeOpenTrade: (
    give: Partial<Record<Resource, number>>,
    receive: Partial<Record<Resource, number>>,
  ) => void;
  initialGive?: Partial<Record<Resource, number>>;
  initialReceive?: Partial<Record<Resource, number>>;
  onClose: () => void;
}) {
  const [tradeTab, setTradeTab] = useState<"bank" | "player">("player");
  const [giveRes, setGiveRes] = useState<Resource>("wood");
  const [receiveRes, setReceiveRes] = useState<Resource>("ore");
  const [giveOffer, setGiveOffer] = useState<Record<Resource, number>>(() => ({
    ...EMPTY_OFFER,
    ...initialGive,
  }));
  const [receiveOffer, setReceiveOffer] = useState<Record<Resource, number>>(
    () => ({
      ...EMPTY_OFFER,
      ...initialReceive,
    }),
  );

  const active = game.players[game.currentPlayer];
  const portRatios = getPlayerPortRatios(game, game.currentPlayer);
  const currentRatio = portRatios[giveRes];
  const totalGiveOffer = RESOURCE_LIST.reduce(
    (acc, r) => acc + giveOffer[r],
    0,
  );
  const totalReceiveOffer = RESOURCE_LIST.reduce(
    (acc, r) => acc + receiveOffer[r],
    0,
  );

  const bankGiveCounts: Record<Resource, number> = {
    ...EMPTY_OFFER,
    [giveRes]: currentRatio,
  };
  const bankReceiveCounts: Record<Resource, number> = {
    ...EMPTY_OFFER,
    [receiveRes]: 1,
  };

  return (
    <div
      data-hud-popover="true"
      role="region"
      aria-label="Comercio activo"
      className="hud-panel hud-scroll hud-landscape-popover fixed right-[max(0.75rem,env(safe-area-inset-right))] bottom-[calc(env(safe-area-inset-bottom)+11rem)] z-30 max-h-[calc(100dvh-14rem)] w-[min(23.5rem,calc(100vw-1.5rem))] text-xs sm:bottom-28 sm:max-h-[calc(100dvh-8.5rem)]"
    >
      <div className="hud-scroll-body flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <span className="font-display text-sm font-bold text-hud-gold uppercase">
            Comercio
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar comercio"
            className="cursor-pointer rounded p-1 text-hud-muted hover:text-white"
          >
            <IconClose />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => setTradeTab("player")}
            className={`hud-btn cursor-pointer py-1.5 text-xs ${
              tradeTab === "player" ? "hud-btn-active-teal" : ""
            }`}
          >
            Con jugador
          </button>
          <button
            type="button"
            onClick={() => setTradeTab("bank")}
            className={`hud-btn cursor-pointer py-1.5 text-xs ${
              tradeTab === "bank" ? "hud-btn-active-amber" : ""
            }`}
          >
            Banco / Puertos
          </button>
        </div>

        {tradeTab === "player" ? (
          <>
            <p className="text-[11px] text-hud-muted">
              Oferta abierta a la mesa: todos pueden aceptar, rechazar o
              contraofertar.
            </p>

            <ResourceChipRow
              label="Ofrecés"
              total={totalGiveOffer}
              counts={giveOffer}
              owned={active.resources}
              onAdd={(r) =>
                setGiveOffer((prev) => ({
                  ...prev,
                  [r]: Math.min(active.resources[r], prev[r] + 1),
                }))
              }
              onSub={(r) =>
                setGiveOffer((prev) => ({
                  ...prev,
                  [r]: Math.max(0, prev[r] - 1),
                }))
              }
              onClear={() => setGiveOffer(EMPTY_OFFER)}
            />

            <ResourceChipRow
              label="Pedís"
              total={totalReceiveOffer}
              counts={receiveOffer}
              onAdd={(r) =>
                setReceiveOffer((prev) => ({ ...prev, [r]: prev[r] + 1 }))
              }
              onSub={(r) =>
                setReceiveOffer((prev) => ({
                  ...prev,
                  [r]: Math.max(0, prev[r] - 1),
                }))
              }
              onClear={() => setReceiveOffer(EMPTY_OFFER)}
            />

            <button
              type="button"
              disabled={totalGiveOffer < 1 || totalReceiveOffer < 1}
              onClick={() => {
                const give: Partial<Record<Resource, number>> = {};
                const receive: Partial<Record<Resource, number>> = {};
                for (const r of RESOURCE_LIST) {
                  if (giveOffer[r] > 0) give[r] = giveOffer[r];
                  if (receiveOffer[r] > 0) receive[r] = receiveOffer[r];
                }
                onProposeOpenTrade(give, receive);
                onClose();
              }}
              className="hud-btn hud-btn-active-amber cursor-pointer py-2 text-xs"
            >
              Proponer a la mesa ({totalGiveOffer} × {totalReceiveOffer})
            </button>
          </>
        ) : (
          <>
            <ResourceChipRow
              label={`Das ${currentRatio} de ${RESOURCE_META[giveRes].label}`}
              counts={bankGiveCounts}
              owned={active.resources}
              ratios={portRatios}
              singleSelect
              onAdd={(r) => setGiveRes(r)}
            />

            <ResourceChipRow
              label={`Pedís 1 de ${RESOURCE_META[receiveRes].label}`}
              counts={bankReceiveCounts}
              singleSelect
              onAdd={(r) => setReceiveRes(r)}
            />

            <button
              type="button"
              disabled={
                active.resources[giveRes] < currentRatio ||
                giveRes === receiveRes
              }
              onClick={() => {
                onCommand({
                  type: "BANK_TRADE",
                  player: game.currentPlayer,
                  give: giveRes,
                  receive: receiveRes,
                  ratio: currentRatio,
                });
                onClose();
              }}
              className="hud-btn hud-btn-active-amber cursor-pointer py-2 text-xs"
            >
              {currentRatio < 4
                ? `Cambiar ${currentRatio}:1 en puerto`
                : "Cambiar 4:1 con banco"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
