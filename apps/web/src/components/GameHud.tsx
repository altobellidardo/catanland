import { useState } from "react";
import {
  COSTS,
  totalCards,
  type GameCommand,
  type GameState,
  type Resource,
} from "@catan/game-core";
import { PLAYER_COLORS, type PlayerId } from "@catan/shared";

export type BuildMode = "none" | "road" | "settlement" | "city";

const RESOURCE_META: Record<
  Resource,
  { label: string; color: string; bg: string; short: string; glyph: string }
> = {
  wood: { label: "Madera", color: "#3e7a48", bg: "#1f3e26", short: "MAD", glyph: "▲" },
  clay: { label: "Arcilla", color: "#cc593c", bg: "#4b231a", short: "ARC", glyph: "▬" },
  sheep: { label: "Oveja", color: "#8ab65b", bg: "#31461f", short: "OVE", glyph: "●" },
  wheat: { label: "Trigo", color: "#e5a934", bg: "#4c3914", short: "TRI", glyph: "✦" },
  ore: { label: "Mineral", color: "#738294", bg: "#2b333d", short: "MIN", glyph: "◆" },
};

const RESOURCE_LIST: Resource[] = ["wood", "clay", "sheep", "wheat", "ore"];

const PHASE_LABEL: Record<GameState["phase"], string> = {
  setup_settlement: "Colocá un poblado inicial",
  setup_road: "Colocá un camino conectado",
  roll_dice: "Tirá los dados",
  discard_resources: "Descarte por 7",
  move_robber: "Mové el ladrón a otro hexágono",
  main: "Construí o comerciá",
  finished: "¡Partida terminada!",
};

export interface GameHudProps {
  game: GameState;
  buildMode: BuildMode;
  setBuildMode: (mode: BuildMode) => void;
  onCommand: (cmd: GameCommand) => void;
  onNewGame: (randomBoard: boolean) => void;
  animate: boolean;
  setAnimate: (fn: (v: boolean) => boolean) => void;
  topDown: boolean;
  setTopDown: (fn: (v: boolean) => boolean) => void;
  shadows: boolean;
  setShadows: (fn: (v: boolean) => boolean) => void;
  muted: boolean;
  setMuted: (fn: (v: boolean) => boolean) => void;
  fpsText: string | null;
  toast: string | null;
}

