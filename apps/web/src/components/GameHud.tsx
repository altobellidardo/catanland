import { type RefObject, useEffect, useRef, useState } from "react";
import {
  COSTS,
  getPlayerPortRatios,
  totalCards,
  type DevCardKind,
  type GameCommand,
  type GameState,
  type Resource,
} from "@catan/game-core";
import { PLAYER_COLORS, type PlayerId } from "@catan/shared";
import type {
  BannerEvent,
  CardGainPulse,
  DebugActions,
  PendingPlacement,
  VpSnapshot,
} from "../fx";
import type { LightingPreset } from "./Ocean";
import { CostsPopover } from "./hud/CostsPopover";
import { DebugPopover } from "./hud/DebugPopover";
import { DevCardsPopover } from "./hud/DevCardsPopover";
import {
  EventLogPopover,
  getBankRemaining,
  type LogEntry,
} from "./hud/EventLogPopover";
import { HelpModal } from "./hud/HelpModal";
import {
  DiscardModal,
  OpenTradeModal,
  RobberVictimModal,
  VictoryModal,
  type OpenTradeState,
} from "./hud/GameModals";
import {
  BUILD_MODE_LABEL,
  type BuildMode,
  canAfford,
  DEV_CARD_META,
  IconCameraReset,
  IconCards,
  IconCrown,
  IconGear,
  IconLog,
  IconRoad,
  IconScroll,
  IconSwords,
  IconUsers,
  PHASE_LABEL,
  PipDie,
  RESOURCE_LIST,
  RESOURCE_META,
} from "./hud/hudConstants";
import { SettingsPopover } from "./hud/SettingsPopover";
import { TradePopover } from "./hud/TradePopover";

