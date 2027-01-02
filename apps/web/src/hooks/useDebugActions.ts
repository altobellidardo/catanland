import {
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
  useMemo,
} from "react";
import {
  dispatch,
  totalCards,
  type GameState,
  type Resource,
} from "@catan/game-core";
import { PLAYER_COLORS, type PlayerId } from "@catan/shared";
import type {
  CaravanTrip,
  CardGainPulse,
  CollectBurst,
  DebugActions,
} from "../fx";
import { sfx } from "../sound";

export interface UseDebugActionsParams {
  setGame: Dispatch<SetStateAction<GameState>>;
  botPlayers: ReadonlySet<PlayerId>;
  muted: boolean;
  fxSeq: MutableRefObject<number>;
  biomeToRes: Partial<Record<string, Resource>>;
  computeCaravanRoute: (
    state: GameState,
    fromPlayer: PlayerId,
    partner?: PlayerId,
  ) => {
    from: [number, number];
    to: [number, number];
    waypoints?: [number, number][];
  };
  showBanner: (title: string, subtitle?: string, accent?: string) => void;
  setToast: Dispatch<SetStateAction<string | null>>;
  setRollPulse: Dispatch<SetStateAction<number>>;
  setCollectBursts: Dispatch<SetStateAction<CollectBurst[]>>;
  setCardGains: Dispatch<SetStateAction<CardGainPulse | null>>;
  setCaravanTrip: Dispatch<SetStateAction<CaravanTrip | null>>;
}

