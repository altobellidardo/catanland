import { type RefObject, useEffect, useRef, useState } from "react";
import {
  COSTS,
  totalCards,
  type DevCardKind,
  type GameCommand,
  type GameState,
  type Resource,
} from "@catan/game-core";
import { PLAYER_COLORS, type PlayerId } from "@catan/shared";
import type { BannerEvent, CardGainPulse, DebugActions } from "../fx";
import type { LightingPreset } from "./Ocean";

export type BuildMode = "none" | "road" | "settlement" | "city";

const BUILD_MODE_LABEL: Record<Exclude<BuildMode, "none">, string> = {
  road: "CAMINO",
  settlement: "POBLADO",
  city: "CIUDAD",
};

const RESOURCE_META: Record<Resource, { label: string; short: string }> = {
  wood: { label: "Madera", short: "MAD" },
  clay: { label: "Arcilla", short: "ARC" },
  sheep: { label: "Oveja", short: "OVE" },
  wheat: { label: "Trigo", short: "TRI" },
  ore: { label: "Mineral", short: "MIN" },
};

const RESOURCE_LIST: Resource[] = ["wood", "clay", "sheep", "wheat", "ore"];

const DEV_CARD_META: Record<DevCardKind, { name: string; desc: string; playable: boolean }> = {
  knight: { name: "Caballero", desc: "Mové el ladrón y suma para Mayor ejército", playable: true },
  year_of_plenty: { name: "Año de abundancia", desc: "Elegí 2 recursos gratis del banco", playable: true },
  monopoly: { name: "Monopolio", desc: "Llevate todo de 1 recurso de los rivales", playable: true },
  road_building: { name: "2 Caminos", desc: "Construí 2 caminos gratis en tu red", playable: true },
  victory_point: { name: "Punto de Victoria", desc: "+1 PV permanente (pasiva)", playable: false },
};

const DEV_CARD_ORDER: DevCardKind[] = [
  "knight",
  "year_of_plenty",
  "monopoly",
  "road_building",
  "victory_point",
];

function findTwoLegalRoadEdges(state: GameState, player: PlayerId): string[] {
  const picked: string[] = [];
  const tempRoads = { ...state.roads };
  for (let step = 0; step < 2; step++) {
    const candidate = Object.values(state.topology.edges).find((edge) => {
      if (tempRoads[edge.id] !== undefined) return false;
      return edge.vertices.some((vId) => {
        const b = state.buildings[vId];
        if (b?.owner === player) return true;
        if (b && b.owner !== player) return false;
        const v = state.topology.vertices[vId];
        return v?.edgeIds.some((eid) => tempRoads[eid] === player) ?? false;
      });
    });
    if (!candidate) break;
    picked.push(candidate.id);
    tempRoads[candidate.id] = player;
  }
  return picked;
}

const PHASE_LABEL: Record<GameState["phase"], string> = {
  setup_settlement: "Colocá un poblado inicial",
  setup_road: "Colocá un camino conectado",
  roll_dice: "Tirá los dados",
  discard_resources: "Descarte por 7",
  move_robber: "Mové el ladrón a otro hexágono",
  main: "Construí o comerciá",
  finished: "¡Partida terminada!",
};

function canAfford(
  hand: Record<Resource, number>,
  cost: Partial<Record<Resource, number>>
): boolean {
  for (const [r, amount] of Object.entries(cost)) {
    if ((hand[r as Resource] ?? 0) < (amount ?? 0)) return false;
  }
  return true;
}

/** Traps keyboard Tab focus inside an active modal dialog. */
function useFocusTrap(containerRef: RefObject<HTMLDivElement | null>, active: boolean) {
  useEffect(() => {
    if (!active || !containerRef.current) return;
    const root = containerRef.current;
    const focusables = () =>
      Array.from(
        root.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      );

    const list = focusables();
    list[0]?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const items = focusables();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    root.addEventListener("keydown", onKeyDown);
    return () => root.removeEventListener("keydown", onKeyDown);
  }, [containerRef, active]);
}

/* --- Íconos SVG nítidos --- */
function IconGear({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M19.14 12.94c.04-.31.06-.63.06-.94s-.02-.63-.06-.94l2.03-1.58a.5.5 0 0 0 .12-.64l-1.92-3.32a.5.5 0 0 0-.61-.22l-2.39.96a7.1 7.1 0 0 0-1.63-.94l-.36-2.54a.49.49 0 0 0-.49-.42h-3.84a.49.49 0 0 0-.49.42l-.36 2.54c-.58.23-1.13.55-1.63.94l-2.39-.96a.5.5 0 0 0-.61.22L2.71 8.84a.5.5 0 0 0 .12.64l2.03 1.58c-.04.31-.06.63-.06.94s.02.63.06.94l-2.03 1.58a.5.5 0 0 0-.12.64l1.92 3.32a.5.5 0 0 0 .61.22l2.39-.96c.5.39 1.05.71 1.63.94l.36 2.54c.04.24.25.42.49.42h3.84c.24 0 .45-.18.49-.42l.36-2.54c.58-.23 1.13-.55 1.63-.94l2.39.96a.5.5 0 0 0 .61-.22l1.92-3.32a.5.5 0 0 0-.12-.64l-2.03-1.58ZM12 15.6A3.6 3.6 0 1 1 12 8.4a3.6 3.6 0 0 1 0 7.2Z" />
    </svg>
  );
}

function IconUsers({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className={className} aria-hidden="true">
      <path d="M7 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7 0a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM2.5 15.5C2.5 13 4.5 11.5 7 11.5s4.5 1.5 4.5 4v1h-9v-1Zm10.5 1v-1c0-1.1-.3-2.1-.9-2.9.6-.2 1.2-.3 1.9-.3 2 0 3.5 1.2 3.5 3.2v1H13Z" />
    </svg>
  );
}

