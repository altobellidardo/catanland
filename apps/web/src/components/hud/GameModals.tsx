import { useEffect, useRef, useState } from "react";
import { totalCards, type GameCommand, type GameState, type Resource } from "@catan/game-core";
import { PLAYER_COLORS, type PlayerId } from "@catan/shared";
import { RESOURCE_LIST, RESOURCE_META, useFocusTrap } from "./hudConstants";

export function DiscardModal({
  game,
  discardPlayerId,
  discardRequired,
  onCommand,
}: {
  game: GameState;
  discardPlayerId: PlayerId;
  discardRequired: number;
  onCommand: (cmd: GameCommand) => void;
}) {
  const [discardPick, setDiscardPick] = useState<Record<Resource, number>>({
    wood: 0,
    clay: 0,
    sheep: 0,
    wheat: 0,
    ore: 0,
  });
  const modalRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setDiscardPick({ wood: 0, clay: 0, sheep: 0, wheat: 0, ore: 0 });
  }, [discardPlayerId, discardRequired]);

  useFocusTrap(modalRef, true);

  const totalPicked = RESOURCE_LIST.reduce((acc, r) => acc + discardPick[r], 0);

  const handleAuto = () => {
    const hand = { ...game.players[discardPlayerId].resources };
    const cards: Partial<Record<Resource, number>> = {};
    let left = discardRequired;
    for (const r of RESOURCE_LIST) {
      if (left <= 0) break;
      const take = Math.min(hand[r], left);
      if (take > 0) {
        cards[r] = take;
        left -= take;
      }
    }
    onCommand({ type: "DISCARD_RESOURCES", player: discardPlayerId, cards });
  };

  const handleConfirm = () => {
    if (totalPicked !== discardRequired) return;
    const cards: Partial<Record<Resource, number>> = {};
    for (const r of RESOURCE_LIST) {
      if (discardPick[r] > 0) cards[r] = discardPick[r];
    }
    onCommand({ type: "DISCARD_RESOURCES", player: discardPlayerId, cards });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="discard-modal-title"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 backdrop-blur-xs"
    >
      <div
        ref={modalRef}
        className="hud-panel hud-scroll max-h-[calc(100dvh-2rem)] w-[min(21rem,calc(100vw-1.5rem))] text-center"
      >
        <div className="hud-scroll-body flex flex-col gap-3">
          <span
            id="discard-modal-title"
            className="font-display text-base font-bold text-hud-gold uppercase"
          >
            ¡Salió un 7!
          </span>
          <p className="text-sm text-hud-warm">
            <strong>{PLAYER_COLORS[discardPlayerId].name}</strong> debe elegir{" "}
            <strong className="font-num text-hud-cream">
              {totalPicked} / {discardRequired}
            </strong>{" "}
            cartas para descartar.
          </p>

          <div className="flex flex-col gap-1.5 text-left text-xs">
            {RESOURCE_LIST.map((r) => {
              const owned = game.players[discardPlayerId].resources[r];
              if (owned === 0) return null;
              const picked = discardPick[r];
              return (
                <div
                  key={r}
                  className="flex items-center justify-between rounded-lg border border-hud-oak-border/60 bg-hud-deep/70 px-2.5 py-1.5"
                >
                  <span className="inline-flex items-center gap-1.5 font-semibold text-hud-ivory">
                    <img
                      src={`/ui/icons/${r}.webp`}
                      alt={RESOURCE_META[r].label}
                      className="h-4 w-4 object-contain"
                    />
                    {RESOURCE_META[r].label}
                    <span className="font-num text-hud-muted">({owned})</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={picked <= 0}
                      aria-label={`Quitar 1 ${RESOURCE_META[r].label}`}
                      onClick={() =>
                        setDiscardPick((prev) => ({
                          ...prev,
                          [r]: Math.max(0, prev[r] - 1),
                        }))
                      }
                      className="hud-btn h-7 w-7 cursor-pointer text-sm leading-none"
                    >
                      −
                    </button>
                    <span className="font-num w-5 text-center text-sm font-bold text-hud-cream">
                      {picked}
                    </span>
                    <button
                      type="button"
                      disabled={
                        picked >= owned || totalPicked >= discardRequired
                      }
                      aria-label={`Agregar 1 ${RESOURCE_META[r].label}`}
                      onClick={() =>
                        setDiscardPick((prev) => ({
                          ...prev,
                          [r]: Math.min(owned, prev[r] + 1),
                        }))
                      }
                      className="hud-btn h-7 w-7 cursor-pointer text-sm leading-none"
                    >
                      +
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-1 flex gap-2">
            <button
              type="button"
              disabled={totalPicked !== discardRequired}
              onClick={handleConfirm}
              className="hud-btn hud-btn-active-amber flex-1 cursor-pointer py-2 text-xs"
            >
              Confirmar ({totalPicked}/{discardRequired})
            </button>
            <button
              type="button"
              onClick={handleAuto}
              className="hud-btn cursor-pointer px-3 py-2 text-xs"
              title="Elegir automáticamente"
            >
              Auto
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function VictoryModal({
  winnerName,
  victoryPoints,
  onNewGame,
}: {
  winnerName: string;
  victoryPoints: number;
  onNewGame: (randomBoard: boolean) => void;
}) {
  const modalRef = useRef<HTMLDivElement | null>(null);
  useFocusTrap(modalRef, true);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="victory-modal-title"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 backdrop-blur-xs"
    >
      <div
        ref={modalRef}
        className="hud-panel hud-scroll w-[min(21rem,calc(100vw-1.5rem))] text-center"
      >
        <div className="hud-scroll-body flex flex-col gap-3">
          <span
            id="victory-modal-title"
            className="font-display text-xl font-extrabold text-hud-amber uppercase"
          >
            ¡Victoria de {winnerName}!
          </span>
          <span className="text-sm text-hud-warm">
            Alcanzó {victoryPoints} Puntos de Victoria.
          </span>
          <button
            type="button"
            onClick={() => onNewGame(true)}
            className="hud-btn hud-btn-active-amber cursor-pointer py-2 text-xs"
          >
            Jugar otra partida
          </button>
        </div>
      </div>
    </div>
  );
}

export function RobberVictimModal({
  game,
  victims,
  onPick,
  onCancel,
}: {
  game: GameState;
  victims: PlayerId[];
  onPick: (victim: PlayerId) => void;
  onCancel: () => void;
}) {
  const modalRef = useRef<HTMLDivElement | null>(null);
  useFocusTrap(modalRef, true);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="robber-victim-title"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 backdrop-blur-xs"
    >
      <div
        ref={modalRef}
        className="hud-panel hud-scroll w-[min(21rem,calc(100vw-1.5rem))] text-center"
      >
        <div className="hud-scroll-body flex flex-col gap-3">
          <span
            id="robber-victim-title"
            className="font-display text-base font-bold text-hud-gold uppercase"
          >
            ¿A quién le robás?
          </span>
          <p className="text-xs text-hud-warm">
            Elegí un rival adyacente para robarle 1 carta al azar.
          </p>
          <div className="flex flex-col gap-2">
            {victims.map((vid) => {
              const meta = PLAYER_COLORS[vid];
              const cardCount = totalCards(game.players[vid].resources);
              return (
                <button
                  key={vid}
                  type="button"
                  onClick={() => onPick(vid)}
                  className="hud-btn flex cursor-pointer items-center justify-between gap-2 px-3 py-2 text-xs"
                >
                  <span className="inline-flex items-center gap-2">
                    <span
                      className="h-3 w-3 shrink-0 rounded-full"
                      style={{ background: meta.hex }}
                    />
                    <span className="font-bold text-hud-ivory">{meta.name}</span>
                  </span>
                  <span className="font-num text-hud-cream">
                    {cardCount} cartas
                  </span>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="hud-btn cursor-pointer py-1.5 text-xs opacity-85"
          >
            Cancelar
          </button>
        </div>
      </div>
    </div>
  );
}

export interface RivalTradeResponse {
  playerId: PlayerId;
  status: "pending" | "accepted" | "rejected";
  reason?: string;
}

export interface OpenTradeState {
  from: PlayerId;
  give: Partial<Record<Resource, number>>;
  receive: Partial<Record<Resource, number>>;
  responses: RivalTradeResponse[];
}

export function OpenTradeModal({
  trade,
  botPlayers,
  onAccept,
  onReject,
  onCounter,
  onConfirmDeal,
  onCancel,
}: {
  trade: OpenTradeState;
  botPlayers: ReadonlySet<PlayerId>;
  onAccept: (playerId: PlayerId) => void;
  onReject: (playerId: PlayerId) => void;
  onCounter: (playerId: PlayerId) => void;
  onConfirmDeal: (partnerId: PlayerId) => void;
  onCancel: () => void;
}) {
  const modalRef = useRef<HTMLDivElement | null>(null);
  useFocusTrap(modalRef, true);
  const fromMeta = PLAYER_COLORS[trade.from];

  const renderHand = (hand: Partial<Record<Resource, number>>) => (
    <div className="flex flex-wrap items-center justify-center gap-1.5">
      {RESOURCE_LIST.filter((r) => (hand[r] ?? 0) > 0).map((r) => (
        <span
          key={r}
          className="font-num inline-flex items-center gap-1 rounded-md border border-hud-brass/60 bg-hud-deep/80 px-2 py-1 text-xs font-extrabold text-hud-cream"
        >
          <img
            src={`/ui/icons/${r}.webp`}
            alt={RESOURCE_META[r].label}
            className="h-4 w-4 object-contain"
          />
          ×{hand[r]}
        </span>
      ))}
    </div>
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="open-trade-title"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 backdrop-blur-xs"
    >
      <div
        ref={modalRef}
        className="hud-panel hud-scroll max-h-[calc(100dvh-2rem)] w-[min(23rem,calc(100vw-1.5rem))] text-center"
      >
        <div className="hud-scroll-body flex flex-col gap-3">
          <span
            id="open-trade-title"
            className="font-display text-base font-bold text-hud-gold uppercase"
          >
            Propuesta de {fromMeta.name}
          </span>

          <div className="flex flex-col gap-1.5 rounded-lg border border-hud-oak-border/50 bg-hud-deep/65 p-2.5">
            <span className="text-[11px] font-semibold text-hud-muted">
              Ofrece:
            </span>
            {renderHand(trade.give)}
            <span className="mt-1 text-[11px] font-semibold text-hud-muted">
              Pide:
            </span>
            {renderHand(trade.receive)}
          </div>

          <div className="flex flex-col gap-2 text-left">
            {trade.responses.map((resp) => {
              const meta = PLAYER_COLORS[resp.playerId];
              const isBot = botPlayers.has(resp.playerId);
              return (
                <div
                  key={resp.playerId}
                  className="flex items-center justify-between gap-2 rounded-lg border border-hud-oak-border/55 bg-hud-deep/75 px-2.5 py-2 text-xs"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ background: meta.hex }}
                    />
                    <div className="flex min-w-0 flex-col leading-tight">
                      <span className="truncate font-bold text-hud-ivory">
                        {meta.name}
                        {isBot ? " · BOT" : ""}
                      </span>
                      {resp.status === "rejected" && (
                        <span className="text-[11px] text-hud-muted">
                          Rechazó{resp.reason ? ` (${resp.reason})` : ""}
                        </span>
                      )}
                      {resp.status === "accepted" && (
                        <span className="text-[11px] font-semibold text-hud-amber">
                          ¡Aceptó la oferta!
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    {resp.status === "accepted" ? (
                      <button
                        type="button"
                        onClick={() => onConfirmDeal(resp.playerId)}
                        className="hud-btn hud-btn-active-amber cursor-pointer px-2.5 py-1 text-[11px]"
                      >
                        Cerrar trato
                      </button>
                    ) : resp.status === "pending" ? (
                      <>
                        <button
                          type="button"
                          onClick={() => onAccept(resp.playerId)}
                          className="hud-btn hud-btn-active-leaf inline-flex min-h-[36px] min-w-[36px] cursor-pointer items-center justify-center px-2 py-1 text-xs"
                          title="Aceptar"
                          aria-label={`Aceptar oferta de ${meta.name}`}
                        >
                          ✓
                        </button>
                        <button
                          type="button"
                          onClick={() => onCounter(resp.playerId)}
                          className="hud-btn hud-btn-active-teal inline-flex min-h-[36px] min-w-[36px] cursor-pointer items-center justify-center px-2 py-1 text-xs"
                          title="Contraofertar"
                          aria-label={`Contraofertar a ${meta.name}`}
                        >
                          ⇄
                        </button>
                        <button
                          type="button"
                          onClick={() => onReject(resp.playerId)}
                          className="hud-btn inline-flex min-h-[36px] min-w-[36px] cursor-pointer items-center justify-center px-2 py-1 text-xs"
                          title="Rechazar"
                          aria-label={`Rechazar oferta de ${meta.name}`}
                        >
                          ✕
                        </button>
                      </>
                    ) : (
                      <span
                        className="text-xs text-hud-muted/70"
                        aria-label="Rechazada"
                      >
                        ✕
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onCancel}
            className="hud-btn cursor-pointer py-1.5 text-xs opacity-90"
          >
            Cerrar propuesta
          </button>
        </div>
      </div>
    </div>
  );
}
