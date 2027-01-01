import { useState } from "react";
import type { GameCommand, GameState, Resource } from "@catan/game-core";
import {
  DEV_CARD_META,
  DEV_CARD_ORDER,
  findTwoLegalRoadEdges,
  IconClose,
  RESOURCE_LIST,
  RESOURCE_META,
} from "./hudConstants";

export function DevCardsPopover({
  game,
  canDevCard,
  onCommand,
  onClose,
}: {
  game: GameState;
  canDevCard: boolean;
  onCommand: (cmd: GameCommand) => void;
  onClose: () => void;
}) {
  const [yopRes1, setYopRes1] = useState<Resource>("wheat");
  const [yopRes2, setYopRes2] = useState<Resource>("ore");
  const [monoRes, setMonoRes] = useState<Resource>("wood");
  const active = game.players[game.currentPlayer];

  return (
    <div
      data-hud-popover="true"
      role="region"
      aria-label="Cartas de desarrollo"
      className="hud-panel hud-scroll hud-landscape-popover fixed right-[max(0.75rem,env(safe-area-inset-right))] bottom-[calc(env(safe-area-inset-bottom)+11rem)] z-30 max-h-[calc(100dvh-14rem)] w-[min(22rem,calc(100vw-1.5rem))] text-xs sm:bottom-28 sm:max-h-[calc(100dvh-8.5rem)]"
    >
      <div className="hud-scroll-body flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <span className="font-display text-sm font-bold tracking-wider text-hud-gold uppercase">
            Cartas de desarrollo
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar cartas de desarrollo"
            className="cursor-pointer rounded p-1 text-hud-muted hover:text-white"
          >
            <IconClose />
          </button>
        </div>

        {/* Comprar nueva carta */}
        <div className="flex items-center justify-between gap-2 rounded-lg border border-hud-oak-border/70 bg-hud-deep/70 px-3 py-2">
          <div className="flex flex-col">
            <span className="font-bold text-hud-ivory">Comprar del mazo</span>
            <span className="text-[11px] text-hud-muted">
              Quedan {game.devDeck.length} · 1 Oveja, 1 Trigo, 1 Mineral
            </span>
          </div>
          <button
            type="button"
            disabled={
              game.phase !== "main" || !canDevCard || game.devDeck.length === 0
            }
            onClick={() =>
              onCommand({ type: "BUY_DEV_CARD", player: game.currentPlayer })
            }
            className="hud-btn hud-btn-active-amber cursor-pointer px-3 py-1.5 text-xs"
          >
            Comprar
          </button>
        </div>

        {/* Mano actual del jugador */}
        <div className="flex flex-col gap-2">
          {active.devCards.length === 0 ? (
            <p className="py-1 text-center text-xs text-hud-muted">
              Todavía no tenés cartas de desarrollo.
            </p>
          ) : (
            DEV_CARD_ORDER.map((kind) => {
              const owned = active.devCards.filter((c) => c === kind).length;
              if (owned === 0) return null;
              const boughtNow = active.devCardsBoughtThisTurn.filter(
                (c) => c === kind,
              ).length;
              const playableCount = owned - boughtNow;
              const meta = DEV_CARD_META[kind];
              const canPlay =
                meta.playable &&
                playableCount > 0 &&
                !game.playedDevCardThisTurn;

              return (
                <div
                  key={kind}
                  className="flex flex-col gap-1.5 rounded-lg border border-hud-oak-border/60 bg-hud-deep/65 px-3 py-2"
                >
                  <div className="flex items-center justify-between gap-2.5">
                    <img
                      src={`/ui/dev/${kind}.webp`}
                      alt={meta.name}
                      width={44}
                      height={66}
                      className="h-16 w-11 shrink-0 rounded-md border border-hud-brass/80 object-cover shadow"
                    />
                    <div className="flex min-w-0 flex-1 flex-col">
                      <span className="font-bold text-hud-cream">
                        {meta.name}{" "}
                        <span className="font-num text-hud-gold">×{owned}</span>
                      </span>
                      <span className="text-[11px] leading-snug text-hud-muted">
                        {meta.desc}
                      </span>
                    </div>
                    {meta.playable ? (
                      <button
                        type="button"
                        disabled={!canPlay}
                        onClick={() => {
                          if (kind === "knight") {
                            onCommand({
                              type: "PLAY_DEV_CARD",
                              player: game.currentPlayer,
                              card: "knight",
                            });
                          } else if (kind === "year_of_plenty") {
                            onCommand({
                              type: "PLAY_DEV_CARD",
                              player: game.currentPlayer,
                              card: "year_of_plenty",
                              resources: [yopRes1, yopRes2],
                            });
                          } else if (kind === "monopoly") {
                            onCommand({
                              type: "PLAY_DEV_CARD",
                              player: game.currentPlayer,
                              card: "monopoly",
                              resources: [monoRes],
                            });
                          } else if (kind === "road_building") {
                            const edges = findTwoLegalRoadEdges(
                              game,
                              game.currentPlayer,
                            );
                            onCommand({
                              type: "PLAY_DEV_CARD",
                              player: game.currentPlayer,
                              card: "road_building",
                              edges,
                            });
                          }
                          onClose();
                        }}
                        className="hud-btn hud-btn-active-teal cursor-pointer px-2.5 py-1 text-xs"
                      >
                        {playableCount <= 0
                          ? "Próx. turno"
                          : game.playedDevCardThisTurn
                            ? "1 por turno"
                            : "Jugar"}
                      </button>
                    ) : (
                      <span className="font-num rounded bg-hud-amber/20 px-2 py-0.5 text-[11px] font-bold text-hud-amber">
                        +1 PV
                      </span>
                    )}
                  </div>

                  {kind === "year_of_plenty" && canPlay && (
                    <div className="flex items-center gap-1.5 pt-0.5">
                      <select
                        value={yopRes1}
                        onChange={(e) => setYopRes1(e.target.value as Resource)}
                        className="flex-1 rounded border border-hud-oak-border bg-hud-deep px-1.5 py-0.5 text-[11px] text-hud-ivory"
                      >
                        {RESOURCE_LIST.map((r) => (
                          <option key={r} value={r}>
                            {RESOURCE_META[r].label}
                          </option>
                        ))}
                      </select>
                      <select
                        value={yopRes2}
                        onChange={(e) => setYopRes2(e.target.value as Resource)}
                        className="flex-1 rounded border border-hud-oak-border bg-hud-deep px-1.5 py-0.5 text-[11px] text-hud-ivory"
                      >
                        {RESOURCE_LIST.map((r) => (
                          <option key={r} value={r}>
                            {RESOURCE_META[r].label}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {kind === "monopoly" && canPlay && (
                    <div className="flex items-center gap-1.5 pt-0.5">
                      <span className="text-[11px] text-hud-muted">
                        Recurso:
                      </span>
                      <select
                        value={monoRes}
                        onChange={(e) => setMonoRes(e.target.value as Resource)}
                        className="flex-1 rounded border border-hud-oak-border bg-hud-deep px-1.5 py-0.5 text-[11px] text-hud-ivory"
                      >
                        {RESOURCE_LIST.map((r) => (
                          <option key={r} value={r}>
                            {RESOURCE_META[r].label}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
