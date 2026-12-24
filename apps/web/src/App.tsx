import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { useGLTF, useProgress } from "@react-three/drei";
import {
  createClassicBoard,
  createGameState,
  createRandomBoard,
  dispatch,
  totalCards,
  type GameCommand,
  type GameState,
  type Resource,
} from "@catan/game-core";
import { axialToWorld, EDGE_DIRECTIONS, HEX_HEIGHT, HEX_RADIUS, MODEL_PATHS, PLAYER_COLORS, type PlayerId } from "@catan/shared";
import { IslandScene } from "./components/IslandScene";
import { type LightingPreset } from "./components/Ocean";
import { GameHud, type BuildMode } from "./components/GameHud";
import type { BannerEvent, BuildFxEvent, CaravanTrip, CardGainPulse, CollectBurst, DebugActions } from "./fx";
import { ambientOcean, sfx } from "./sound";

for (const url of Object.values(MODEL_PATHS)) {
  useGLTF.preload(url);
}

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
  toPlayer?: PlayerId
): { from: [number, number]; to: [number, number] } {
  const playerVertex = (pid: PlayerId): [number, number] | null => {
    for (const [vId, b] of Object.entries(state.buildings)) {
      if (b.owner === pid) {
        const v = state.topology.vertices[vId];
        if (v) return [v.x, v.z];
      }
    }
    return null;
  };

  const portWorld = (port: GameState["board"]["ports"][number]): [number, number] => {
    const [lx, lz] = axialToWorld(port.landCoord);
    const [dx, dz] = axialToWorld(EDGE_DIRECTIONS[port.edgeIndex], 1.0);
    const len = Math.hypot(dx, dz) || 1;
    const dist = HEX_RADIUS * 1.02;
    return [lx + (dx / len) * dist, lz + (dz / len) * dist];
  };

  const from = playerVertex(fromPlayer) ?? (state.board.ports[0] ? portWorld(state.board.ports[0]) : [-4.2, 0]);

  if (toPlayer !== undefined) {
    const partnerPos = playerVertex(toPlayer);
    if (partnerPos) return { from, to: partnerPos };
  }

  // Bank trade (or fallback): travel to the nearest harbor dock
  let bestPort: [number, number] = [4.2, 0];
  let bestDist = Infinity;
  for (const port of state.board.ports) {
    const p = portWorld(port);
    const d = Math.hypot(p[0] - from[0], p[1] - from[1]);
    if (d > 1.0 && d < bestDist) {
      bestDist = d;
      bestPort = p;
    }
  }
  return { from, to: bestPort };
}

function LoadingOverlay() {
  const { active, progress, item } = useProgress();
  if (!active && progress >= 100) return null;

  const pct = Math.round(progress);
  const label = item ? item.split("/").pop() : "Preparando isla...";

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-hud-ocean/92 backdrop-blur-sm">
      <div className="hud-panel hud-corners flex w-80 flex-col gap-3 rounded-2xl p-5">
        <div className="flex items-center justify-between">
          <span className="font-display text-sm font-bold tracking-wider text-hud-gold uppercase">
            Catan 3D · Cargando isla
          </span>
          <span className="font-num text-sm font-bold text-hud-gold">{pct}%</span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full border border-hud-oak-border bg-hud-deep">
          <div
            className="h-full rounded-full bg-gradient-to-r from-hud-amber-dark to-hud-amber transition-all duration-150"
            style={{ width: `${pct}%` }}
          />
        </div>
        <span className="truncate text-xs text-hud-muted">{label}</span>
      </div>
    </div>
  );
}

