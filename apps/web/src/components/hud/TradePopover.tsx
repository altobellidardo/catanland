import { useState } from "react";
import {
  getPlayerPortRatios,
  totalCards,
  type GameCommand,
  type GameState,
  type Resource,
} from "@catan/game-core";
import { PLAYER_COLORS, type PlayerId } from "@catan/shared";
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
  onAdd,
  onSub,
  onClear,
}: {
  label: string;
  total: number;
  counts: Record<Resource, number>;
  owned?: Record<Resource, number>;
  onAdd: (r: Resource) => void;
  onSub: (r: Resource) => void;
  onClear: () => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <span className="font-display text-[11px] font-bold tracking-wider text-hud-gold uppercase">
          {label} ({total})
        </span>
        {total > 0 && (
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
          const max = owned ? owned[r] : 99;
          const canAdd = qty < max;
          return (
            <div key={r} className="flex flex-col items-center gap-1">
              <button
                type="button"
                disabled={!canAdd && qty === 0}
                aria-label={`${label} ${RESOURCE_META[r].label}: ${qty}. Tocar para sumar`}
                onClick={() => {
                  if (canAdd) onAdd(r);
                }}
                className={`relative flex h-12 w-full cursor-pointer flex-col items-center justify-center rounded-lg border transition-transform active:scale-95 ${
                  qty > 0
                    ? "border-hud-amber bg-hud-amber/20 shadow-[0_0_8px_rgba(234,185,82,0.35)]"
                    : canAdd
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
                  <span className="font-num text-[9px] leading-none text-hud-muted">
                    {owned[r]}
                  </span>
                )}
                {qty > 0 && (
                  <span className="font-num absolute -top-1.5 -right-1.5 rounded-full border border-hud-amber bg-hud-card px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-hud-cream shadow">
                    {qty}
                  </span>
                )}
              </button>

              {qty > 0 ? (
                <button
                  type="button"
                  aria-label={`Quitar 1 ${RESOURCE_META[r].label}`}
                  onClick={() => onSub(r)}
                  className="hud-btn h-5 w-full cursor-pointer text-[11px] leading-none"
                >
                  −
                </button>
              ) : (
                <span className="h-5" aria-hidden="true" />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function TradePopover({
  game,
  botPlayers,
  onCommand,
  onProposeTrade,
  onClose,
}: {
  game: GameState;
  botPlayers: ReadonlySet<PlayerId>;
  onCommand: (cmd: GameCommand) => void;
  onProposeTrade: (
    partner: PlayerId,
    give: Partial<Record<Resource, number>>,
    receive: Partial<Record<Resource, number>>,
  ) => void;
  onClose: () => void;
}) {
  const rivals = game.players.filter((p) => p.id !== game.currentPlayer);
  const [tradeTab, setTradeTab] = useState<"bank" | "player">("player");
  const [partnerId, setPartnerId] = useState<PlayerId>(rivals[0]?.id ?? 1);
  const [giveRes, setGiveRes] = useState<Resource>("wood");
  const [receiveRes, setReceiveRes] = useState<Resource>("ore");
  const [giveOffer, setGiveOffer] =
    useState<Record<Resource, number>>(EMPTY_OFFER);
  const [receiveOffer, setReceiveOffer] =
    useState<Record<Resource, number>>(EMPTY_OFFER);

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

  const ownedPorts = RESOURCE_LIST.filter((r) => portRatios[r] < 4);
  const hasGeneric3 = RESOURCE_LIST.every((r) => portRatios[r] <= 3);
  const targetPartner =
    partnerId === game.currentPlayer ? (rivals[0]?.id ?? 1) : partnerId;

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
            <label className="flex items-center justify-between gap-2">
              <span className="text-hud-warm">Proponer a:</span>
              <select
                value={targetPartner}
                onChange={(e) => setPartnerId(Number(e.target.value) as PlayerId)}
                className="rounded-lg border border-hud-oak-border bg-hud-deep px-2 py-1 text-xs text-hud-ivory"
              >
                {rivals.map((p) => (
                  <option key={p.id} value={p.id}>
                    {PLAYER_COLORS[p.id].name}
                    {botPlayers.has(p.id) ? " (BOT)" : ""} ·{" "}
                    {totalCards(p.resources)} cartas
                  </option>
                ))}
              </select>
            </label>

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
                setGiveOffer((prev) => ({ ...prev, [r]: Math.max(0, prev[r] - 1) }))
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
                onProposeTrade(targetPartner, give, receive);
                onClose();
              }}
              className="hud-btn hud-btn-active-amber cursor-pointer py-2 text-xs"
            >
              Proponer oferta ({totalGiveOffer} × {totalReceiveOffer})
            </button>
          </>
        ) : (
          <>
            {/* Active harbor port badges */}
            <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-hud-oak-border/50 bg-hud-deep/65 px-2.5 py-1.5">
              <span className="text-[11px] font-semibold text-hud-muted">
                Puertos:
              </span>
              {ownedPorts.length === 0 ? (
                <span className="text-[11px] text-hud-muted/80">
                  Ninguno (4:1 banco)
                </span>
              ) : (
                <>
                  {hasGeneric3 && (
                    <span className="rounded bg-hud-oak/80 px-1.5 py-0.5 text-[10px] font-bold text-hud-cream">
                      3:1 General
                    </span>
                  )}
                  {RESOURCE_LIST.filter((r) => portRatios[r] === 2).map((r) => (
                    <span
                      key={r}
                      className="inline-flex items-center gap-1 rounded border border-hud-amber/70 bg-hud-amber/20 px-1.5 py-0.5 text-[10px] font-bold text-hud-cream"
                    >
                      <img
                        src={`/ui/icons/${r}.webp`}
                        alt={RESOURCE_META[r].label}
                        className="h-3 w-3 object-contain"
                      />
                      2:1 {RESOURCE_META[r].short}
                    </span>
                  ))}
                </>
              )}
            </div>

            <label className="flex items-center justify-between gap-2">
              <span>Das {currentRatio} de:</span>
              <select
                value={giveRes}
                onChange={(e) => setGiveRes(e.target.value as Resource)}
                className="rounded-lg border border-hud-oak-border bg-hud-deep px-2 py-1 text-xs text-hud-ivory"
              >
                {RESOURCE_LIST.map((r) => (
                  <option key={r} value={r}>
                    {RESOURCE_META[r].label} ({active.resources[r]}) ·{" "}
                    {portRatios[r]}:1
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center justify-between gap-2">
              <span>Pedís 1 de:</span>
              <select
                value={receiveRes}
                onChange={(e) => setReceiveRes(e.target.value as Resource)}
                className="rounded-lg border border-hud-oak-border bg-hud-deep px-2 py-1 text-xs text-hud-ivory"
              >
                {RESOURCE_LIST.map((r) => (
                  <option key={r} value={r}>
                    {RESOURCE_META[r].label}
                  </option>
                ))}
              </select>
            </label>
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
                ? `Cambiar en puerto ${currentRatio}:1`
                : "Cambiar con banco 4:1"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
