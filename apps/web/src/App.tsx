import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  createClassicBoard,
  createGameState,
  createRandomBoard,
  dispatch,
  evaluateBotTrade,
  getRobberVictims,
  type DevCardKind,
  type GameCommand,
  type GameState,
  type Resource,
} from "@catan/game-core";
import {
  axialToWorld,
  EDGE_DIRECTIONS,
  HEX_HEIGHT,
  HEX_RADIUS,
  PLAYER_COLORS,
  type PlayerId,
} from "@catan/shared";
import { type LightingPreset } from "./components/Ocean";
import { GameHud, type BuildMode } from "./components/GameHud";
import {
  formatGameEvents,
  type LogEntry,
} from "./components/hud/EventLogPopover";
import type { OpenTradeState } from "./components/hud/GameModals";
import { IntroSplash } from "./components/IntroSplash";
import { LobbyModal, type NewGameConfig } from "./components/LobbyModal";
import type {
  BannerEvent,
  BuildFxEvent,
  CaravanTrip,
  CardGainPulse,
  CollectBurst,
  PendingPlacement,
  VpSnapshot,
} from "./fx";
import { useBotTurn } from "./hooks/useBotTurn";
import { useDebugActions } from "./hooks/useDebugActions";
import { ambientOcean, sfx } from "./sound";

const BoardCanvas = lazy(() => import("./components/BoardCanvas"));

const DEV_CARD_NAMES: Record<string, string> = {
  knight: "Caballero",
  victory_point: "Punto de Victoria (+1 PV)",
  road_building: "Construcción de caminos",
  year_of_plenty: "Año de abundancia",
  monopoly: "Monopolio",
};

const BIOME_TO_RES: Partial<Record<string, Resource>> = {
  forest: "wood",
  clay: "clay",
  pasture: "sheep",
  wheat: "wheat",
  mountain: "ore",
};