export function useDebugActions({
  setGame,
  botPlayers,
  muted,
  fxSeq,
  biomeToRes,
  computeCaravanRoute,
  showBanner,
  setToast,
  setRollPulse,
  setCollectBursts,
  setCardGains,
  setCaravanTrip,
}: UseDebugActionsParams): DebugActions {
  return useMemo(
    () => ({
      skipSetup: () => {
        setGame((prev) => {
          let s = prev;
          let guard = 0;
          while (
            (s.phase === "setup_settlement" || s.phase === "setup_road") &&
            guard < 32
          ) {
            guard++;
            if (s.phase === "setup_settlement") {
              const v = Object.values(s.topology.vertices).find(
                (cand) =>
                  !s.buildings[cand.id] &&
                  !cand.neighborVertexIds.some((n) => s.buildings[n]),
              );
              if (!v) break;
              s = dispatch(s, {
                type: "PLACE_SETTLEMENT",
                player: s.currentPlayer,
                vertexId: v.id,
              }).state;
            } else if (s.phase === "setup_road" && s.lastPlacedSettlement) {
              const edge = Object.values(s.topology.edges).find(
                (e) =>
                  s.roads[e.id] === undefined &&
                  e.vertices.includes(s.lastPlacedSettlement!),
              );
              if (!edge) break;
              s = dispatch(s, {
                type: "PLACE_ROAD",
                player: s.currentPlayer,
                edgeId: edge.id,
              }).state;
            }
          }
          return s;
        });
        showBanner(
          "Setup completado",
          "Listo para tirar dados",
          "var(--color-hud-sky)",
        );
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
              : p,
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
          const nextPlayers = prev.players.map((p) => ({
            ...p,
            resources: { ...p.resources },
          }));
          const bursts: CollectBurst[] = [];
          const gains: Partial<Record<Resource, number>> = {};

          if (realTotal === 7) {
            const pendingDiscards: Record<number, number> = {};
            for (const p of nextPlayers) {
              const count = totalCards(p.resources);
              if (count > 7) pendingDiscards[p.id] = Math.floor(count / 2);
            }
            showBanner(
              "¡Salió un 7!",
              "El ladrón entra en acción",
              "var(--color-hud-coral)",
            );
            return {
              ...prev,
              lastRoll: { die1, die2, total: realTotal },
              pendingDiscards,
              phase:
                Object.keys(pendingDiscards).length > 0
                  ? "discard_resources"
                  : "move_robber",
            };
          }

          for (const hex of prev.board.hexes) {
            if (hex.token !== realTotal || hex.id === prev.robberHexId)
              continue;
            const res = biomeToRes[hex.biome];
            if (!res) continue;
            let hexProduced = 0;
            for (const [vId, b] of Object.entries(prev.buildings)) {
              const v = prev.topology.vertices[vId];
              if (!v || !v.hexIds.includes(hex.id)) continue;
              const amt = b.type === "city" ? 2 : 1;
              nextPlayers[b.owner].resources[res] += amt;
              hexProduced += amt;
              if (b.owner === prev.currentPlayer && !botPlayers.has(b.owner)) {
                gains[res] = (gains[res] ?? 0) + amt;
              }
            }
            if (hexProduced > 0) {
              bursts.push({
                id: fxSeq.current++,
                hexId: hex.id,
                resource: res,
                amount: hexProduced,
              });
            }
          }

          if (bursts.length > 0) setCollectBursts(bursts);
          if (Object.keys(gains).length > 0)
            setCardGains({ id: fxSeq.current++, gains });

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
              hexes: prev.board.hexes.map((h) => ({
                ...h,
                hasRobber: h.id === mountain.id,
              })),
            },
          };
        });
        setToast("Ladrón movido a Montaña (Debug)");
      },

      nextPlayer: () => {
        setGame((prev) => {
          const nextId = ((prev.currentPlayer + 1) %
            prev.players.length) as PlayerId;
          const nextTurn = prev.turnNumber + 1;
          const meta = PLAYER_COLORS[nextId];
          showBanner(
            `Turno ${nextTurn} · ${meta.name}`,
            "Cambio de turno (Debug)",
            meta.hex,
          );
          return {
            ...prev,
            currentPlayer: nextId,
            turnNumber: nextTurn,
            phase: "main",
          };
        });
      },

      testBanner: () => {
        showBanner(
          "¡Ruta más larga!",
          "Rojo lidera con 5 caminos",
          "var(--color-hud-amber)",
        );
      },

      testCollect: () => {
        setGame((prev) => {
          const sampleHexes = prev.board.hexes
            .filter((h) => h.biome !== "desert")
            .slice(0, 4);
          const bursts: CollectBurst[] = sampleHexes.map((h) => ({
            id: fxSeq.current++,
            hexId: h.id,
            resource: biomeToRes[h.biome] ?? "wood",
            amount: 1,
          }));
          setCollectBursts(bursts);
          setCardGains({
            id: fxSeq.current++,
            gains: { wood: 1, wheat: 2, ore: 1 },
          });
          return prev;
        });
      },

      testCaravan: () => {
        if (!muted) sfx.trade();
        setGame((prev) => {
          const other = ((prev.currentPlayer + 1) %
            prev.players.length) as PlayerId;
          const route = computeCaravanRoute(prev, prev.currentPlayer, other);
          setCaravanTrip({ id: fxSeq.current++, ...route });
          return prev;
        });
      },

      forceWin: () => {
        setGame((prev) => {
          if (!muted) sfx.win();
          const winner = prev.currentPlayer;
          showBanner(
            `¡Victoria de ${PLAYER_COLORS[winner].name}!`,
            "10 Puntos de Victoria",
            "var(--color-hud-amber)",
          );
          return {
            ...prev,
            phase: "finished",
            winner,
            players: prev.players.map((p) =>
              p.id === winner
                ? { ...p, victoryPoints: Math.max(10, p.victoryPoints) }
                : p,
            ),
          };
        });
      },
    }),
    [
      botPlayers,
      biomeToRes,
      computeCaravanRoute,
      fxSeq,
      muted,
      setCardGains,
      setCaravanTrip,
      setCollectBursts,
      setGame,
      setRollPulse,
      setToast,
      showBanner,
    ],
  );
}
