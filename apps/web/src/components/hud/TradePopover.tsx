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

export function TradePopover({
  game,
  onCommand,
  onClose,
}: {
  game: GameState;
  onCommand: (cmd: GameCommand) => void;
  onClose: () => void;
}) {
  const [tradeTab, setTradeTab] = useState<"bank" | "player">("player");
  const [partnerId, setPartnerId] = useState<PlayerId>(1);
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
            Comercio activo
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
              <span>Con:</span>
              <select
                value={partnerId}
                onChange={(e) =>
                  setPartnerId(Number(e.target.value) as PlayerId)
                }
                className="rounded-lg border border-hud-oak-border bg-hud-deep px-2 py-1 text-xs text-hud-ivory"
              >
                {game.players
                  .filter((p) => p.id !== game.currentPlayer)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {PLAYER_COLORS[p.id].name} ({totalCards(p.resources)}{" "}
                      cartas)
                    </option>
                  ))}
              </select>
            </label>

            <div className="flex flex-col gap-1.5">
              <span className="font-display text-[11px] font-bold tracking-wider text-hud-gold uppercase">
                Ofrecés ({totalGiveOffer})
              </span>
              {RESOURCE_LIST.map((r) => {
                const owned = active.resources[r];
                const qty = giveOffer[r];
                return (
                  <div
                    key={`give-${r}`}
                    className="flex items-center justify-between rounded-lg border border-hud-oak-border/55 bg-hud-deep/70 px-2.5 py-1"
                  >
                    <span className="inline-flex items-center gap-1.5 font-semibold text-hud-ivory">
                      <img
                        src={`/ui/icons/${r}.webp`}
                        alt={RESOURCE_META[r].label}
                        className="h-4 w-4 object-contain"
                      />
                      {RESOURCE_META[r].label}
                      <span className="font-num text-[11px] text-hud-muted">
                        ({owned})
                      </span>
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={qty <= 0}
                        aria-label={`Quitar 1 ${RESOURCE_META[r].label} ofrecido`}
                        onClick={() =>
                          setGiveOffer((prev) => ({
                            ...prev,
                            [r]: Math.max(0, prev[r] - 1),
                          }))
                        }
                        className="hud-btn h-6 w-6 cursor-pointer text-sm leading-none"
                      >
                        −
                      </button>
                      <span className="font-num w-4 text-center text-xs font-bold text-hud-cream">
                        {qty}
                      </span>
                      <button
                        type="button"
                        disabled={qty >= owned}
                        aria-label={`Agregar 1 ${RESOURCE_META[r].label} ofrecido`}
                        onClick={() =>
                          setGiveOffer((prev) => ({
                            ...prev,
                            [r]: Math.min(owned, prev[r] + 1),
                          }))
                        }
                        className="hud-btn h-6 w-6 cursor-pointer text-sm leading-none"
                      >
                        +
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="font-display text-[11px] font-bold tracking-wider text-hud-gold uppercase">
                Pedís ({totalReceiveOffer})
              </span>
              {RESOURCE_LIST.map((r) => {
                const qty = receiveOffer[r];
                return (
                  <div
                    key={`recv-${r}`}
                    className="flex items-center justify-between rounded-lg border border-hud-oak-border/55 bg-hud-deep/70 px-2.5 py-1"
                  >
                    <span className="inline-flex items-center gap-1.5 font-semibold text-hud-ivory">
                      <img
                        src={`/ui/icons/${r}.webp`}
                        alt={RESOURCE_META[r].label}
                        className="h-4 w-4 object-contain"
                      />
                      {RESOURCE_META[r].label}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={qty <= 0}
                        aria-label={`Quitar 1 ${RESOURCE_META[r].label} pedido`}
                        onClick={() =>
                          setReceiveOffer((prev) => ({
                            ...prev,
                            [r]: Math.max(0, prev[r] - 1),
                          }))
                        }
                        className="hud-btn h-6 w-6 cursor-pointer text-sm leading-none"
                      >
                        −
                      </button>
                      <span className="font-num w-4 text-center text-xs font-bold text-hud-cream">
                        {qty}
                      </span>
                      <button
                        type="button"
                        aria-label={`Agregar 1 ${RESOURCE_META[r].label} pedido`}
                        onClick={() =>
                          setReceiveOffer((prev) => ({
                            ...prev,
                            [r]: prev[r] + 1,
                          }))
                        }
                        className="hud-btn h-6 w-6 cursor-pointer text-sm leading-none"
                      >
                        +
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              disabled={totalGiveOffer < 1 || totalReceiveOffer < 1}
              onClick={() => {
                const target =
                  partnerId === game.currentPlayer
                    ? (((game.currentPlayer + 1) %
                        game.players.length) as PlayerId)
                    : partnerId;
                const give: Partial<Record<Resource, number>> = {};
                const receive: Partial<Record<Resource, number>> = {};
                for (const r of RESOURCE_LIST) {
                  if (giveOffer[r] > 0) give[r] = giveOffer[r];
                  if (receiveOffer[r] > 0) receive[r] = receiveOffer[r];
                }
                onCommand({
                  type: "PLAYER_TRADE",
                  player: game.currentPlayer,
                  partner: target,
                  give,
                  receive,
                });
                onClose();
              }}
              className="hud-btn hud-btn-active-amber cursor-pointer py-2 text-xs"
            >
              Aceptar intercambio ({totalGiveOffer} × {totalReceiveOffer})
            </button>
          </>
        ) : (
          <>
            <label className="flex items-center justify-between gap-2">
              <span>Das {currentRatio} de:</span>
              <select
                value={giveRes}
                onChange={(e) => setGiveRes(e.target.value as Resource)}
                className="rounded-lg border border-hud-oak-border bg-hud-deep px-2 py-1 text-xs text-hud-ivory"
              >
                {RESOURCE_LIST.map((r) => (
                  <option key={r} value={r}>
                    {RESOURCE_META[r].label} ({active.resources[r]}) · {portRatios[r]}:1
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