export type { BuildMode };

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
  showPipOverlay: boolean;
  setShowPipOverlay: (fn: (v: boolean) => boolean) => void;
  pendingPlacement: PendingPlacement | null;
  onConfirmPlacement: () => void;
  onCancelPlacement: () => void;
  diceHistory: number[];
  vpHistory: VpSnapshot[];
  fpsRef: RefObject<HTMLSpanElement | null>;
  rollPulse: number;
  toast: string | null;
  banner: BannerEvent | null;
  cardGains: CardGainPulse | null;
  devReveal: { id: number; card: DevCardKind } | null;
  eventLog: LogEntry[];
  pendingRobberSteal: { hexId: string; victims: PlayerId[] } | null;
  onPickRobberVictim: (victim: PlayerId) => void;
  onCancelRobberVictim: () => void;
  onProposeOpenTrade: (
    give: Partial<Record<Resource, number>>,
    receive: Partial<Record<Resource, number>>,
  ) => void;
  openTrade: OpenTradeState | null;
  onAcceptOpenTrade: (playerId: PlayerId) => void;
  onRejectOpenTrade: (playerId: PlayerId) => void;
  onConfirmOpenTrade: (partnerId: PlayerId) => void;
  onCloseOpenTrade: () => void;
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
  showPipOverlay,
  setShowPipOverlay,
  pendingPlacement,
  onConfirmPlacement,
  onCancelPlacement,
  diceHistory,
  vpHistory,
  fpsRef,
  rollPulse,
  toast,
  banner,
  cardGains,
  devReveal,
  eventLog,
  pendingRobberSteal,
  onPickRobberVictim,
  onCancelRobberVictim,
  onProposeOpenTrade,
  openTrade,
  onAcceptOpenTrade,
  onRejectOpenTrade,
  onConfirmOpenTrade,
  onCloseOpenTrade,
  debugActions,
}: GameHudProps) {
  const [counterDraft, setCounterDraft] = useState<{
    give: Partial<Record<Resource, number>>;
    receive: Partial<Record<Resource, number>>;
  } | null>(null);
  const [showCosts, setShowCosts] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showMobilePlayers, setShowMobilePlayers] = useState(false);
  const [showLog, setShowLog] = useState(false);
  const [showDebug, setShowDebug] = useState(false);
  const [showFps, setShowFps] = useState(false);
  const [isRollingDice, setIsRollingDice] = useState(false);
  const [rollingFaces, setRollingFaces] = useState<[number, number]>([1, 6]);
  const [showBuildMenu, setShowBuildMenu] = useState(false);
  const [showDevMenu, setShowDevMenu] = useState(false);
  const [showTrade, setShowTrade] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  const pendingPlayerEntry = Object.entries(game.pendingDiscards)[0];
  const discardPlayerId = pendingPlayerEntry
    ? (Number(pendingPlayerEntry[0]) as PlayerId)
    : null;
  const discardRequired = pendingPlayerEntry ? pendingPlayerEntry[1] : 0;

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
        showLog ||
        showTrade ||
        showBuildMenu ||
        showDevMenu ||
        showHelp ||
        buildMode !== "none"
      ) {
        setShowCosts(false);
        setShowSettings(false);
        setShowMobilePlayers(false);
        setShowLog(false);
        setShowTrade(false);
        setShowBuildMenu(false);
        setShowDevMenu(false);
        setShowHelp(false);
        setBuildMode("none");
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (
        target.closest("[data-hud-popover='true']") ||
        target.closest("[data-hud-trigger='true']")
      ) {
        return;
      }
      if (showCosts) setShowCosts(false);
      if (showSettings) setShowSettings(false);
      if (showMobilePlayers) setShowMobilePlayers(false);
      if (showLog) setShowLog(false);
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
  }, [
    showCosts,
    showSettings,
    showMobilePlayers,
    showLog,
    showTrade,
    showBuildMenu,
    showDevMenu,
    showHelp,
    buildMode,
    setBuildMode,
  ]);

  const active = game.players[game.currentPlayer];
  const activeColor = PLAYER_COLORS[game.currentPlayer];
  const isBotTurn = botPlayers.has(game.currentPlayer);
  const lastHumanRef = useRef<PlayerId>(0);
  if (!isBotTurn) {
    lastHumanRef.current = game.currentPlayer;
  }
  const displayedHandPlayer =
    isBotTurn && !botPlayers.has(lastHumanRef.current)
      ? game.players[lastHumanRef.current]
      : active;
  const maxVp = Math.max(...game.players.map((p) => p.victoryPoints));
  const uniqueLeaderCount = game.players.filter(
    (q) => q.victoryPoints === maxVp,
  ).length;

  const canRoad = canAfford(active.resources, COSTS.road);
  const canSettlement = canAfford(active.resources, COSTS.settlement);
  const canCity = canAfford(active.resources, COSTS.city);
  const canDevCard = canAfford(active.resources, COSTS.devCard);
  const canAnyBuild = canRoad || canSettlement || canCity;

  const closeAllPopovers = () => {
    setShowCosts(false);
    setShowSettings(false);
    setShowMobilePlayers(false);
    setShowLog(false);
    setShowTrade(false);
    setShowBuildMenu(false);
    setShowDevMenu(false);
    setShowHelp(false);
  };

  const toggleHelp = () => {
    const next = !showHelp;
    closeAllPopovers();
    setShowHelp(next);
  };

  const toggleCosts = () => {
    const next = !showCosts;
    closeAllPopovers();
    setShowCosts(next);
  };

  const toggleSettings = () => {
    const next = !showSettings;
    closeAllPopovers();
    setShowSettings(next);
  };

  const toggleMobilePlayers = () => {
    const next = !showMobilePlayers;
    closeAllPopovers();
    setShowMobilePlayers(next);
  };

  const renderPlayerCard = (p: GameState["players"][number]) => {
    const meta = PLAYER_COLORS[p.id];
    const isTurn = p.id === game.currentPlayer;
    const isLeader =
      p.victoryPoints > 0 &&
      p.victoryPoints === maxVp &&
      uniqueLeaderCount === 1;
    return (
      <div
        key={p.id}
        data-active={isTurn}
        className="hud-player-card pointer-events-auto"
      >
        <div className="flex flex-col gap-0.5 px-1 py-0.5">
          <div className="flex items-center justify-between gap-2">
            <span
              className="hud-ribbon-h"
              style={{
                background: `linear-gradient(180deg, ${meta.hex}, color-mix(in srgb, ${meta.hex} 68%, #000))`,
              }}
            >
              {isLeader && (
                <IconCrown className="h-3 w-3 shrink-0 text-hud-cream" />
              )}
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
            <span className="font-num whitespace-nowrap text-sm font-extrabold leading-none text-hud-cream">
              {p.victoryPoints} PV
            </span>
          </div>

          <div className="font-num flex items-center justify-end gap-3 text-xs font-semibold leading-none text-hud-muted">
            <span
              className="inline-flex items-center gap-1"
              title="Cartas de recurso"
            >
              <IconCards className="h-3 w-3 text-hud-brass" />
              {totalCards(p.resources)}
            </span>
            <span
              className="inline-flex items-center gap-1"
              title="Cartas de desarrollo"
            >
              <IconScroll className="h-3 w-3 text-hud-brass" />
              {p.devCards.length}
            </span>
          </div>

          {(game.longestRoadOwner === p.id ||
            game.largestArmyOwner === p.id) && (
            <div className="mt-0.5 flex flex-wrap gap-1">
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
            <div className="hud-medallion min-h-[44px] min-w-[78px]">
              {isRollingDice ? (
                <>
                  <div className="hud-dice tabular-nums">
                    <span className="hud-die hud-die-rolling">
                      <PipDie value={rollingFaces[0]} />
                    </span>
                    <span className="hud-die hud-die-rolling">
                      <PipDie value={rollingFaces[1]} />
                    </span>
                  </div>
                  <span className="hud-dice-banner text-hud-amber">…</span>
                </>
              ) : game.lastRoll ? (
                <>
                  <div className="hud-dice tabular-nums">
                    <span className="hud-die">
                      <PipDie value={game.lastRoll.die1} />
                    </span>
                    <span className="hud-die">
                      <PipDie value={game.lastRoll.die2} />
                    </span>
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
                <span
                  className="font-display text-lg font-extrabold text-hud-muted/75"
                  aria-label="Sin tirada"
                >
                  X
                </span>
              )}
            </div>
          </div>

          {/* Utilidades (touch targets >=40px en móvil, compactos en desktop) */}
          <div
            className="flex flex-nowrap items-center justify-end gap-1.5"
            data-hud-trigger="true"
          >
            <button
              type="button"
              onClick={toggleMobilePlayers}
              aria-expanded={showMobilePlayers}
              aria-label="Puntaje de jugadores"
              className={`hud-btn hud-landscape-show hidden min-h-[40px] min-w-[40px] cursor-pointer items-center justify-center px-2 py-1 text-xs ${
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
              onClick={toggleHelp}
              aria-expanded={showHelp}
              aria-label="Guía y reglas"
              title="Guía y reglas"
              className={`hud-btn inline-flex min-h-[40px] min-w-[40px] cursor-pointer items-center justify-center px-2 py-1.5 text-xs font-extrabold sm:min-h-0 sm:min-w-[28px] sm:py-1 ${
                showHelp ? "hud-btn-active-teal" : ""
              }`}
            >
              ?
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

          {/* COMPACT BANK STOCK PILL tucked under left wing of topbar */}
          {(() => {
            const bank = getBankRemaining(game);
            return (
              <div
                aria-label="Stock del banco"
                className="hud-landscape-hide hud-panel pointer-events-none absolute top-[calc(100%-22px)] left-[9.5%] z-[-1] hidden items-center gap-2.5 rounded-t-none rounded-b-xl px-3.5 pt-3.5 pb-1 shadow-lg min-[900px]:flex"
              >
                {RESOURCE_LIST.map((r) => (
                  <span
                    key={r}
                    title={`Banco ${RESOURCE_META[r].label}: ${bank[r]}`}
                    className="font-num inline-flex items-center gap-1 text-xs font-bold text-hud-cream"
                  >
                    <img
                      src={`/ui/icons/${r}.webp`}
                      alt={RESOURCE_META[r].label}
                      className="h-3.5 w-3.5 object-contain"
                    />
                    {bank[r]}
                  </span>
                ))}
                <span
                  title={`Mazo de desarrollo: ${game.devDeck.length}`}
                  className="font-num inline-flex items-center gap-1 border-l border-hud-oak-border/60 pl-2 text-xs font-bold text-hud-gold"
                >
                  <IconScroll className="h-3.5 w-3.5 text-hud-brass" />
                  {game.devDeck.length}
                </span>
              </div>
            );
          })()}
        </div>
      </header>

      {/* EVENT TRANSITION BANNER */}
      {banner && (
        <div
          key={banner.id}
          className="hud-event-banner"
          role="status"
          aria-live="polite"
        >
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

      {/* DEV CARD REVEAL POPUP */}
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

      {/* COMPACT 4-PLAYER STRIP (mobile portrait — always visible at a glance) */}
      <div
        aria-label="Resumen de jugadores"
        className="hud-landscape-hide fixed top-[calc(env(safe-area-inset-top)+3.35rem)] right-[max(0.5rem,env(safe-area-inset-right))] left-[max(0.5rem,env(safe-area-inset-left))] z-15 grid grid-cols-4 gap-1 sm:hidden"
      >
        {game.players.map((p) => {
          const meta = PLAYER_COLORS[p.id];
          const isTurn = p.id === game.currentPlayer;
          const hasRoad = game.longestRoadOwner === p.id;
          const hasArmy = game.largestArmyOwner === p.id;
          return (
            <div
              key={p.id}
              className={`hud-panel flex flex-col gap-0.5 rounded-lg px-1.5 py-1 text-left ${
                isTurn ? "ring-1 ring-hud-amber" : "opacity-90"
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="inline-flex min-w-0 items-center gap-1">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ background: meta.hex }}
                  />
                  {hasRoad && <IconRoad className="h-2.5 w-2.5 shrink-0 text-hud-road" />}
                  {hasArmy && <IconSwords className="h-2.5 w-2.5 shrink-0 text-hud-sky" />}
                </span>
                <span className="font-num text-[11px] font-extrabold text-hud-cream">
                  {p.victoryPoints} PV
                </span>
              </div>
              <div className="font-num flex items-center justify-between text-[10px] font-semibold text-hud-muted">
                <span className="inline-flex items-center gap-0.5">
                  <IconCards className="h-2.5 w-2.5 text-hud-brass" />
                  {totalCards(p.resources)}
                </span>
                <span className="inline-flex items-center gap-0.5">
                  <IconScroll className="h-2.5 w-2.5 text-hud-brass" />
                  {p.devCards.length}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* LEFT PLAYER STANDINGS RAIL (desktop / tablet) */}
      <aside
        aria-label="Puntaje de jugadores"
        className="hud-landscape-hide pointer-events-none fixed top-16 left-3 z-20 hidden w-52 flex-col gap-1.5 sm:flex min-[900px]:top-28"
      >
        {game.players.map(renderPlayerCard)}
      </aside>

      {/* MOBILE / LANDSCAPE PLAYERS FLOATING PLAQUES */}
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

      {showSettings && (
        <SettingsPopover
          animate={animate}
          setAnimate={setAnimate}
          topDown={topDown}
          setTopDown={setTopDown}
          lighting={lighting}
          setLighting={setLighting}
          shadows={shadows}
          setShadows={setShadows}
          muted={muted}
          setMuted={setMuted}
          ambientOn={ambientOn}
          setAmbientOn={setAmbientOn}
          showFps={showFps}
          setShowFps={setShowFps}
          showPipOverlay={showPipOverlay}
          setShowPipOverlay={setShowPipOverlay}
          showDebug={showDebug}
          setShowDebug={setShowDebug}
          onOpenLobby={onOpenLobby}
          onClose={() => setShowSettings(false)}
        />
      )}

      {showDebug && (
        <DebugPopover
          debugActions={debugActions}
          onClose={() => setShowDebug(false)}
        />
      )}

      {showCosts && <CostsPopover onClose={() => setShowCosts(false)} />}

      {showHelp && <HelpModal onClose={() => setShowHelp(false)} />}

      {showDevMenu &&
        (game.phase === "main" || game.phase === "roll_dice") &&
        !isBotTurn && (
          <DevCardsPopover
            game={game}
            canDevCard={canDevCard}
            onCommand={onCommand}
            onClose={() => setShowDevMenu(false)}
          />
        )}

      {showTrade && game.phase === "main" && (
        <TradePopover
          game={game}
          onCommand={onCommand}
          onProposeOpenTrade={(give, receive) => {
            setCounterDraft(null);
            onProposeOpenTrade(give, receive);
          }}
          initialGive={counterDraft?.give}
          initialReceive={counterDraft?.receive}
          onClose={() => {
            setCounterDraft(null);
            setShowTrade(false);
          }}
        />
      )}

      {game.phase === "discard_resources" &&
        discardPlayerId !== null &&
        !botPlayers.has(discardPlayerId) && (
          <DiscardModal
            game={game}
            discardPlayerId={discardPlayerId}
            discardRequired={discardRequired}
            onCommand={onCommand}
          />
        )}

      {pendingRobberSteal && (
        <RobberVictimModal
          game={game}
          victims={pendingRobberSteal.victims}
          onPick={onPickRobberVictim}
          onCancel={onCancelRobberVictim}
        />
      )}

      {openTrade && (
        <OpenTradeModal
          trade={openTrade}
          botPlayers={botPlayers}
          onAccept={onAcceptOpenTrade}
          onReject={onRejectOpenTrade}
          onCounter={() => {
            // Flip the offer so the counter-offer starts from the rival's perspective
            setCounterDraft({
              give: openTrade.receive,
              receive: openTrade.give,
            });
            onCloseOpenTrade();
            setShowTrade(true);
          }}
          onConfirmDeal={onConfirmOpenTrade}
          onCancel={onCloseOpenTrade}
        />
      )}

      {game.phase === "finished" && game.winner !== null && (
        <VictoryModal
          winnerName={PLAYER_COLORS[game.winner].name}
          victoryPoints={game.players[game.winner].victoryPoints}
          targetVp={game.targetVictoryPoints}
          playerCount={game.players.length}
          diceHistory={diceHistory}
          vpHistory={vpHistory}
          onNewGame={onNewGame}
        />
      )}

      {/* TWO-TAP TOUCH CONFIRMATION BAR */}
      {pendingPlacement && (
        <div
          role="region"
          aria-label="Confirmar colocación"
          className="hud-panel hud-confirm-bar fixed bottom-[calc(env(safe-area-inset-bottom)+11.25rem)] left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-full px-2.5 py-1.5 shadow-2xl sm:bottom-28"
        >
          <button
            type="button"
            onClick={onConfirmPlacement}
            className="hud-btn hud-btn-active-leaf min-h-[38px] cursor-pointer rounded-full px-4 py-1.5 text-xs font-extrabold"
          >
            ✓ Confirmar{" "}
            {pendingPlacement.action === "road"
              ? "camino"
              : pendingPlacement.action === "city"
                ? "ciudad"
                : "poblado"}
          </button>
          <button
            type="button"
            onClick={onCancelPlacement}
            aria-label="Cancelar selección"
            className="hud-btn inline-flex min-h-[38px] min-w-[38px] cursor-pointer items-center justify-center rounded-full px-2 py-1.5 text-xs"
          >
            ✕
          </button>
        </div>
      )}

      {/* TOAST FEEDBACK */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="hud-panel fixed top-[calc(env(safe-area-inset-top)+6.4rem)] left-1/2 z-30 -translate-x-1/2 rounded-full px-4 py-1.5 text-xs font-semibold text-hud-cream sm:top-16 min-[900px]:top-[142px]"
        >
          {toast}
        </div>
      )}

      {showLog && (
        <EventLogPopover
          game={game}
          entries={eventLog}
          onClose={() => setShowLog(false)}
        />
      )}

      {/* EVENT LOG & BANK BUTTON (bottom-left above the cards dock) */}
      <button
        type="button"
        data-hud-trigger="true"
        onClick={() => {
          setShowLog((v) => !v);
          setShowTrade(false);
          setShowBuildMenu(false);
          setShowDevMenu(false);
          setShowCosts(false);
          setShowSettings(false);
        }}
        aria-expanded={showLog}
        aria-label="Registro de jugadas y banco"
        title="Jugadas y banco"
        className={`hud-btn hud-log-btn fixed bottom-[calc(env(safe-area-inset-bottom)+12rem)] left-[max(0.5rem,env(safe-area-inset-left))] z-20 inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full opacity-92 sm:bottom-[8.75rem] sm:left-3 ${
          showLog ? "hud-btn-active-amber" : ""
        }`}
      >
        <IconLog className="h-4.5 w-4.5" />
      </button>

      {/* MOBILE / LANDSCAPE CAMERA RESET BUTTON (equivalente a tecla R) */}
      <button
        type="button"
        onClick={onResetCamera}
        aria-label="Acomodar cámara"
        title="Acomodar cámara (R)"
        className="hud-btn hud-landscape-show hud-cam-btn fixed right-[max(0.75rem,env(safe-area-inset-right))] bottom-[calc(env(safe-area-inset-bottom)+11rem)] z-20 inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full opacity-90 sm:hidden"
      >
        <IconCameraReset className="h-4.5 w-4.5 text-hud-gold" />
      </button>

      {/* BOTTOM DOCK: TABLETOP RESOURCE CARDS + CARVED ACTIONS */}
      <div className="hud-dock pointer-events-none fixed right-[max(0.5rem,env(safe-area-inset-right))] bottom-[max(0.5rem,env(safe-area-inset-bottom))] left-[max(0.5rem,env(safe-area-inset-left))] z-20 flex flex-col items-start justify-end gap-2 sm:right-3 sm:bottom-3 sm:left-3 sm:flex-row sm:items-end sm:justify-between">
        {/* Illustrated fanned resource cards */}
        <div className="pointer-events-auto flex items-end gap-1 sm:gap-1.5">
          {RESOURCE_LIST.map((r, idx) => {
            const meta = RESOURCE_META[r];
            const count = displayedHandPlayer.resources[r];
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
                  <span className="hud-landscape-badge font-num absolute right-1 bottom-1 rounded-md border border-hud-brass bg-hud-card/95 px-2 py-0.5 text-[15px] font-extrabold leading-none text-hud-cream shadow sm:text-base">
                    ×{count}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Carved wood action buttons + crimson wax seal */}
        <div
          className="hud-dock-actions pointer-events-auto relative flex min-h-[72px] w-full items-end justify-end gap-2 sm:min-h-0 sm:w-auto"
          data-hud-trigger="true"
        >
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
                      onCommand({
                        type: "ROLL_DICE",
                        player: game.currentPlayer,
                      });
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
                      className="hud-panel hud-corners absolute left-0 bottom-20 z-30 flex flex-col gap-1.5 rounded-2xl p-2.5"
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
                          setBuildMode(
                            buildMode === "settlement" ? "none" : "settlement",
                          );
                          setShowBuildMenu(false);
                        }}
                        className={`hud-btn cursor-pointer px-3.5 py-1.5 text-xs ${
                          buildMode === "settlement"
                            ? "hud-btn-active-teal"
                            : ""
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
                      {buildMode !== "none"
                        ? BUILD_MODE_LABEL[buildMode]
                        : "CONSTR."}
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
                    {(() => {
                      const ratios = getPlayerPortRatios(
                        game,
                        game.currentPlayer,
                      );
                      const best = Math.min(...RESOURCE_LIST.map((r) => ratios[r]));
                      if (best >= 4) return null;
                      return (
                        <span
                          className="font-num absolute top-0 right-0 rounded-full border border-hud-ink-dark/70 bg-hud-amber px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-hud-ink-dark shadow"
                          title={`Mejor puerto desbloqueado: ${best}:1`}
                        >
                          {best}:1
                        </span>
                      );
                    })()}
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
                      onCommand({
                        type: "END_TURN",
                        player: game.currentPlayer,
                      });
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