function IconClose({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" className={className} aria-hidden="true">
      <path strokeLinecap="round" d="M4 4l8 8M12 4l-8 8" />
    </svg>
  );
}

function IconCards({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className={className} aria-hidden="true">
      <rect x="2.5" y="3.5" width="7.5" height="10" rx="1.5" />
      <path d="M6 3.5V2.5A1.5 1.5 0 0 1 7.5 1h5A1.5 1.5 0 0 1 14 2.5v8A1.5 1.5 0 0 1 12.5 12H10" />
    </svg>
  );
}

function IconScroll({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className={className} aria-hidden="true">
      <path d="M4 2.5h8.5a1.5 1.5 0 0 1 0 3H11v8H3.5a1.5 1.5 0 0 1-1.5-1.5V4a1.5 1.5 0 0 1 2-1.5Z" />
      <path strokeLinecap="round" d="M5 6.5h3.5M5 9h3.5" />
    </svg>
  );
}

function IconCrown({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" className={className} aria-hidden="true">
      <path d="M2 12.5h12l-1-7-3 2.5L8 3.5 6 8 3 5.5l-1 7Z" />
    </svg>
  );
}

function IconCameraReset({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 9V6a2 2 0 0 1 2-2h3M15 4h3a2 2 0 0 1 2 2v3M20 15v3a2 2 0 0 1-2 2h-3M9 20H6a2 2 0 0 1-2-2v-3" />
      <circle cx="12" cy="12" r="2.5" fill="currentColor" stroke="none" />
    </svg>
  );
}

function IconRoad({ className = "h-3 w-3" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" className={className} aria-hidden="true">
      <path strokeLinecap="round" d="M3 13L6 3M13 13L10 3M8 5v2M8 9.5v2" />
    </svg>
  );
}

function IconSwords({ className = "h-3 w-3" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" className={className} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 13l9-9M10 3h3v3M13 13L4 4M6 3H3v3" />
    </svg>
  );
}

export interface GameHudProps {
  game: GameState;
  botPlayers: ReadonlySet<PlayerId>;
  buildMode: BuildMode;
  setBuildMode: (mode: BuildMode) => void;
  onCommand: (cmd: GameCommand) => void;
  onNewGame: (randomBoard: boolean) => void;
  onOpenLobby: () => void;
  animate: boolean;
  setAnimate: (fn: (v: boolean) => boolean) => void;
  topDown: boolean;
  setTopDown: (fn: (v: boolean) => boolean) => void;
  onResetCamera: () => void;
  shadows: boolean;
  setShadows: (fn: (v: boolean) => boolean) => void;
  muted: boolean;
  setMuted: (fn: (v: boolean) => boolean) => void;
  ambientOn: boolean;
  setAmbientOn: (fn: (v: boolean) => boolean) => void;
  lighting: LightingPreset;
  setLighting: (preset: LightingPreset) => void;
  fpsRef: RefObject<HTMLSpanElement | null>;
  rollPulse: number;
  toast: string | null;
  banner: BannerEvent | null;
  cardGains: CardGainPulse | null;
  devReveal: { id: number; card: DevCardKind } | null;
  debugActions: DebugActions;
}