export function GameHud({
  game,
  buildMode,
  setBuildMode,
  onCommand,
  onNewGame,
  animate,
  setAnimate,
  topDown,
  setTopDown,
  shadows,
  setShadows,
  muted,
  setMuted,
  fpsText,
  toast,
}: GameHudProps) {
  const [showCosts, setShowCosts] = useState(false);
  const [showBuildMenu, setShowBuildMenu] = useState(false);
  const [showTrade, setShowTrade] = useState(false);
  const [tradeTab, setTradeTab] = useState<"bank" | "player">("player");
  const [partnerId, setPartnerId] = useState<PlayerId>(1);
  const [giveRes, setGiveRes] = useState<Resource>("wood");
  const [receiveRes, setReceiveRes] = useState<Resource>("ore");

  const active = game.players[game.currentPlayer];
  const activeColor = PLAYER_COLORS[game.currentPlayer];
  const pendingPlayerEntry = Object.entries(game.pendingDiscards)[0];
  const maxVp = Math.max(...game.players.map((p) => p.victoryPoints));

  const handleDiscardAuto = (playerId: PlayerId, required: number) => {
    const hand = { ...game.players[playerId].resources };
    const cards: Partial<Record<Resource, number>> = {};
    let left = required;
    for (const r of RESOURCE_LIST) {
      if (left <= 0) break;
      const take = Math.min(hand[r], left);
      if (take > 0) {
        cards[r] = take;
        left -= take;
      }
    }
    onCommand({ type: "DISCARD_RESOURCES", player: playerId, cards });
  };

  return (
    <>
      {/* TOP BAR */}
      <div className="fixed top-3 right-3 left-3 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="hud-panel hud-corners pointer-events-auto flex flex-wrap items-center gap-2.5 rounded-2xl px-4 py-2">
          <span
            className="h-3.5 w-3.5 rounded-full ring-2 ring-[#e8c675]/60"
            style={{ background: activeColor.hex }}
          />
          <div className="flex flex-col leading-tight">
            <span className="font-display text-xs font-bold tracking-wider text-[#e8c675] uppercase">
              Turno {game.turnNumber} · {activeColor.name}
            </span>
            <span className="text-xs text-[#e5d5bc]">
              {PHASE_LABEL[game.phase]}
            </span>
          </div>

          {game.lastRoll && (
            <div className="flex items-center gap-1.5 rounded-xl border border-[#c59b47]/60 bg-[#140d08]/90 px-2.5 py-1 font-mono text-xs tabular-nums">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-[#f7efdc] font-bold text-[#2b2118]">
                {game.lastRoll.die1}
              </span>
              <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-[#f7efdc] font-bold text-[#2b2118]">
                {game.lastRoll.die2}
              </span>
              <span
                className={`ml-0.5 font-bold ${
                  game.lastRoll.total === 6 || game.lastRoll.total === 8
                    ? "text-[#ef6a58]"
                    : game.lastRoll.total === 7
                      ? "text-[#eab952]"
                      : "text-[#faf6ee]"
                }`}
              >
                = {game.lastRoll.total}
              </span>
            </div>
          )}

          <button
            onClick={() => setShowCosts((v) => !v)}
            className={`hud-btn cursor-pointer px-2.5 py-1 text-xs ${
              showCosts ? "hud-btn-active-amber" : ""
            }`}
          >
            Costos
          </button>
          <button
            onClick={() => onNewGame(true)}
            className="hud-btn cursor-pointer px-2.5 py-1 text-xs"
            title="Nuevo tablero aleatorio balanceado"
          >
            Nuevo mapa
          </button>
        </div>

        {/* Right utility controls + FPS */}
        <div className="hud-panel pointer-events-auto flex items-center gap-1.5 rounded-2xl px-3 py-1.5">
          <button
            onClick={() => setAnimate((v) => !v)}
            className={`hud-btn cursor-pointer px-2.5 py-1 text-xs ${
              animate ? "hud-btn-active-amber" : ""
            }`}
          >
            Anim
          </button>
          <button
            onClick={() => setTopDown((v) => !v)}
            className={`hud-btn cursor-pointer px-2.5 py-1 text-xs ${
              topDown ? "hud-btn-active-teal" : ""
            }`}
          >
            {topDown ? "Cenital" : "Orbital"}
          </button>
          <button
            onClick={() => setShadows((v) => !v)}
            className={`hud-btn cursor-pointer px-2.5 py-1 text-xs ${
              shadows ? "hud-btn-active-leaf" : ""
            }`}
          >
            Sombras
          </button>
          <button
            onClick={() => setMuted((v) => !v)}
            className={`hud-btn cursor-pointer px-2.5 py-1 text-xs ${
              !muted ? "hud-btn-active-amber" : ""
            }`}
          >
            {muted ? "SFX OFF" : "SFX ON"}
          </button>
          {fpsText && (
            <span className="ml-1 font-mono text-xs font-semibold text-[#e8c675] tabular-nums">
              {fpsText}
            </span>
          )}
        </div>
      </div>

      {/* LEFT PLAYER STANDINGS RAIL (hidden on ultra-narrow viewports to prevent overlap) */}
      <div className="fixed top-20 left-3 z-20 hidden w-48 flex-col gap-2 sm:flex pointer-events-none">
        {game.players.map((p) => {
          const meta = PLAYER_COLORS[p.id];
          const isTurn = p.id === game.currentPlayer;
          const isLeader = p.victoryPoints > 0 && p.victoryPoints === maxVp;
          return (
            <div
              key={p.id}
              className={`hud-panel hud-corners pointer-events-auto relative overflow-hidden rounded-xl transition ${
                isTurn ? "ring-2 ring-[#eab952]" : "opacity-92"
              }`}
            >
              {/* Color banner header matching dark-mode mockup */}
              <div
                className="flex items-center justify-between px-3 py-1.5"
                style={{
                  background: `linear-gradient(90deg, ${meta.hex}cc, ${meta.hex}55)`,
                }}
              >
                <span className="text-xs font-bold tracking-wide text-[#faf6ee] drop-shadow-xs">
                  {isLeader ? "★ " : ""}
                  {meta.name}
                </span>
                <span className="font-mono text-xs font-bold text-[#fff8e6] tabular-nums">
                  {p.victoryPoints} PV
                </span>
              </div>
              <div className="flex flex-col gap-1 px-3 py-1.5">
                <div className="flex items-center justify-between font-mono text-xs text-[#cbb89d] tabular-nums">
                  <span>Cartas: {totalCards(p.resources)}</span>
                  <span>Des: {p.devCards.length}</span>
                </div>
                {(game.longestRoadOwner === p.id ||
                  game.largestArmyOwner === p.id) && (
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {game.longestRoadOwner === p.id && (
                      <span className="rounded border border-[#eab952]/50 bg-[#eab952]/18 px-1.5 py-0.5 text-[10px] font-bold text-[#f3d182]">
                        Ruta ({game.longestRoadLength})
                      </span>
                    )}
                    {game.largestArmyOwner === p.id && (
                      <span className="rounded border border-[#4db7cb]/50 bg-[#4db7cb]/18 px-1.5 py-0.5 text-[10px] font-bold text-[#8fd9e6]">
                        Ejército ({game.largestArmySize})
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* BUILDING COSTS POPOVER */}
      {showCosts && (
        <div className="hud-panel fixed top-20 right-3 z-30 w-64 rounded-2xl p-3.5 text-xs">
          <div className="mb-2.5 font-display font-bold tracking-wider text-[#e8c675] uppercase">
            Costos de construcción
          </div>
          <div className="flex flex-col gap-2 text-[#e5d5bc]">
            {[
              { name: "Camino", items: [{ r: "wood", n: 1 }, { r: "clay", n: 1 }] },
              { name: "Poblado", items: [{ r: "wood", n: 1 }, { r: "clay", n: 1 }, { r: "wheat", n: 1 }, { r: "sheep", n: 1 }] },
              { name: "Ciudad", items: [{ r: "wheat", n: 2 }, { r: "ore", n: 3 }] },
              { name: "Desarrollo", items: [{ r: "sheep", n: 1 }, { r: "wheat", n: 1 }, { r: "ore", n: 1 }] },
            ].map((row) => (
              <div key={row.name} className="flex items-center justify-between gap-2">
                <span className="font-semibold">{row.name}</span>
                <div className="flex items-center gap-1.5">
                  {row.items.map((it) => (
                    <span
                      key={it.r}
                      className="inline-flex items-center gap-0.5 rounded-md border border-white/10 bg-[#140d08]/70 px-1 py-0.5 font-mono text-[11px] tabular-nums"
                    >
                      <img
                        src={`/ui/icons/${it.r}.webp`}
                        alt={it.r}
                        className="h-4 w-4 object-contain"
                      />
                      {it.n}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ACTIVE TRADE POPOVER */}
      {showTrade && game.phase === "main" && (
        <div className="hud-panel fixed right-3 bottom-28 z-30 flex w-72 flex-col gap-2.5 rounded-2xl p-3.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-display font-bold text-[#e8c675] uppercase">
              Comercio activo
            </span>
            <button
              onClick={() => setShowTrade(false)}
              className="cursor-pointer text-[#cbb89d] hover:text-white"
            >
              ✕
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={() => setTradeTab("player")}
              className={`hud-btn cursor-pointer py-1 text-xs ${
                tradeTab === "player" ? "hud-btn-active-teal" : ""
              }`}
            >
              Con jugador
            </button>
            <button
              onClick={() => setTradeTab("bank")}
              className={`hud-btn cursor-pointer py-1 text-xs ${
                tradeTab === "bank" ? "hud-btn-active-amber" : ""
              }`}
            >
              Banco 4:1
            </button>
          </div>

          {tradeTab === "player" && (
            <label className="flex items-center justify-between gap-2">
              <span>Con:</span>
              <select
                value={partnerId}
                onChange={(e) => setPartnerId(Number(e.target.value) as PlayerId)}
                className="rounded-lg border border-[#6b4b32] bg-[#140d08] px-2 py-1 text-xs text-[#faf6ee]"
              >
                {game.players
                  .filter((p) => p.id !== game.currentPlayer)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {PLAYER_COLORS[p.id].name} ({totalCards(p.resources)} cartas)
                    </option>
                  ))}
              </select>
            </label>
          )}

          <label className="flex items-center justify-between gap-2">
            <span>{tradeTab === "bank" ? "Das 4 de:" : "Ofrecés 1 de:"}</span>
            <select
              value={giveRes}
              onChange={(e) => setGiveRes(e.target.value as Resource)}
              className="rounded-lg border border-[#6b4b32] bg-[#140d08] px-2 py-1 text-xs text-[#faf6ee]"
            >
              {RESOURCE_LIST.map((r) => (
                <option key={r} value={r}>
                  {RESOURCE_META[r].label} ({active.resources[r]})
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center justify-between gap-2">
            <span>Pedís 1 de:</span>
            <select
              value={receiveRes}
              onChange={(e) => setReceiveRes(e.target.value as Resource)}
              className="rounded-lg border border-[#6b4b32] bg-[#140d08] px-2 py-1 text-xs text-[#faf6ee]"
            >
              {RESOURCE_LIST.map((r) => (
                <option key={r} value={r}>
                  {RESOURCE_META[r].label}
                </option>
              ))}
            </select>
          </label>
          <button
            onClick={() => {
              if (tradeTab === "bank") {
                onCommand({
                  type: "BANK_TRADE",
                  player: game.currentPlayer,
                  give: giveRes,
                  receive: receiveRes,
                  ratio: 4,
                });
              } else {
                const target =
                  partnerId === game.currentPlayer
                    ? (((game.currentPlayer + 1) % game.players.length) as PlayerId)
                    : partnerId;
                onCommand({
                  type: "PLAYER_TRADE",
                  player: game.currentPlayer,
                  partner: target,
                  give: { [giveRes]: 1 },
                  receive: { [receiveRes]: 1 },
                });
              }
              setShowTrade(false);
            }}
            className="hud-btn hud-btn-active-amber cursor-pointer py-1.5 text-xs"
          >
            {tradeTab === "bank" ? "Cambiar con banco" : "Aceptar intercambio"}
          </button>
        </div>
      )}

      {/* DISCARD ON 7 MODAL */}
      {game.phase === "discard_resources" && pendingPlayerEntry && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 backdrop-blur-xs">
          <div className="hud-panel flex w-80 flex-col gap-3 rounded-2xl p-5 text-center">
            <span className="font-display text-sm font-bold text-[#e8c675] uppercase">
              ¡Salió un 7!
            </span>
            <p className="text-xs text-[#e5d5bc]">
              <strong>{PLAYER_COLORS[Number(pendingPlayerEntry[0]) as PlayerId].name}</strong>{" "}
              debe descartar <strong>{pendingPlayerEntry[1]}</strong> cartas.
            </p>
            <button
              onClick={() =>
                handleDiscardAuto(
                  Number(pendingPlayerEntry[0]) as PlayerId,
                  pendingPlayerEntry[1]
                )
              }
              className="hud-btn hud-btn-active-amber cursor-pointer py-2 text-xs"
            >
              Descartar {pendingPlayerEntry[1]} cartas
            </button>
          </div>
        </div>
      )}

      {/* VICTORY BANNER */}
      {game.phase === "finished" && game.winner !== null && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 backdrop-blur-xs">
          <div className="hud-panel flex w-80 flex-col gap-3 rounded-2xl p-6 text-center">
            <span className="font-display text-lg font-bold text-[#eab952] uppercase">
              ¡Victoria de {PLAYER_COLORS[game.winner].name}!
            </span>
            <span className="text-sm text-[#e5d5bc]">
              Alcanzó {game.players[game.winner].victoryPoints} Puntos de Victoria.
            </span>
            <button
              onClick={() => onNewGame(true)}
              className="hud-btn hud-btn-active-amber cursor-pointer py-2 text-xs"
            >
              Jugar otra partida
            </button>
          </div>
        </div>
      )}

      {/* TOAST FEEDBACK */}
      {toast && (
        <div className="hud-panel fixed top-20 left-1/2 z-30 -translate-x-1/2 rounded-full px-4 py-1.5 text-xs font-medium text-[#f5d896]">
          {toast}
        </div>
      )}

      {/* BOTTOM DOCK: TABLETOP RESOURCE CARDS + CARVED ACTIONS */}
      <div className="fixed right-3 bottom-3 left-3 z-20 flex flex-wrap items-end justify-between gap-2 pointer-events-none">
        {/* Illustrated fanned resource cards */}
        <div className="pointer-events-auto flex items-end gap-1.5">
          {RESOURCE_LIST.map((r, idx) => {
            const meta = RESOURCE_META[r];
            const count = active.resources[r];
            const tilt = (idx - 2) * 1.6;
            return (
              <div
                key={r}
                className="relative h-[106px] w-[72px] shrink-0 overflow-hidden rounded-xl border border-[#c59b47]/80 bg-[#1a120d] shadow-xl transition-transform duration-150 hover:z-10 hover:-translate-y-2.5"
                style={{ transform: `rotate(${tilt}deg)` }}
                title={meta.label}
              >
                <img
                  src={`/ui/cards/${r}.webp`}
                  alt={meta.label}
                  className="h-full w-full object-cover"
                  draggable={false}
                />
                <span className="absolute right-1 bottom-1 rounded-md border border-[#c59b47] bg-[#1a120d]/92 px-1.5 py-0.5 font-mono text-xs font-bold leading-none text-[#f8e3a8] shadow tabular-nums">
                  ×{count}
                </span>
              </div>
            );
          })}
        </div>

        {/* Carved wood action buttons + crimson wax seal */}
        <div className="pointer-events-auto relative flex items-end gap-2">
          {game.phase === "roll_dice" && (
            <button
              onClick={() =>
                onCommand({ type: "ROLL_DICE", player: game.currentPlayer })
              }
              className="hud-btn hud-btn-active-amber cursor-pointer px-5 py-3 text-sm font-bold tracking-wide uppercase shadow-xl"
            >
              Tirar dados
            </button>
          )}

          {game.phase === "main" && (
            <>
              {/* Build sub-menu popover above hammer button */}
              {showBuildMenu && (
                <div className="hud-panel hud-corners absolute right-20 bottom-20 z-30 flex flex-col gap-1.5 rounded-2xl p-2.5">
                  <button
                    onClick={() => {
                      setBuildMode(buildMode === "road" ? "none" : "road");
                      setShowBuildMenu(false);
                    }}
                    className={`hud-btn cursor-pointer px-3.5 py-1.5 text-xs ${
                      buildMode === "road" ? "hud-btn-active-teal" : ""
                    }`}
                  >
                    Camino
                  </button>
                  <button
                    onClick={() => {
                      setBuildMode(buildMode === "settlement" ? "none" : "settlement");
                      setShowBuildMenu(false);
                    }}
                    className={`hud-btn cursor-pointer px-3.5 py-1.5 text-xs ${
                      buildMode === "settlement" ? "hud-btn-active-teal" : ""
                    }`}
                  >
                    Poblado
                  </button>
                  <button
                    onClick={() => {
                      setBuildMode(buildMode === "city" ? "none" : "city");
                      setShowBuildMenu(false);
                    }}
                    className={`hud-btn cursor-pointer px-3.5 py-1.5 text-xs ${
                      buildMode === "city" ? "hud-btn-active-teal" : ""
                    }`}
                  >
                    Ciudad
                  </button>
                </div>
              )}

              <button
                onClick={() => {
                  setShowBuildMenu((v) => !v);
                  setShowTrade(false);
                }}
                className="hud-icon-btn relative cursor-pointer"
                title="Construir (Camino / Poblado / Ciudad)"
              >
                <img
                  src="/ui/buttons/build.webp"
                  alt="Construir"
                  className={`h-[68px] w-[68px] object-contain drop-shadow-lg ${
                    showBuildMenu || buildMode !== "none"
                      ? "ring-2 ring-[#eab952] rounded-xl"
                      : ""
                  }`}
                />
                <span className="absolute right-0 bottom-0 left-0 text-center font-display text-[10px] font-bold tracking-wider text-[#f3dfb0] drop-shadow">
                  {buildMode !== "none" ? buildMode.toUpperCase() : "CONSTR."}
                </span>
              </button>

              <button
                onClick={() => {
                  setShowTrade((v) => !v);
                  setShowBuildMenu(false);
                }}
                className="hud-icon-btn relative cursor-pointer"
                title="Comerciar (con jugador o banco)"
              >
                <img
                  src="/ui/buttons/trade.webp"
                  alt="Comerciar"
                  className={`h-[68px] w-[68px] object-contain drop-shadow-lg ${
                    showTrade ? "ring-2 ring-[#eab952] rounded-xl" : ""
                  }`}
                />
                <span className="absolute right-0 bottom-0 left-0 text-center font-display text-[10px] font-bold tracking-wider text-[#f3dfb0] drop-shadow">
                  COMERCIO
                </span>
              </button>

              <button
                onClick={() =>
                  onCommand({ type: "BUY_DEV_CARD", player: game.currentPlayer })
                }
                className="hud-icon-btn relative cursor-pointer"
                title={`Comprar Carta de Desarrollo (${COSTS.devCard.sheep} Oveja, ${COSTS.devCard.wheat} Trigo, ${COSTS.devCard.ore} Mineral)`}
              >
                <img
                  src="/ui/buttons/dev.webp"
                  alt="Carta de Desarrollo"
                  className="h-[68px] w-[68px] object-contain drop-shadow-lg"
                />
                <span className="absolute right-0 bottom-0 left-0 text-center font-display text-[10px] font-bold tracking-wider text-[#f3dfb0] drop-shadow">
                  CARTA
                </span>
              </button>

              <button
                onClick={() => {
                  setBuildMode("none");
                  setShowBuildMenu(false);
                  setShowTrade(false);
                  onCommand({ type: "END_TURN", player: game.currentPlayer });
                }}
                className="hud-icon-btn relative cursor-pointer"
                title="Terminar turno"
              >
                <img
                  src="/ui/buttons/end_turn.webp"
                  alt="Fin turno"
                  className="h-[76px] w-[76px] object-contain drop-shadow-xl"
                />
              </button>
            </>
          )}

          {(game.phase === "setup_settlement" ||
            game.phase === "setup_road" ||
            game.phase === "move_robber") && (
            <div className="hud-panel hud-corners rounded-2xl px-4 py-2.5 text-xs font-semibold text-[#eab952]">
              Hacé click en el tablero
            </div>
          )}
        </div>
      </div>
    </>
  );
}