function computeCaravanRoute(
  state: GameState,
  fromPlayer: PlayerId,
  toPlayer?: PlayerId,
): {
  from: [number, number];
  to: [number, number];
  waypoints: [number, number][];
} {
  const playerVertexIds = (pid: PlayerId): string[] =>
    Object.entries(state.buildings)
      .filter(([vId, b]) => b.owner === pid && Boolean(state.topology.vertices[vId]))
      .map(([vId]) => vId);

  const portWorld = (
    port: GameState["board"]["ports"][number],
  ): [number, number] => {
    const [lx, lz] = axialToWorld(port.landCoord);
    const [dx, dz] = axialToWorld(EDGE_DIRECTIONS[port.edgeIndex], 1.0);
    const len = Math.hypot(dx, dz) || 1;
    const dist = HEX_RADIUS * 1.02;
    return [lx + (dx / len) * dist, lz + (dz / len) * dist];
  };

  /** Weighted Dijkstra across the 54-vertex hex graph, preferring built roads. */
  const shortestEdgePath = (
    starts: string[],
    targets: Set<string>,
  ): [number, number][] | null => {
    if (starts.length === 0 || targets.size === 0) return null;
    const dist = new Map<string, number>();
    const prev = new Map<string, string | null>();
    const unvisited = new Set<string>(Object.keys(state.topology.vertices));

    for (const s of starts) {
      dist.set(s, 0);
      prev.set(s, null);
    }

    let foundTarget: string | null = null;
    while (unvisited.size > 0) {
      let bestId: string | null = null;
      let bestD = Infinity;
      for (const id of unvisited) {
        const d = dist.get(id) ?? Infinity;
        if (d < bestD) {
          bestD = d;
          bestId = id;
        }
      }
      if (!bestId || bestD === Infinity) break;
      unvisited.delete(bestId);

      if (targets.has(bestId)) {
        foundTarget = bestId;
        break;
      }

      const node = state.topology.vertices[bestId];
      for (const edgeId of node.edgeIds) {
        const edge = state.topology.edges[edgeId];
        if (!edge) continue;
        const nextId =
          edge.vertices[0] === bestId ? edge.vertices[1] : edge.vertices[0];
        if (!unvisited.has(nextId)) continue;
        // Strongly prefer traversing actual built roads
        const weight = state.roads[edgeId] !== undefined ? 1 : 2.5;
        const alt = bestD + weight;
        if (alt < (dist.get(nextId) ?? Infinity)) {
          dist.set(nextId, alt);
          prev.set(nextId, bestId);
        }
      }
    }

    if (!foundTarget) return null;
    const chain: [number, number][] = [];
    let curr: string | null = foundTarget;
    while (curr) {
      const v = state.topology.vertices[curr];
      if (v) chain.push([v.x, v.z]);
      curr = prev.get(curr) ?? null;
    }
    chain.reverse();
    return chain;
  };

  const fromIds = playerVertexIds(fromPlayer);
  const fromFallback: [number, number] =
    fromIds.length > 0
      ? [
          state.topology.vertices[fromIds[0]].x,
          state.topology.vertices[fromIds[0]].z,
        ]
      : state.board.ports[0]
        ? portWorld(state.board.ports[0])
        : [-4.2, 0];

  if (toPlayer !== undefined) {
    const toIds = playerVertexIds(toPlayer);
    const path = shortestEdgePath(fromIds, new Set(toIds));
    if (path && path.length >= 2) {
      return { from: path[0], to: path[path.length - 1], waypoints: path };
    }
    if (toIds.length > 0) {
      const v = state.topology.vertices[toIds[0]];
      const to: [number, number] = [v.x, v.z];
      return { from: fromFallback, to, waypoints: [fromFallback, to] };
    }
  }

  // Bank/port trade: travel along hex edges to the nearest harbor dock
  let bestPort = state.board.ports[0];
  let bestDist = Infinity;
  for (const port of state.board.ports) {
    const p = portWorld(port);
    const d = Math.hypot(p[0] - fromFallback[0], p[1] - fromFallback[1]);
    if (d > 1.0 && d < bestDist) {
      bestDist = d;
      bestPort = port;
    }
  }
  const toPortPos: [number, number] = bestPort
    ? portWorld(bestPort)
    : [4.2, 0];

  if (bestPort && fromIds.length > 0) {
    const landHex = state.board.hexes.find(
      (h) =>
        h.coord.q === bestPort.landCoord.q &&
        h.coord.r === bestPort.landCoord.r,
    );
    if (landHex) {
      const vIds = state.topology.hexVertices[landHex.id] ?? [];
      const closestToDock = [...vIds]
        .sort((a, b) => {
          const va = state.topology.vertices[a];
          const vb = state.topology.vertices[b];
          return (
            Math.hypot(va.x - toPortPos[0], va.z - toPortPos[1]) -
            Math.hypot(vb.x - toPortPos[0], vb.z - toPortPos[1])
          );
        })
        .slice(0, 2);
      const path = shortestEdgePath(fromIds, new Set(closestToDock));
      if (path && path.length >= 1) {
        const full = [...path, toPortPos];
        return { from: full[0], to: toPortPos, waypoints: full };
      }
    }
  }

  return {
    from: fromFallback,
    to: toPortPos,
    waypoints: [fromFallback, toPortPos],
  };
}