export function GameHud({
  game,
  botPlayers,
  buildMode,
  setBuildMode,
  onCommand,
  onNewGame,
  onOpenLobby,
  animate,
  setAnimate,
  topDown,
  setTopDown,
  onResetCamera,
  shadows,
  setShadows,
  muted,
  setMuted,
  ambientOn,
  setAmbientOn,
  lighting,
  setLighting,
  fpsRef,
  rollPulse,
  toast,
  banner,
  cardGains,
  devReveal,
  debugActions,
}: GameHudProps) {
  const [showCosts, setShowCosts] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showMobilePlayers, setShowMobilePlayers] = useState(false);
  const [showDebug, setShowDebug] = useState(false);
  const [showFps, setShowFps] = useState(false);
  const [isRollingDice, setIsRollingDice] = useState(false);
  const [rollingFaces, setRollingFaces] = useState<[number, number]>([1, 6]);
  const [showBuildMenu, setShowBuildMenu] = useState(false);
  const [showDevMenu, setShowDevMenu] = useState(false);
  const [yopRes1, setYopRes1] = useState<Resource>("wheat");
  const [yopRes2, setYopRes2] = useState<Resource>("ore");
  const [monoRes, setMonoRes] = useState<Resource>("wood");
  const [showTrade, setShowTrade] = useState(false);
  const [tradeTab, setTradeTab] = useState<"bank" | "player">("player");
  const [partnerId, setPartnerId] = useState<PlayerId>(1);
  const [giveRes, setGiveRes] = useState<Resource>("wood");
  const [receiveRes, setReceiveRes] = useState<Resource>("ore");
  const [giveOffer, setGiveOffer] = useState<Record<Resource, number>>({
    wood: 0,
    clay: 0,
    sheep: 0,
    wheat: 0,
    ore: 0,
  });
  const [receiveOffer, setReceiveOffer] = useState<Record<Resource, number>>({
    wood: 0,
    clay: 0,
    sheep: 0,
    wheat: 0,
    ore: 0,
  });
  const [isFullscreen, setIsFullscreen] = useState(false);
  const canFullscreen =
    typeof document !== "undefined" && Boolean(document.fullscreenEnabled);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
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

  useEffect(() => {
    if (!showTrade) {
      setGiveOffer({ wood: 0, clay: 0, sheep: 0, wheat: 0, ore: 0 });
      setReceiveOffer({ wood: 0, clay: 0, sheep: 0, wheat: 0, ore: 0 });
    }
  }, [showTrade]);

  const [discardPick, setDiscardPick] = useState<Record<Resource, number>>({
    wood: 0,
    clay: 0,
    sheep: 0,
    wheat: 0,
    ore: 0,
  });

  const discardModalRef = useRef<HTMLDivElement | null>(null);
  const victoryModalRef = useRef<HTMLDivElement | null>(null);

  const pendingPlayerEntry = Object.entries(game.pendingDiscards)[0];
  const discardPlayerId = pendingPlayerEntry
    ? (Number(pendingPlayerEntry[0]) as PlayerId)
    : null;
  const discardRequired = pendingPlayerEntry ? pendingPlayerEntry[1] : 0;

  useEffect(() => {
    setDiscardPick({ wood: 0, clay: 0, sheep: 0, wheat: 0, ore: 0 });
  }, [discardPlayerId, discardRequired]);

  useFocusTrap(discardModalRef, game.phase === "discard_resources" && pendingPlayerEntry !== undefined);
  useFocusTrap(victoryModalRef, game.phase === "finished" && game.winner !== null);

  /* Top-bar dice rolling animation synchronized with 3D dice tumble */
  useEffect(() => {
    if (rollPulse === 0) return;
    setIsRollingDice(true);
    const interval = setInterval(() => {
      setRollingFaces([
        Math.floor(Math.random() * 6) + 1,
        Math.floor(Math.random() * 6) + 1,
      ]);
    }, 85);
    const done = setTimeout(() => {
      clearInterval(interval);
      setIsRollingDice(false);
    }, 680);
    return () => {
      clearInterval(interval);
      clearTimeout(done);
    };
  }, [rollPulse]);

  /* Close popovers on Escape or click-outside */
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "d") {
        e.preventDefault();
        setShowDebug((v) => !v);
        return;
      }
      if (e.key !== "Escape") return;
      if (
        showCosts ||
        showSettings ||
        showMobilePlayers ||
        showTrade ||
        showBuildMenu ||
        showDevMenu ||
        buildMode !== "none"
      ) {
        setShowCosts(false);
        setShowSettings(false);
        setShowMobilePlayers(false);
        setShowTrade(false);
        setShowBuildMenu(false);
        setShowDevMenu(false);
        setBuildMode("none");
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest("[data-hud-popover='true']") || target.closest("[data-hud-trigger='true']")) {
        return;
      }
      if (showCosts) setShowCosts(false);
      if (showSettings) setShowSettings(false);
      if (showMobilePlayers) setShowMobilePlayers(false);
      if (showTrade) setShowTrade(false);
      if (showBuildMenu) setShowBuildMenu(false);
      if (showDevMenu) setShowDevMenu(false);
    };

    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [showCosts, showSettings, showMobilePlayers, showTrade, showBuildMenu, showDevMenu, buildMode, setBuildMode]);

  const active = game.players[game.currentPlayer];
  const activeColor = PLAYER_COLORS[game.currentPlayer];
  const isBotTurn = botPlayers.has(game.currentPlayer);
  const maxVp = Math.max(...game.players.map((p) => p.victoryPoints));
  const uniqueLeaderCount = game.players.filter((q) => q.victoryPoints === maxVp).length;

  const canRoad = canAfford(active.resources, COSTS.road);
  const canSettlement = canAfford(active.resources, COSTS.settlement);
  const canCity = canAfford(active.resources, COSTS.city);
  const canDevCard = canAfford(active.resources, COSTS.devCard);
  const canAnyBuild = canRoad || canSettlement || canCity;

  const totalPicked = RESOURCE_LIST.reduce((acc, r) => acc + discardPick[r], 0);
  const totalGiveOffer = RESOURCE_LIST.reduce((acc, r) => acc + giveOffer[r], 0);
  const totalReceiveOffer = RESOURCE_LIST.reduce((acc, r) => acc + receiveOffer[r], 0);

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

  const handleDiscardConfirm = () => {
    if (discardPlayerId === null || totalPicked !== discardRequired) return;
    const cards: Partial<Record<Resource, number>> = {};
    for (const r of RESOURCE_LIST) {
      if (discardPick[r] > 0) cards[r] = discardPick[r];
    }
    onCommand({ type: "DISCARD_RESOURCES", player: discardPlayerId, cards });
  };

  const toggleCosts = () => {
    setShowCosts((v) => !v);
    setShowSettings(false);
    setShowMobilePlayers(false);
  };

  const toggleSettings = () => {
    setShowSettings((v) => !v);
    setShowCosts(false);
    setShowMobilePlayers(false);
  };

  const toggleMobilePlayers = () => {
    setShowMobilePlayers((v) => !v);
    setShowCosts(false);
    setShowSettings(false);
  };

  const renderPlayerCard = (p: GameState["players"][number]) => {
    const meta = PLAYER_COLORS[p.id];
    const isTurn = p.id === game.currentPlayer;
    const isLeader =
      p.victoryPoints > 0 && p.victoryPoints === maxVp && uniqueLeaderCount === 1;
    return (
      <div
        key={p.id}
        data-active={isTurn}
        className="hud-player-card pointer-events-auto py-3 pr-8 pl-4 sm:pr-6"
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className="hud-ribbon-h"
            style={{
              background: `linear-gradient(180deg, ${meta.hex}, color-mix(in srgb, ${meta.hex} 68%, #000))`,
            }}
          >
            {isLeader && <IconCrown className="h-3 w-3 shrink-0 text-hud-cream" />}
            <span className="truncate">{meta.name}</span>
            {botPlayers.has(p.id) && (
              <span className="rounded bg-black/35 px-1 text-[9px] font-bold tracking-wider text-hud-cream/90">
                BOT
              </span>
            )}
            {isTurn && (
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full bg-hud-cream"
                aria-label="Turno actual"
              />
            )}
          </span>
          <span className="font-num whitespace-nowrap text-sm font-extrabold text-hud-cream">
            {p.victoryPoints} PV
          </span>
        </div>

        <div className="font-num mt-1.5 flex items-center justify-end gap-3 pr-0.5 text-xs font-semibold text-hud-muted">
          <span className="inline-flex items-center gap-1" title="Cartas de recurso">
            <IconCards className="h-3.5 w-3.5 text-hud-brass" />
            {totalCards(p.resources)}
          </span>
          <span className="inline-flex items-center gap-1" title="Cartas de desarrollo">
            <IconScroll className="h-3.5 w-3.5 text-hud-brass" />
            {p.devCards.length}
          </span>
        </div>

        {(game.longestRoadOwner === p.id || game.largestArmyOwner === p.id) && (
          <div className="mt-1.5 flex flex-wrap gap-1.5 pl-1">
            {game.longestRoadOwner === p.id && (
              <span className="hud-badge-hex text-hud-road">
                <IconRoad /> Ruta ({game.longestRoadLength})
              </span>
            )}
            {game.largestArmyOwner === p.id && (
              <span className="hud-badge-hex text-hud-sky">
                <IconSwords /> Ejército ({game.largestArmySize})
              </span>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      {/* TOP BAR ILUSTRADA */}
      <header className="pointer-events-none fixed top-0 right-0 left-0 z-20 flex justify-center px-[max(0.5rem,env(safe-area-inset-right))] pt-[env(safe-area-inset-top)] pl-[max(0.5rem,env(safe-area-inset-left))] sm:px-3">
        <div className="hud-topbar pointer-events-auto">
          {/* Turno */}
          <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
            <span
              className="h-3.5 w-3.5 shrink-0 rounded-full ring-2 ring-hud-gold/65"
              style={{ background: activeColor.hex }}
            />
            <div className="flex min-w-0 flex-col leading-tight">
              <span className="font-display truncate text-sm font-bold tracking-wide text-hud-ivory sm:text-base">
                Turno {game.turnNumber} · {activeColor.name}
                <span className="font-num ml-1.5 text-xs font-bold text-hud-gold sm:hidden">
                  ({active.victoryPoints} PV)
                </span>
              </span>
              <span className="truncate text-xs text-hud-muted">
                {PHASE_LABEL[game.phase]}
              </span>
            </div>
          </div>

          {/* Medallón central de dados (ancho/alto reservados para evitar CLS) */}
          <div className="flex justify-center">
            <div className="hud-medallion min-h-[44px] min-w-[54px]">
              {isRollingDice ? (
                <>
                  <div className="hud-dice tabular-nums">
                    <span className="hud-die hud-die-rolling">{rollingFaces[0]}</span>
                    <span className="hud-die hud-die-rolling">{rollingFaces[1]}</span>
                  </div>
                  <span className="hud-dice-banner text-hud-amber">…</span>
                </>
              ) : game.lastRoll ? (
                <>
                  <div className="hud-dice tabular-nums">
                    <span className="hud-die">{game.lastRoll.die1}</span>
                    <span className="hud-die">{game.lastRoll.die2}</span>
                  </div>
                  <span
                    key={rollPulse}
                    className={`hud-dice-banner ${
                      game.lastRoll.total === 6 || game.lastRoll.total === 8
                        ? "text-hud-coral"
                        : game.lastRoll.total === 7
                          ? "text-hud-amber"
                          : "text-hud-ivory"
                    }`}
                  >
                    {game.lastRoll.total}
                  </span>
                </>
              ) : (
                <span className="font-display text-lg font-extrabold text-hud-muted/75" aria-label="Sin tirada">
                  X
                </span>
              )}
            </div>
          </div>

          {/* Utilidades (touch targets >=40px en móvil, compactos en desktop) */}
          <div className="flex flex-nowrap items-center justify-end gap-1.5" data-hud-trigger="true">
            <button
              type="button"
              onClick={toggleMobilePlayers}
              aria-expanded={showMobilePlayers}
              aria-label="Puntaje de jugadores"
              className={`hud-btn hud-landscape-show inline-flex min-h-[40px] min-w-[40px] cursor-pointer items-center justify-center px-2 py-1 text-xs sm:hidden ${
                showMobilePlayers ? "hud-btn-active-amber" : ""
              }`}
            >
              <IconUsers className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={toggleCosts}
              aria-expanded={showCosts}
              className={`hud-btn min-h-[40px] cursor-pointer px-3 py-1.5 text-xs sm:min-h-0 sm:px-2.5 sm:py-1 ${
                showCosts ? "hud-btn-active-amber" : ""
              }`}
            >
              Costos
            </button>
            <button
              type="button"
              onClick={onOpenLobby}
              className="hud-btn hidden cursor-pointer px-2.5 py-1 text-xs sm:inline-flex"
              title="Cambiar modo de partida, bots, objetivo o seed"
            >
              Nueva partida
            </button>
            <button
              type="button"
              onClick={toggleSettings}
              aria-expanded={showSettings}
              aria-label="Configuraciones"
              title="Configuraciones"
              className={`hud-btn inline-flex min-h-[40px] min-w-[40px] cursor-pointer items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs sm:min-h-0 sm:min-w-0 sm:py-1 ${
                showSettings ? "hud-btn-active-amber" : ""
              }`}
            >
              <IconGear className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
              <span className="hidden md:inline">Ajustes</span>
            </button>
            <span
              ref={fpsRef}
              className={`font-num ml-1 hidden whitespace-nowrap text-xs font-bold text-hud-gold md:inline ${
                showFps ? "" : "!hidden"
              }`}
              aria-label="Cuadros por segundo"
            >
              -- FPS
            </span>
          </div>
        </div>
      </header>

      {/* EVENT TRANSITION BANNER */}
      {banner && (
        <div key={banner.id} className="hud-event-banner" role="status" aria-live="polite">
          <div
            className="font-display text-lg font-extrabold tracking-wider uppercase drop-shadow"
            style={{ color: banner.accent ?? "var(--color-hud-cream)" }}
          >
            {banner.title}
          </div>
          {banner.subtitle && (
            <div className="mt-0.5 text-xs font-medium text-hud-warm">
              {banner.subtitle}
            </div>
          )}
        </div>
      )}

      {/* DEV CARD REVEAL POPUP (cuando comprás una carta de desarrollo) */}
      {devReveal && (
        <div
          key={devReveal.id}
          className="pointer-events-none fixed top-1/2 left-1/2 z-35 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-2"
        >
          <div className="hud-card-collected overflow-hidden rounded-xl border-2 border-hud-amber bg-hud-card shadow-2xl">
            <img
              src={`/ui/dev/${devReveal.card}.webp`}
              alt={DEV_CARD_META[devReveal.card].name}
              width={128}
              height={196}
              className="h-[196px] w-[128px] object-cover"
            />
          </div>
          <span className="hud-panel rounded-full px-3.5 py-1 font-display text-xs font-extrabold tracking-wide text-hud-cream uppercase">
            {DEV_CARD_META[devReveal.card].name}
          </span>
        </div>
      )}

      {/* LEFT PLAYER STANDINGS RAIL (desktop / tablet) */}
      <aside
        aria-label="Puntaje de jugadores"
        className="hud-landscape-hide pointer-events-none fixed top-16 left-3 z-20 hidden w-52 flex-col gap-2.5 sm:flex min-[900px]:top-24"
      >
        {game.players.map(renderPlayerCard)}
      </aside>

      {/* MOBILE / LANDSCAPE PLAYERS FLOATING PLAQUES (sin pergamino ni botón X) */}
      {showMobilePlayers && (
        <div
          data-hud-popover="true"
          role="region"
          aria-label="Puntaje de jugadores"
          className="hud-landscape-players fixed top-[calc(env(safe-area-inset-top)+3.5rem)] left-[max(0.5rem,env(safe-area-inset-left))] z-30 flex w-44 max-w-[74vw] flex-col gap-2"
        >
          {game.players.map(renderPlayerCard)}
        </div>
      )}

      {/* SETTINGS SUBMENU POPOVER */}
      {showSettings && (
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
              onClick={() => setShowSettings(false)}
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
                    lighting === "day" ? "sunset" : lighting === "sunset" ? "night" : "day"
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
                {lighting === "day" ? "Mediodía" : lighting === "sunset" ? "Atardecer" : "Noche"}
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
                    setShowSettings(false);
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
                  setShowSettings(false);
                }}
                className="hud-btn min-h-[40px] w-full cursor-pointer py-1.5 text-xs"
              >
                Nueva partida / Bots
              </button>
            </div>
          </div>
          </div>
        </div>
      )}

      {/* DEBUG PANEL (persiste hasta cerrarlo manualmente) */}
      {showDebug && (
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
              onClick={() => setShowDebug(false)}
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
      )}

      {/* BUILDING COSTS POPOVER */}
      {showCosts && (
        <div
          data-hud-popover="true"
          role="region"
          aria-label="Costos de construcción"
          className="hud-panel hud-scroll hud-landscape-popover fixed top-[calc(env(safe-area-inset-top)+4rem)] right-[max(0.75rem,env(safe-area-inset-right))] z-30 max-h-[calc(100dvh-5.5rem)] w-[min(23rem,calc(100vw-1.5rem))] text-xs min-[900px]:top-24"
        >
          <div className="hud-scroll-body">
          <div className="mb-3 flex items-center justify-between">
            <span className="font-display text-sm font-bold tracking-wider text-hud-gold uppercase">
              Costos de construcción
            </span>
            <button
              type="button"
              onClick={() => setShowCosts(false)}
              aria-label="Cerrar costos"
              className="cursor-pointer rounded p-1 text-hud-muted hover:text-white"
            >
              <IconClose />
            </button>
          </div>
          <div className="flex flex-col gap-2.5 text-hud-warm">
            {[
              { name: "Camino", items: [{ r: "wood", n: 1 }, { r: "clay", n: 1 }] },
              {
                name: "Poblado",
                items: [
                  { r: "wood", n: 1 },
                  { r: "clay", n: 1 },
                  { r: "wheat", n: 1 },
                  { r: "sheep", n: 1 },
                ],
              },
              { name: "Ciudad", items: [{ r: "wheat", n: 2 }, { r: "ore", n: 3 }] },
              {
                name: "Desarrollo",
                items: [
                  { r: "sheep", n: 1 },
                  { r: "wheat", n: 1 },
                  { r: "ore", n: 1 },
                ],
              },
            ].map((row) => (
              <div key={row.name} className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold">{row.name}</span>
                <div className="flex items-center gap-1.5">
                  {row.items.map((it) => (
                    <span
                      key={it.r}
                      title={RESOURCE_META[it.r as Resource].label}
                      className="font-num inline-flex items-center gap-1 rounded-lg border border-hud-brass/45 bg-hud-deep/85 px-2 py-1 text-sm font-extrabold text-hud-cream"
                    >
                      <img
                        src={`/ui/icons/${it.r}.webp`}
                        alt={RESOURCE_META[it.r as Resource].label}
                        width={24}
                        height={24}
                        className="h-6 w-6 object-contain drop-shadow"
                      />
                      {it.n}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
          </div>
        </div>
      )}

      {/* DEV CARDS POPOVER (comprar + ver y jugar cartas de desarrollo) */}
      {showDevMenu && (game.phase === "main" || game.phase === "roll_dice") && !isBotTurn && (
        <div
          data-hud-popover="true"
          role="region"
          aria-label="Cartas de desarrollo"
          className="hud-panel hud-scroll hud-landscape-popover fixed right-[max(0.75rem,env(safe-area-inset-right))] bottom-[calc(env(safe-area-inset-bottom)+6.5rem)] z-30 max-h-[calc(100dvh-8.5rem)] w-[min(22rem,calc(100vw-1.5rem))] text-xs"
        >
          <div className="hud-scroll-body flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="font-display text-sm font-bold tracking-wider text-hud-gold uppercase">
              Cartas de desarrollo
            </span>
            <button
              type="button"
              onClick={() => setShowDevMenu(false)}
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
              disabled={game.phase !== "main" || !canDevCard || game.devDeck.length === 0}
              onClick={() => onCommand({ type: "BUY_DEV_CARD", player: game.currentPlayer })}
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
                const boughtNow = active.devCardsBoughtThisTurn.filter((c) => c === kind).length;
                const playableCount = owned - boughtNow;
                const meta = DEV_CARD_META[kind];
                const canPlay = meta.playable && playableCount > 0 && !game.playedDevCardThisTurn;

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
                          {meta.name} <span className="font-num text-hud-gold">×{owned}</span>
                        </span>
                        <span className="text-[11px] leading-snug text-hud-muted">{meta.desc}</span>
                      </div>
                      {meta.playable ? (
                        <button
                          type="button"
                          disabled={!canPlay}
                          onClick={() => {
                            if (kind === "knight") {
                              onCommand({ type: "PLAY_DEV_CARD", player: game.currentPlayer, card: "knight" });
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
                              const edges = findTwoLegalRoadEdges(game, game.currentPlayer);
                              onCommand({
                                type: "PLAY_DEV_CARD",
                                player: game.currentPlayer,
                                card: "road_building",
                                edges,
                              });
                            }
                            setShowDevMenu(false);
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
                        <span className="text-[11px] text-hud-muted">Recurso:</span>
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
      )}

      {/* ACTIVE TRADE POPOVER */}
      {showTrade && game.phase === "main" && (
        <div
          data-hud-popover="true"
          role="region"
          aria-label="Comercio activo"
          className="hud-panel hud-scroll hud-landscape-popover fixed right-[max(0.75rem,env(safe-area-inset-right))] bottom-[calc(env(safe-area-inset-bottom)+6.5rem)] z-30 max-h-[calc(100dvh-8.5rem)] w-[min(23.5rem,calc(100vw-1.5rem))] text-xs"
        >
          <div className="hud-scroll-body flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="font-display text-sm font-bold text-hud-gold uppercase">
              Comercio activo
            </span>
            <button
              type="button"
              onClick={() => setShowTrade(false)}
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
              Banco 4:1
            </button>
          </div>

          {tradeTab === "player" ? (
            <>
              <label className="flex items-center justify-between gap-2">
                <span>Con:</span>
                <select
                  value={partnerId}
                  onChange={(e) => setPartnerId(Number(e.target.value) as PlayerId)}
                  className="rounded-lg border border-hud-oak-border bg-hud-deep px-2 py-1 text-xs text-hud-ivory"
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

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-display text-[11px] font-bold tracking-wider text-hud-gold uppercase">
                    Ofrecés ({totalGiveOffer})
                  </span>
                </div>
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
                        <span className="font-num text-[11px] text-hud-muted">({owned})</span>
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={qty <= 0}
                          aria-label={`Quitar 1 ${RESOURCE_META[r].label} ofrecido`}
                          onClick={() =>
                            setGiveOffer((prev) => ({ ...prev, [r]: Math.max(0, prev[r] - 1) }))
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
                            setGiveOffer((prev) => ({ ...prev, [r]: Math.min(owned, prev[r] + 1) }))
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
                <div className="flex items-center justify-between">
                  <span className="font-display text-[11px] font-bold tracking-wider text-hud-gold uppercase">
                    Pedís ({totalReceiveOffer})
                  </span>
                </div>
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
                            setReceiveOffer((prev) => ({ ...prev, [r]: Math.max(0, prev[r] - 1) }))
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
                            setReceiveOffer((prev) => ({ ...prev, [r]: prev[r] + 1 }))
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
                      ? (((game.currentPlayer + 1) % game.players.length) as PlayerId)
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
                  setShowTrade(false);
                }}
                className="hud-btn hud-btn-active-amber cursor-pointer py-2 text-xs"
              >
                Aceptar intercambio ({totalGiveOffer} × {totalReceiveOffer})
              </button>
            </>
          ) : (
            <>
              <label className="flex items-center justify-between gap-2">
                <span>Das 4 de:</span>
                <select
                  value={giveRes}
                  onChange={(e) => setGiveRes(e.target.value as Resource)}
                  className="rounded-lg border border-hud-oak-border bg-hud-deep px-2 py-1 text-xs text-hud-ivory"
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
                disabled={active.resources[giveRes] < 4 || giveRes === receiveRes}
                onClick={() => {
                  onCommand({
                    type: "BANK_TRADE",
                    player: game.currentPlayer,
                    give: giveRes,
                    receive: receiveRes,
                    ratio: 4,
                  });
                  setShowTrade(false);
                }}
                className="hud-btn hud-btn-active-amber cursor-pointer py-2 text-xs"
              >
                Cambiar con banco
              </button>
            </>
          )}
          </div>
        </div>
      )}

      {/* DISCARD ON 7 MODAL (solo para jugadores humanos; los bots descartan solos) */}
      {game.phase === "discard_resources" &&
        discardPlayerId !== null &&
        !botPlayers.has(discardPlayerId) && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="discard-modal-title"
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 backdrop-blur-xs"
        >
          <div
            ref={discardModalRef}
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
                          setDiscardPick((prev) => ({ ...prev, [r]: Math.max(0, prev[r] - 1) }))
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
                        disabled={picked >= owned || totalPicked >= discardRequired}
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
                onClick={handleDiscardConfirm}
                className="hud-btn hud-btn-active-amber flex-1 cursor-pointer py-2 text-xs"
              >
                Confirmar ({totalPicked}/{discardRequired})
              </button>
              <button
                type="button"
                onClick={() => handleDiscardAuto(discardPlayerId, discardRequired)}
                className="hud-btn cursor-pointer px-3 py-2 text-xs"
                title="Elegir automáticamente"
              >
                Auto
              </button>
            </div>
            </div>
          </div>
        </div>
      )}

      {/* VICTORY MODAL (con focus-trap) */}
      {game.phase === "finished" && game.winner !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="victory-modal-title"
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 backdrop-blur-xs"
        >
          <div
            ref={victoryModalRef}
            className="hud-panel hud-scroll w-[min(21rem,calc(100vw-1.5rem))] text-center"
          >
            <div className="hud-scroll-body flex flex-col gap-3">
            <span
              id="victory-modal-title"
              className="font-display text-xl font-extrabold text-hud-amber uppercase"
            >
              ¡Victoria de {PLAYER_COLORS[game.winner].name}!
            </span>
            <span className="text-sm text-hud-warm">
              Alcanzó {game.players[game.winner].victoryPoints} Puntos de Victoria.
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
      )}

      {/* TOAST FEEDBACK */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="hud-panel fixed top-16 left-1/2 z-30 -translate-x-1/2 rounded-full px-4 py-1.5 text-xs font-semibold text-hud-cream min-[900px]:top-24"
        >
          {toast}
        </div>
      )}

      {/* MOBILE / LANDSCAPE CAMERA RESET BUTTON (equivalente a tecla R) */}
      <button
        type="button"
        onClick={onResetCamera}
        aria-label="Acomodar cámara"
        title="Acomodar cámara (R)"
        className="hud-btn hud-landscape-show fixed right-[max(0.75rem,env(safe-area-inset-right))] bottom-[calc(env(safe-area-inset-bottom)+6.5rem)] z-20 inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full opacity-90 sm:hidden"
      >
        <IconCameraReset className="h-4.5 w-4.5 text-hud-gold" />
      </button>

      {/* BOTTOM DOCK: TABLETOP RESOURCE CARDS + CARVED ACTIONS */}
      <div className="pointer-events-none fixed right-[max(0.5rem,env(safe-area-inset-right))] bottom-[max(0.5rem,env(safe-area-inset-bottom))] left-[max(0.5rem,env(safe-area-inset-left))] z-20 flex flex-wrap items-end justify-between gap-2 sm:right-3 sm:bottom-3 sm:left-3">
        {/* Illustrated fanned resource cards */}
        <div className="pointer-events-auto flex items-end gap-1 sm:gap-1.5">
          {RESOURCE_LIST.map((r, idx) => {
            const meta = RESOURCE_META[r];
            const count = active.resources[r];
            const gain = cardGains?.gains[r] ?? 0;
            const tilt = (idx - 2) * 1.5;
            return (
              <div
                key={r}
                className="relative"
                style={{ transform: `rotate(${tilt}deg)` }}
              >
                {gain > 0 && (
                  <span
                    key={`${cardGains?.id}-${r}`}
                    className="hud-card-gain-pop font-num pointer-events-none absolute -top-6 left-1/2 z-20 rounded-full border border-hud-amber bg-hud-card/95 px-2 py-0.5 text-xs font-extrabold text-hud-cream shadow-lg"
                  >
                    +{gain}
                  </span>
                )}
                <div
                  key={gain > 0 ? `pulse-${cardGains?.id}-${r}` : `idle-${r}`}
                  className={`hud-landscape-card relative h-[86px] w-[58px] shrink-0 overflow-hidden rounded-xl border border-hud-brass/80 bg-hud-card shadow-xl transition-transform duration-150 hover:z-10 hover:-translate-y-2.5 sm:h-[106px] sm:w-[72px] ${
                    gain > 0 ? "hud-card-collected" : ""
                  }`}
                  title={`${meta.label}: ${count}`}
                >
                  <img
                    src={`/ui/cards/${r}.webp`}
                    alt={meta.label}
                    className="h-full w-full object-cover"
                    draggable={false}
                  />
                  <span className="font-num absolute right-1 bottom-1 rounded-md border border-hud-brass bg-hud-card/92 px-1.5 py-0.5 text-xs font-extrabold leading-none text-hud-cream shadow">
                    ×{count}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Carved wood action buttons + crimson wax seal */}
        <div className="pointer-events-auto relative flex items-end gap-2" data-hud-trigger="true">
          {isBotTurn && game.phase !== "finished" ? (
            <div className="hud-panel hud-corners rounded-2xl px-4 py-2.5 text-xs font-bold text-hud-sky">
              Jugando Bot {activeColor.name}…
            </div>
          ) : (
            <>
              {game.phase === "roll_dice" && (
                <>
                  {active.devCards.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowDevMenu((v) => !v)}
                      aria-expanded={showDevMenu}
                      className="hud-icon-btn relative cursor-pointer"
                      title="Ver y jugar tus Cartas de Desarrollo"
                    >
                      <img
                        src="/ui/buttons/dev.webp"
                        alt="Cartas de Desarrollo"
                        className={`hud-landscape-icon h-[64px] w-[64px] object-contain drop-shadow-lg sm:h-[68px] sm:w-[68px] ${
                          showDevMenu ? "rounded-xl ring-2 ring-hud-amber" : ""
                        }`}
                      />
                      <span className="font-num absolute top-0 right-0 rounded-full border border-hud-amber bg-hud-card px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-hud-cream shadow">
                        {active.devCards.length}
                      </span>
                      <span className="font-display absolute right-0 bottom-0 left-0 text-center text-[10px] font-bold tracking-normal whitespace-nowrap text-hud-cream drop-shadow">
                        CARTAS
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setShowDevMenu(false);
                      onCommand({ type: "ROLL_DICE", player: game.currentPlayer });
                    }}
                    className="hud-btn hud-btn-active-amber font-display cursor-pointer px-5 py-3 text-sm font-extrabold tracking-wide uppercase shadow-xl"
                  >
                    Tirar dados
                  </button>
                </>
              )}

              {game.phase === "main" && (
                <>
                  {showBuildMenu && (
                    <div
                      data-hud-popover="true"
                      className="hud-panel hud-corners absolute right-20 bottom-20 z-30 flex flex-col gap-1.5 rounded-2xl p-2.5"
                    >
                      <button
                        type="button"
                        disabled={!canRoad}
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
                        type="button"
                        disabled={!canSettlement}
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
                        type="button"
                        disabled={!canCity}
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
                    type="button"
                    onClick={() => {
                      setShowBuildMenu((v) => !v);
                      setShowTrade(false);
                      setShowDevMenu(false);
                    }}
                    aria-expanded={showBuildMenu}
                    className={`hud-icon-btn relative cursor-pointer ${!canAnyBuild && buildMode === "none" ? "opacity-65" : ""}`}
                    title="Construir (Camino / Poblado / Ciudad)"
                  >
                    <img
                      src="/ui/buttons/build.webp"
                      alt="Construir"
                      className={`hud-landscape-icon h-[64px] w-[64px] object-contain drop-shadow-lg sm:h-[68px] sm:w-[68px] ${
                        showBuildMenu || buildMode !== "none"
                          ? "rounded-xl ring-2 ring-hud-amber"
                          : ""
                      }`}
                    />
                    <span className="font-display absolute right-0 bottom-0 left-0 text-center text-[10px] font-bold tracking-normal whitespace-nowrap text-hud-cream drop-shadow">
                      {buildMode !== "none" ? BUILD_MODE_LABEL[buildMode] : "CONSTR."}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowTrade((v) => !v);
                      setShowBuildMenu(false);
                      setShowDevMenu(false);
                    }}
                    aria-expanded={showTrade}
                    className="hud-icon-btn relative cursor-pointer"
                    title="Comerciar (con jugador o banco)"
                  >
                    <img
                      src="/ui/buttons/trade.webp"
                      alt="Comerciar"
                      className={`hud-landscape-icon h-[64px] w-[64px] object-contain drop-shadow-lg sm:h-[68px] sm:w-[68px] ${
                        showTrade ? "rounded-xl ring-2 ring-hud-amber" : ""
                      }`}
                    />
                    <span className="font-display absolute right-0 bottom-0 left-0 text-center text-[10px] font-bold tracking-normal whitespace-nowrap text-hud-cream drop-shadow">
                      COMERCIO
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowDevMenu((v) => !v);
                      setShowBuildMenu(false);
                      setShowTrade(false);
                    }}
                    aria-expanded={showDevMenu}
                    className="hud-icon-btn relative cursor-pointer"
                    title="Comprar o jugar Cartas de Desarrollo"
                  >
                    <img
                      src="/ui/buttons/dev.webp"
                      alt="Cartas de Desarrollo"
                      className={`hud-landscape-icon h-[64px] w-[64px] object-contain drop-shadow-lg sm:h-[68px] sm:w-[68px] ${
                        showDevMenu ? "rounded-xl ring-2 ring-hud-amber" : ""
                      }`}
                    />
                    {active.devCards.length > 0 && (
                      <span className="font-num absolute top-0 right-0 rounded-full border border-hud-amber bg-hud-card px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-hud-cream shadow">
                        {active.devCards.length}
                      </span>
                    )}
                    <span className="font-display absolute right-0 bottom-0 left-0 text-center text-[10px] font-bold tracking-normal whitespace-nowrap text-hud-cream drop-shadow">
                      CARTAS
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setBuildMode("none");
                      setShowBuildMenu(false);
                      setShowTrade(false);
                      setShowDevMenu(false);
                      onCommand({ type: "END_TURN", player: game.currentPlayer });
                    }}
                    className="hud-icon-btn relative cursor-pointer"
                    title="Terminar turno"
                  >
                    <img
                      src="/ui/buttons/end_turn.webp"
                      alt="Fin turno"
                      className="hud-landscape-end h-[72px] w-[72px] object-contain drop-shadow-xl sm:h-[76px] sm:w-[76px]"
                    />
                  </button>
                </>
              )}

              {(game.phase === "setup_settlement" ||
                game.phase === "setup_road" ||
                game.phase === "move_robber") && (
                <div className="hud-panel hud-corners rounded-2xl px-4 py-2.5 text-xs font-bold text-hud-amber">
                  {game.phase === "move_robber"
                    ? "Elegí dónde mover el ladrón"
                    : "Hacé click en el tablero"}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
}