export function App() {
  const [game, setGame] = useState<GameState>(() =>
    createGameState(createClassicBoard(), 4, 2026)
  );
  const [buildMode, setBuildMode] = useState<BuildMode>("none");
  const [caravanTrip, setCaravanTrip] = useState<CaravanTrip | null>(null);
  const [rollPulse, setRollPulse] = useState(0);
  const [muted, setMuted] = useState(false);
  const [ambientOn, setAmbientOn] = useState(false);
  const [lighting, setLighting] = useState<LightingPreset>("day");
  const [animate, setAnimate] = useState(true);
  const [topDown, setTopDown] = useState(false);
  const [shadows, setShadows] = useState(true);
  const fpsRef = useRef<HTMLSpanElement | null>(null);
  const fxSeq = useRef(1);

  const [toast, setToast] = useState<string | null>(null);
  const [banner, setBanner] = useState<BannerEvent | null>(null);
  const [collectBursts, setCollectBursts] = useState<CollectBurst[]>([]);
  const [buildFxList, setBuildFxList] = useState<BuildFxEvent[]>([]);
  const [cardGains, setCardGains] = useState<CardGainPulse | null>(null);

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

  const showBanner = useCallback((title: string, subtitle?: string, accent?: string) => {
    setBanner({ id: fxSeq.current++, title, subtitle, accent });
  }, []);

  const handleCommand = useCallback(
    (cmd: GameCommand) => {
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
          else if (res.events.some((e) => e.type === "LONGEST_ROAD_CHANGED" || e.type === "LARGEST_ARMY_CHANGED")) sfx.achievement();
          else if (res.events.some((e) => e.type === "DICE_ROLLED")) sfx.dice();
          else if (res.events.some((e) => e.type === "ROBBER_MOVED")) sfx.robber();
          else if (res.events.some((e) => e.type === "BANK_TRADED" || e.type === "PLAYER_TRADED")) sfx.trade();
          else if (res.events.some((e) => e.type === "ROAD_BUILT" || e.type === "SETTLEMENT_PLACED" || e.type === "CITY_BUILT")) sfx.build();

          const firstProd = res.events.find((e) => e.type === "RESOURCE_PRODUCED");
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
            if (ev.total === 7) {
              showBanner("¡Salió un 7!", "El ladrón entra en acción", "var(--color-hud-coral)");
            }
          } else if (ev.type === "RESOURCE_PRODUCED") {
            newBursts.push({
              id: fxSeq.current++,
              hexId: ev.hexId,
              resource: ev.resource,
              amount: ev.amount,
            });
            if (ev.player === res.state.currentPlayer) {
              activeGains[ev.resource] = (activeGains[ev.resource] ?? 0) + ev.amount;
            }
          } else if (ev.type === "SETTLEMENT_PLACED" || ev.type === "CITY_BUILT") {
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
              ev.type === "PLAYER_TRADED" ? ev.partner : undefined
            );
            setCaravanTrip({ id: fxSeq.current++, ...route });
            setToast("¡Intercambio realizado!");
          } else if (ev.type === "LONGEST_ROAD_CHANGED") {
            showBanner(
              "¡Ruta más larga!",
              `${PLAYER_COLORS[ev.owner].name} lidera con ${ev.length} caminos`,
              "var(--color-hud-road)"
            );
          } else if (ev.type === "LARGEST_ARMY_CHANGED") {
            showBanner(
              "¡Mayor ejército!",
              `${PLAYER_COLORS[ev.owner].name} lidera con ${ev.size} caballeros`,
              "var(--color-hud-sky)"
            );
          } else if (ev.type === "TURN_ENDED") {
            const nextMeta = PLAYER_COLORS[ev.nextPlayer];
            showBanner(`Turno ${ev.turnNumber} · ${nextMeta.name}`, "Tirá los dados", nextMeta.hex);
          } else if (ev.type === "GAME_WON") {
            showBanner(`¡Victoria de ${PLAYER_COLORS[ev.winner].name}!`, "Nuevo señor de Catan", "var(--color-hud-amber)");
          }
        }

        if (newBuildFx.length > 0) setBuildFxList(newBuildFx);
        if (newBursts.length > 0) setCollectBursts(newBursts);
        if (Object.keys(activeGains).length > 0) {
          setCardGains({ id: fxSeq.current++, gains: activeGains });
        }

        return res.state;
      });
    },
    [muted, showBanner]
  );

  const handleClearMode = useCallback(() => setBuildMode("none"), []);

  const handleNewGame = useCallback((randomBoard: boolean) => {
    const seed = Math.floor(Math.random() * 1_000_000);
    const board = randomBoard ? createRandomBoard(seed) : createClassicBoard();
    setGame(createGameState(board, 4, seed));
    setBuildMode("none");
    setRollPulse(0);
    setCollectBursts([]);
    setBuildFxList([]);
    setToast(randomBoard ? "Nuevo mapa aleatorio balanceado" : "Mapa clásico");
  }, []);

  const debugActions: DebugActions = useMemo(
    () => ({
      skipSetup: () => {
        setGame((prev) => {
          let s = prev;
          let guard = 0;
          while ((s.phase === "setup_settlement" || s.phase === "setup_road") && guard < 32) {
            guard++;
            if (s.phase === "setup_settlement") {
              const v = Object.values(s.topology.vertices).find(
                (cand) =>
                  !s.buildings[cand.id] &&
                  !cand.neighborVertexIds.some((n) => s.buildings[n])
              );
              if (!v) break;
              s = dispatch(s, { type: "PLACE_SETTLEMENT", player: s.currentPlayer, vertexId: v.id }).state;
            } else if (s.phase === "setup_road" && s.lastPlacedSettlement) {
              const edge = Object.values(s.topology.edges).find(
                (e) =>
                  s.roads[e.id] === undefined &&
                  e.vertices.includes(s.lastPlacedSettlement!)
              );
              if (!edge) break;
              s = dispatch(s, { type: "PLACE_ROAD", player: s.currentPlayer, edgeId: edge.id }).state;
            }
          }
          return s;
        });
        showBanner("Setup completado", "Listo para tirar dados", "var(--color-hud-sky)");
      },

      grantResources: () => {
        setGame((prev) => ({
          ...prev,
          players: prev.players.map((p) =>
            p.id === prev.currentPlayer
              ? {
                  ...p,
                  resources: {
                    wood: p.resources.wood + 5,
                    clay: p.resources.clay + 5,
                    sheep: p.resources.sheep + 5,
                    wheat: p.resources.wheat + 5,
                    ore: p.resources.ore + 5,
                  },
                }
              : p
          ),
        }));
        setCardGains({
          id: fxSeq.current++,
          gains: { wood: 5, clay: 5, sheep: 5, wheat: 5, ore: 5 },
        });
        setToast("+5 de cada recurso (Debug)");
      },

      forceRoll: (total: number) => {
        const die1 = Math.max(1, Math.min(6, Math.floor(total / 2)));
        const die2 = Math.max(1, Math.min(6, total - die1));
        const realTotal = die1 + die2;
        if (!muted) sfx.dice();
        setRollPulse((k) => k + 1);

        setGame((prev) => {
          const nextPlayers = prev.players.map((p) => ({ ...p, resources: { ...p.resources } }));
          const bursts: CollectBurst[] = [];
          const gains: Partial<Record<Resource, number>> = {};

          if (realTotal === 7) {
            const pendingDiscards: Record<number, number> = {};
            for (const p of nextPlayers) {
              const count = totalCards(p.resources);
              if (count > 7) pendingDiscards[p.id] = Math.floor(count / 2);
            }
            showBanner("¡Salió un 7!", "El ladrón entra en acción", "var(--color-hud-coral)");
            return {
              ...prev,
              lastRoll: { die1, die2, total: realTotal },
              pendingDiscards,
              phase: Object.keys(pendingDiscards).length > 0 ? "discard_resources" : "move_robber",
            };
          }

          for (const hex of prev.board.hexes) {
            if (hex.token !== realTotal || hex.id === prev.robberHexId) continue;
            const res = BIOME_TO_RES[hex.biome];
            if (!res) continue;
            let hexProduced = 0;
            for (const [vId, b] of Object.entries(prev.buildings)) {
              const v = prev.topology.vertices[vId];
              if (!v || !v.hexIds.includes(hex.id)) continue;
              const amt = b.type === "city" ? 2 : 1;
              nextPlayers[b.owner].resources[res] += amt;
              hexProduced += amt;
              if (b.owner === prev.currentPlayer) {
                gains[res] = (gains[res] ?? 0) + amt;
              }
            }
            if (hexProduced > 0) {
              bursts.push({ id: fxSeq.current++, hexId: hex.id, resource: res, amount: hexProduced });
            }
          }

          if (bursts.length > 0) setCollectBursts(bursts);
          if (Object.keys(gains).length > 0) setCardGains({ id: fxSeq.current++, gains });

          return {
            ...prev,
            players: nextPlayers,
            lastRoll: { die1, die2, total: realTotal },
            phase: prev.phase === "roll_dice" ? "main" : prev.phase,
          };
        });
      },

      moveRobberToMountain: () => {
        setGame((prev) => {
          const mountain = prev.board.hexes.find((h) => h.biome === "mountain");
          if (!mountain) return prev;
          if (!muted) sfx.robber();
          return {
            ...prev,
            robberHexId: mountain.id,
            board: {
              ...prev.board,
              hexes: prev.board.hexes.map((h) => ({ ...h, hasRobber: h.id === mountain.id })),
            },
          };
        });
        setToast("Ladrón movido a Montaña (Debug)");
      },

      nextPlayer: () => {
        setGame((prev) => {
          const nextId = ((prev.currentPlayer + 1) % prev.players.length) as PlayerId;
          const nextTurn = prev.turnNumber + 1;
          const meta = PLAYER_COLORS[nextId];
          showBanner(`Turno ${nextTurn} · ${meta.name}`, "Cambio de turno (Debug)", meta.hex);
          return { ...prev, currentPlayer: nextId, turnNumber: nextTurn, phase: "main" };
        });
      },

      testBanner: () => {
        showBanner("¡Ruta más larga!", "Rojo lidera con 5 caminos", "var(--color-hud-amber)");
      },

      testCollect: () => {
        setGame((prev) => {
          const sampleHexes = prev.board.hexes.filter((h) => h.biome !== "desert").slice(0, 4);
          const bursts: CollectBurst[] = sampleHexes.map((h) => ({
            id: fxSeq.current++,
            hexId: h.id,
            resource: BIOME_TO_RES[h.biome] ?? "wood",
            amount: 1,
          }));
          setCollectBursts(bursts);
          setCardGains({ id: fxSeq.current++, gains: { wood: 1, wheat: 2, ore: 1 } });
          return prev;
        });
      },

      testCaravan: () => {
        if (!muted) sfx.trade();
        setGame((prev) => {
          const other = ((prev.currentPlayer + 1) % prev.players.length) as PlayerId;
          const route = computeCaravanRoute(prev, prev.currentPlayer, other);
          setCaravanTrip({ id: fxSeq.current++, ...route });
          return prev;
        });
      },

      forceWin: () => {
        setGame((prev) => {
          if (!muted) sfx.win();
          const winner = prev.currentPlayer;
          showBanner(`¡Victoria de ${PLAYER_COLORS[winner].name}!`, "10 Puntos de Victoria", "var(--color-hud-amber)");
          return {
            ...prev,
            phase: "finished",
            winner,
            players: prev.players.map((p) =>
              p.id === winner ? { ...p, victoryPoints: Math.max(10, p.victoryPoints) } : p
            ),
          };
        });
      },
    }),
    [muted, showBanner]
  );

  return (
    <div className="relative h-screen w-screen overflow-hidden select-none">
      <Canvas
        shadows={shadows}
        dpr={[1, 1.5]}
        camera={{ position: [9.5, 9.2, 11.5], fov: 38, near: 0.1, far: 100 }}
        gl={{ antialias: true, toneMappingExposure: 1.05 }}
      >
        <Suspense fallback={null}>
          <IslandScene
            game={game}
            buildMode={buildMode}
            onCommand={handleCommand}
            onClearMode={handleClearMode}
            caravanTrip={caravanTrip}
            rollPulse={rollPulse}
            animate={animate}
            topDown={topDown}
            shadows={shadows}
            lighting={lighting}
            fpsRef={fpsRef}
            collectBursts={collectBursts}
            buildFxList={buildFxList}
          />
        </Suspense>
      </Canvas>

      <LoadingOverlay />

      <GameHud
        game={game}
        buildMode={buildMode}
        setBuildMode={setBuildMode}
        onCommand={handleCommand}
        onNewGame={handleNewGame}
        animate={animate}
        setAnimate={setAnimate}
        topDown={topDown}
        setTopDown={setTopDown}
        shadows={shadows}
        setShadows={setShadows}
        muted={muted}
        setMuted={setMuted}
        ambientOn={ambientOn}
        setAmbientOn={setAmbientOn}
        lighting={lighting}
        setLighting={setLighting}
        fpsRef={fpsRef}
        rollPulse={rollPulse}
        toast={toast}
        banner={banner}
        cardGains={cardGains}
        debugActions={debugActions}
      />
    </div>
  );
}