function getInitialSeed(): number {
  if (typeof window !== "undefined") {
    const raw = new URLSearchParams(window.location.search).get("seed");
    const parsed = raw ? Number.parseInt(raw, 10) : NaN;
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return 2026;
}

export function App() {
  const initialSeed = useMemo(getInitialSeed, []);
  const [game, setGame] = useState<GameState>(() =>
    createGameState(createRandomBoard(initialSeed), 4, initialSeed, 10),
  );
  const [botPlayers, setBotPlayers] = useState<ReadonlySet<PlayerId>>(
    () => new Set<PlayerId>([1, 2, 3]),
  );
  const [showIntro, setShowIntro] = useState(() => {
    if (typeof window === "undefined") return true;
    return new URLSearchParams(window.location.search).get("intro") !== "0";
  });
  const [showLobby, setShowLobby] = useState(true);
  const [hasStartedOnce, setHasStartedOnce] = useState(false);

  const handleIntroDone = useCallback(() => {
    setShowIntro(false);
  }, []);
  const [buildMode, setBuildMode] = useState<BuildMode>("none");
  const [caravanTrip, setCaravanTrip] = useState<CaravanTrip | null>(null);
  const [rollPulse, setRollPulse] = useState(0);
  const [muted, setMuted] = useState(false);
  const [ambientOn, setAmbientOn] = useState(false);
  const [lighting, setLighting] = useState<LightingPreset>("day");
  const [animate, setAnimate] = useState(true);
  const [topDown, setTopDown] = useState(false);
  const [cameraResetPulse, setCameraResetPulse] = useState(0);
  const [shadows, setShadows] = useState(true);
  const fpsRef = useRef<HTMLSpanElement | null>(null);
  const fxSeq = useRef(1);

  const [toast, setToast] = useState<string | null>(null);
  const [banner, setBanner] = useState<BannerEvent | null>(null);
  const [collectBursts, setCollectBursts] = useState<CollectBurst[]>([]);
  const [buildFxList, setBuildFxList] = useState<BuildFxEvent[]>([]);
  const [cardGains, setCardGains] = useState<CardGainPulse | null>(null);
  const [devReveal, setDevReveal] = useState<{
    id: number;
    card: DevCardKind;
  } | null>(null);
  const [eventLog, setEventLog] = useState<LogEntry[]>([]);
  const [pendingRobberSteal, setPendingRobberSteal] = useState<{
    hexId: string;
    victims: PlayerId[];
  } | null>(null);
  const [openTrade, setOpenTrade] = useState<OpenTradeState | null>(null);
  const [showPipOverlay, setShowPipOverlay] = useState(true);
  const [pendingPlacement, setPendingPlacement] =
    useState<PendingPlacement | null>(null);
  const [diceHistory, setDiceHistory] = useState<number[]>([]);
  const [vpHistory, setVpHistory] = useState<VpSnapshot[]>([
    { turn: 0, vps: [0, 0, 0, 0] },
  ]);

  useEffect(() => {
    setPendingPlacement(null);
  }, [game.phase, game.currentPlayer, buildMode]);

  useEffect(() => {
    if (ambientOn && !muted) ambientOcean.start();
    else ambientOcean.stop();
    return () => ambientOcean.stop();
  }, [ambientOn, muted]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2400);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (!banner) return;
    const t = setTimeout(() => setBanner(null), 1600);
    return () => clearTimeout(t);
  }, [banner]);

  useEffect(() => {
    if (collectBursts.length === 0) return;
    const t = setTimeout(() => setCollectBursts([]), 1450);
    return () => clearTimeout(t);
  }, [collectBursts]);

  useEffect(() => {
    if (buildFxList.length === 0) return;
    const t = setTimeout(() => setBuildFxList([]), 900);
    return () => clearTimeout(t);
  }, [buildFxList]);

  useEffect(() => {
    if (!cardGains) return;
    const t = setTimeout(() => setCardGains(null), 1150);
    return () => clearTimeout(t);
  }, [cardGains]);

  useEffect(() => {
    if (!devReveal) return;
    const t = setTimeout(() => setDevReveal(null), 2200);
    return () => clearTimeout(t);
  }, [devReveal]);

  const showBanner = useCallback(
    (title: string, subtitle?: string, accent?: string) => {
      setBanner({ id: fxSeq.current++, title, subtitle, accent });
    },
    [],
  );

  const handleCommand = useCallback(
    (cmd: GameCommand) => {
      if (
        cmd.type === "MOVE_ROBBER" &&
        cmd.victim === undefined &&
        !botPlayers.has(cmd.player)
      ) {
        const victims = getRobberVictims(game, cmd.hexId, cmd.player);
        if (victims.length > 1) {
          setPendingRobberSteal({ hexId: cmd.hexId, victims });
          return;
        }
      }

      setGame((prev) => {
        const res = dispatch(prev, cmd);
        const rej = res.events.find((e) => e.type === "COMMAND_REJECTED");
        if (rej && rej.type === "COMMAND_REJECTED") {
          setToast(rej.reason);
          if (!muted) sfx.error();
          return prev;
        }

        if (!muted) {
          if (res.events.some((e) => e.type === "GAME_WON")) sfx.win();
          else if (
            res.events.some(
              (e) =>
                e.type === "LONGEST_ROAD_CHANGED" ||
                e.type === "LARGEST_ARMY_CHANGED",
            )
          )
            sfx.achievement();
          else if (res.events.some((e) => e.type === "DICE_ROLLED")) sfx.dice();
          else if (res.events.some((e) => e.type === "ROBBER_MOVED"))
            sfx.robber();
          else if (
            res.events.some(
              (e) =>
                e.type === "BANK_TRADED" ||
                e.type === "PLAYER_TRADED" ||
                e.type === "DEV_CARD_BOUGHT",
            )
          )
            sfx.trade();
          else if (res.events.some((e) => e.type === "DEV_CARD_PLAYED"))
            sfx.achievement();
          else if (
            res.events.some(
              (e) =>
                e.type === "ROAD_BUILT" ||
                e.type === "SETTLEMENT_PLACED" ||
                e.type === "CITY_BUILT",
            )
          )
            sfx.build();

          const firstProd = res.events.find(
            (e) => e.type === "RESOURCE_PRODUCED",
          );
          if (firstProd && firstProd.type === "RESOURCE_PRODUCED") {
            setTimeout(() => sfx.collect(firstProd.resource), 260);
          }
        }

        const surfaceY = HEX_HEIGHT * 0.84;
        const newBuildFx: BuildFxEvent[] = [];
        const newBursts: CollectBurst[] = [];
        const activeGains: Partial<Record<Resource, number>> = {};

        for (const ev of res.events) {
          if (ev.type === "DICE_ROLLED") {
            setRollPulse((k) => k + 1);
            setDiceHistory((prev) => [...prev, ev.total]);
            if (ev.total === 7) {
              showBanner(
                "¡Salió un 7!",
                "El ladrón entra en acción",
                "var(--color-hud-coral)",
              );
            }
          } else if (ev.type === "RESOURCE_PRODUCED") {
            newBursts.push({
              id: fxSeq.current++,
              hexId: ev.hexId,
              resource: ev.resource,
              amount: ev.amount,
            });
            if (
              ev.player === res.state.currentPlayer &&
              !botPlayers.has(ev.player)
            ) {
              activeGains[ev.resource] =
                (activeGains[ev.resource] ?? 0) + ev.amount;
            }
          } else if (
            ev.type === "SETTLEMENT_PLACED" ||
            ev.type === "CITY_BUILT"
          ) {
            const v = res.state.topology.vertices[ev.vertexId];
            if (v) {
              newBuildFx.push({
                id: fxSeq.current++,
                targetId: ev.vertexId,
                kind: ev.type === "CITY_BUILT" ? "city" : "settlement",
                pos: [v.x, surfaceY, v.z],
              });
            }
          } else if (ev.type === "ROAD_BUILT") {
            const edge = res.state.topology.edges[ev.edgeId];
            if (edge) {
              newBuildFx.push({
                id: fxSeq.current++,
                targetId: ev.edgeId,
                kind: "road",
                pos: [edge.midX, surfaceY, edge.midZ],
              });
            }
          } else if (ev.type === "BANK_TRADED" || ev.type === "PLAYER_TRADED") {
            const route = computeCaravanRoute(
              res.state,
              ev.player,
              ev.type === "PLAYER_TRADED" ? ev.partner : undefined,
            );
            setCaravanTrip({ id: fxSeq.current++, ...route });
            setToast("¡Intercambio realizado!");
          } else if (ev.type === "DEV_CARD_BOUGHT") {
            const cardLabel = DEV_CARD_NAMES[ev.card] ?? ev.card;
            if (!botPlayers.has(ev.player)) {
              setDevReveal({ id: fxSeq.current++, card: ev.card });
              setToast(`Compraste: ${cardLabel}`);
            }
          } else if (ev.type === "DEV_CARD_PLAYED") {
            const cardLabel = DEV_CARD_NAMES[ev.card] ?? ev.card;
            showBanner(
              `${PLAYER_COLORS[ev.player].name} jugó ${cardLabel}`,
              ev.card === "knight" ? "Mové el ladrón" : undefined,
              PLAYER_COLORS[ev.player].hex,
            );
          } else if (ev.type === "LONGEST_ROAD_CHANGED") {
            showBanner(
              "¡Ruta más larga!",
              `${PLAYER_COLORS[ev.owner].name} lidera con ${ev.length} caminos`,
              "var(--color-hud-road)",
            );
          } else if (ev.type === "LARGEST_ARMY_CHANGED") {
            showBanner(
              "¡Mayor ejército!",
              `${PLAYER_COLORS[ev.owner].name} lidera con ${ev.size} caballeros`,
              "var(--color-hud-sky)",
            );
          } else if (ev.type === "TURN_ENDED") {
            const nextMeta = PLAYER_COLORS[ev.nextPlayer];
            showBanner(
              `Turno ${ev.turnNumber} · ${nextMeta.name}`,
              "Tirá los dados",
              nextMeta.hex,
            );
          } else if (ev.type === "GAME_WON") {
            showBanner(
              `¡Victoria de ${PLAYER_COLORS[ev.winner].name}!`,
              "Nuevo señor de Catan",
              "var(--color-hud-amber)",
            );
          }
        }

        if (newBuildFx.length > 0) setBuildFxList(newBuildFx);
        if (newBursts.length > 0) setCollectBursts(newBursts);
        if (Object.keys(activeGains).length > 0) {
          setCardGains({ id: fxSeq.current++, gains: activeGains });
        }

        const newLog = formatGameEvents(res.events, () => fxSeq.current++);
        if (newLog.length > 0) {
          setEventLog((prevLog) => [...newLog.reverse(), ...prevLog].slice(0, 24));
        }

        if (
          res.state.turnNumber !== game.turnNumber ||
          res.state.phase === "finished"
        ) {
          setVpHistory((prev) => {
            const snap: VpSnapshot = {
              turn: res.state.turnNumber,
              vps: res.state.players.map((p) => p.victoryPoints),
            };
            const next = [...prev, snap];
            return next.length > 48 ? next.slice(-48) : next;
          });
        }

        return res.state;
      });
    },
    [botPlayers, game, muted, showBanner],
  );

  const handleProposeOpenTrade = useCallback(
    (
      give: Partial<Record<Resource, number>>,
      receive: Partial<Record<Resource, number>>,
    ) => {
      const responses = game.players
        .filter((p) => p.id !== game.currentPlayer)
        .map((p) => {
          if (botPlayers.has(p.id)) {
            const verdict = evaluateBotTrade(
              game,
              p.id,
              game.currentPlayer,
              give,
              receive,
            );
            return {
              playerId: p.id,
              status: verdict.accept
                ? ("accepted" as const)
                : ("rejected" as const),
              reason: verdict.reason,
            };
          }
          return { playerId: p.id, status: "pending" as const };
        });

      setOpenTrade({
        from: game.currentPlayer,
        give,
        receive,
        responses,
      });
    },
    [botPlayers, game],
  );

  const handleClearMode = useCallback(() => setBuildMode("none"), []);

  const handlePreviewBoard = useCallback(
    (randomBoard: boolean, seed: number) => {
      if (hasStartedOnce) return;
      const board = randomBoard
        ? createRandomBoard(seed)
        : createClassicBoard();
      setGame(createGameState(board, 4, seed, 10));
    },
    [hasStartedOnce],
  );

  const handleStartFromLobby = useCallback(
    (cfg: NewGameConfig) => {
      const board = cfg.randomBoard
        ? createRandomBoard(cfg.seed)
        : createClassicBoard();
      setGame(createGameState(board, 4, cfg.seed, cfg.targetVp));
      setBotPlayers(new Set(cfg.botPlayers));
      setBuildMode("none");
      setRollPulse(0);
      setCollectBursts([]);
      setBuildFxList([]);
      setCaravanTrip(null);
      setEventLog([]);
      setPendingRobberSteal(null);
      setOpenTrade(null);
      setPendingPlacement(null);
      setDiceHistory([]);
      setVpHistory([
        { turn: 0, vps: Array(4).fill(0) as number[] },
      ]);
      setShowLobby(false);
      setHasStartedOnce(true);
      if (typeof window !== "undefined") {
        const url = new URL(window.location.href);
        if (cfg.randomBoard) url.searchParams.set("seed", String(cfg.seed));
        else url.searchParams.delete("seed");
        window.history.replaceState({}, "", url.toString());
      }
      const modeLabel =
        cfg.botPlayers.length === 3
          ? "Solo vs 3 Bots"
          : cfg.botPlayers.length === 2
            ? "2 Humanos + 2 Bots"
            : "4 Humanos (Local)";
      showBanner(
        "¡Nueva partida!",
        `${modeLabel} · Meta ${cfg.targetVp} PV`,
        "var(--color-hud-gold)",
      );
    },
    [showBanner],
  );

  const handleNewGame = useCallback((randomBoard: boolean) => {
    const seed = Math.floor(Math.random() * 1_000_000);
    const board = randomBoard ? createRandomBoard(seed) : createClassicBoard();
    setGame(createGameState(board, 4, seed, 10));
    setBuildMode("none");
    setRollPulse(0);
    setCollectBursts([]);
    setBuildFxList([]);
    setPendingPlacement(null);
    setDiceHistory([]);
    setVpHistory([{ turn: 0, vps: [0, 0, 0, 0] }]);
    setToast(randomBoard ? "Nuevo mapa aleatorio balanceado" : "Mapa clásico");
  }, []);

  const handleConfirmPlacement = useCallback(() => {
    if (!pendingPlacement) return;
    const { kind, id, action } = pendingPlacement;
    setPendingPlacement(null);
    if (kind === "vertex") {
      if (game.phase === "setup_settlement") {
        handleCommand({
          type: "PLACE_SETTLEMENT",
          player: game.currentPlayer,
          vertexId: id,
        });
      } else if (action === "city") {
        handleCommand({
          type: "BUILD_CITY",
          player: game.currentPlayer,
          vertexId: id,
        });
        handleClearMode();
      } else {
        handleCommand({
          type: "BUILD_SETTLEMENT",
          player: game.currentPlayer,
          vertexId: id,
        });
        handleClearMode();
      }
    } else if (game.phase === "setup_road") {
      handleCommand({
        type: "PLACE_ROAD",
        player: game.currentPlayer,
        edgeId: id,
      });
    } else {
      handleCommand({
        type: "BUILD_ROAD",
        player: game.currentPlayer,
        edgeId: id,
      });
      handleClearMode();
    }
  }, [pendingPlacement, game.phase, game.currentPlayer, handleCommand, handleClearMode]);

  useBotTurn({
    game,
    botPlayers,
    paused: showLobby,
    onCommand: handleCommand,
  });

  const debugActions = useDebugActions({
    setGame,
    botPlayers,
    muted,
    fxSeq,
    biomeToRes: BIOME_TO_RES,
    computeCaravanRoute,
    showBanner,
    setToast,
    setRollPulse,
    setCollectBursts,
    setCardGains,
    setCaravanTrip,
  });

  return (
    <div className="relative h-dvh w-screen overflow-hidden select-none">
      <Suspense fallback={<div className="fixed inset-0 bg-hud-ocean" />}>
        <BoardCanvas
          game={game}
          isBotTurn={botPlayers.has(game.currentPlayer)}
          lobbyMode={showLobby}
          buildMode={buildMode}
          onCommand={handleCommand}
          onClearMode={handleClearMode}
          showPipOverlay={showPipOverlay}
          pendingPlacement={pendingPlacement}
          onPendingPlacementChange={(next) => {
            if (next && !muted) sfx.select();
            setPendingPlacement(next);
          }}
          caravanTrip={caravanTrip}
          rollPulse={rollPulse}
          cameraResetPulse={cameraResetPulse}
          animate={animate}
          topDown={topDown}
          shadows={shadows}
          lighting={lighting}
          fpsRef={fpsRef}
          collectBursts={collectBursts}
          buildFxList={buildFxList}
        />
      </Suspense>

      {!showLobby && (
        <GameHud
          game={game}
          botPlayers={botPlayers}
          buildMode={buildMode}
          setBuildMode={setBuildMode}
          onCommand={handleCommand}
          onNewGame={handleNewGame}
          onOpenLobby={() => setShowLobby(true)}
          animate={animate}
          setAnimate={setAnimate}
          topDown={topDown}
          setTopDown={setTopDown}
          onResetCamera={() => {
            setTopDown(false);
            setCameraResetPulse((v) => v + 1);
          }}
          shadows={shadows}
          setShadows={setShadows}
          muted={muted}
          setMuted={setMuted}
          ambientOn={ambientOn}
          setAmbientOn={setAmbientOn}
          lighting={lighting}
          setLighting={setLighting}
          showPipOverlay={showPipOverlay}
          setShowPipOverlay={setShowPipOverlay}
          pendingPlacement={pendingPlacement}
          onConfirmPlacement={handleConfirmPlacement}
          onCancelPlacement={() => setPendingPlacement(null)}
          diceHistory={diceHistory}
          vpHistory={vpHistory}
          fpsRef={fpsRef}
          rollPulse={rollPulse}
          toast={toast}
          banner={banner}
          cardGains={cardGains}
          devReveal={devReveal}
          eventLog={eventLog}
          pendingRobberSteal={pendingRobberSteal}
          onPickRobberVictim={(victim) => {
            if (!pendingRobberSteal) return;
            const hexId = pendingRobberSteal.hexId;
            setPendingRobberSteal(null);
            handleCommand({
              type: "MOVE_ROBBER",
              player: game.currentPlayer,
              hexId,
              victim,
            });
          }}
          onCancelRobberVictim={() => setPendingRobberSteal(null)}
          onProposeOpenTrade={handleProposeOpenTrade}
          openTrade={openTrade}
          onAcceptOpenTrade={(playerId) => {
            setOpenTrade((prev) =>
              prev
                ? {
                    ...prev,
                    responses: prev.responses.map((r) =>
                      r.playerId === playerId
                        ? { ...r, status: "accepted" }
                        : r,
                    ),
                  }
                : null,
            );
          }}
          onRejectOpenTrade={(playerId) => {
            setOpenTrade((prev) =>
              prev
                ? {
                    ...prev,
                    responses: prev.responses.map((r) =>
                      r.playerId === playerId
                        ? { ...r, status: "rejected", reason: "Rechazó" }
                        : r,
                    ),
                  }
                : null,
            );
          }}
          onConfirmOpenTrade={(partnerId) => {
            if (!openTrade) return;
            const trade = openTrade;
            setOpenTrade(null);
            handleCommand({
              type: "PLAYER_TRADE",
              player: trade.from,
              partner: partnerId,
              give: trade.give,
              receive: trade.receive,
            });
            setToast(
              `Intercambio cerrado con ${PLAYER_COLORS[partnerId].name}`,
            );
          }}
          onCloseOpenTrade={() => setOpenTrade(null)}
          debugActions={debugActions}
        />
      )}

      {showLobby && !showIntro && (
        <LobbyModal
          initialSeed={initialSeed}
          canResume={hasStartedOnce}
          onStart={handleStartFromLobby}
          onResume={() => setShowLobby(false)}
          onReplayIntro={() => setShowIntro(true)}
          onPreviewBoard={handlePreviewBoard}
        />
      )}

      {showIntro && <IntroSplash onDone={handleIntroDone} />}
    </div>
  );
}
