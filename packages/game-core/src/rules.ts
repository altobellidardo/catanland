import {
  axialToWorld,
  EDGE_DIRECTIONS,
  HEX_RADIUS,
  type Biome,
  type BoardData,
  type PlayerId,
} from "@catan/shared";
import { shuffle } from "./board";
import { nextFloat, rollDice, type RngState } from "./rng";
import { buildBoardTopology, type BoardTopology } from "./topology";

export type Resource = "wood" | "wheat" | "sheep" | "clay" | "ore";

export type DevCardKind =
  "knight" | "victory_point" | "road_building" | "year_of_plenty" | "monopoly";

export type GamePhase =
  | "setup_settlement"
  | "setup_road"
  | "roll_dice"
  | "discard_resources"
  | "move_robber"
  | "main"
  | "finished";

export interface ResourceHand {
  wood: number;
  wheat: number;
  sheep: number;
  clay: number;
  ore: number;
}

export interface PlayerState {
  id: PlayerId;
  resources: ResourceHand;
  devCards: DevCardKind[];
  devCardsBoughtThisTurn: DevCardKind[];
  knightsPlayed: number;
  victoryPoints: number;
  settlementsBuilt: number;
  citiesBuilt: number;
  roadsBuilt: number;
}

export interface GameState {
  board: BoardData;
  topology: BoardTopology;
  players: PlayerState[];
  currentPlayer: PlayerId;
  phase: GamePhase;
  turnNumber: number;
  setupRound: 1 | 2;
  setupIndex: number;
  lastPlacedSettlement: string | null;
  lastRoll: { die1: number; die2: number; total: number } | null;
  robberHexId: string;
  /** vertexId -> { owner, type } */
  buildings: Record<string, { owner: PlayerId; type: "settlement" | "city" }>;
  /** edgeId -> owner */
  roads: Record<string, PlayerId>;
  devDeck: DevCardKind[];
  playedDevCardThisTurn: boolean;
  /** playerId -> exact count of cards that must be discarded on a roll of 7 */
  pendingDiscards: Record<number, number>;
  longestRoadOwner: PlayerId | null;
  longestRoadLength: number;
  largestArmyOwner: PlayerId | null;
  largestArmySize: number;
  targetVictoryPoints: number;
  winner: PlayerId | null;
  rng: RngState;
}

export type GameCommand =
  | { type: "PLACE_SETTLEMENT"; player: PlayerId; vertexId: string }
  | { type: "PLACE_ROAD"; player: PlayerId; edgeId: string }
  | { type: "ROLL_DICE"; player: PlayerId }
  | {
      type: "DISCARD_RESOURCES";
      player: PlayerId;
      cards: Partial<ResourceHand>;
    }
  | { type: "MOVE_ROBBER"; player: PlayerId; hexId: string; victim?: PlayerId }
  | { type: "BUILD_ROAD"; player: PlayerId; edgeId: string }
  | { type: "BUILD_SETTLEMENT"; player: PlayerId; vertexId: string }
  | { type: "BUILD_CITY"; player: PlayerId; vertexId: string }
  | { type: "BUY_DEV_CARD"; player: PlayerId }
  | {
      type: "PLAY_DEV_CARD";
      player: PlayerId;
      card: Exclude<DevCardKind, "victory_point">;
      /** Used by year_of_plenty (2 picks) or monopoly (1 resource) */
      resources?: Resource[];
      /** Used by road_building (up to 2 edges) */
      edges?: string[];
    }
  | {
      type: "BANK_TRADE";
      player: PlayerId;
      give: Resource;
      receive: Resource;
      ratio?: 2 | 3 | 4;
    }
  | {
      type: "PLAYER_TRADE";
      player: PlayerId;
      partner: PlayerId;
      give: Partial<ResourceHand>;
      receive: Partial<ResourceHand>;
    }
  | { type: "END_TURN"; player: PlayerId };

export type GameEvent =
  | {
      type: "SETTLEMENT_PLACED";
      player: PlayerId;
      vertexId: string;
      setup: boolean;
    }
  | { type: "CITY_BUILT"; player: PlayerId; vertexId: string }
  | { type: "ROAD_BUILT"; player: PlayerId; edgeId: string; setup: boolean }
  | {
      type: "DICE_ROLLED";
      player: PlayerId;
      die1: number;
      die2: number;
      total: number;
    }
  | { type: "RESOURCES_DISCARDED"; player: PlayerId; amount: number }
  | {
      type: "RESOURCE_PRODUCED";
      player: PlayerId;
      resource: Resource;
      amount: number;
      hexId: string;
    }
  | { type: "ROBBER_MOVED"; player: PlayerId; hexId: string }
  | {
      type: "RESOURCE_STOLEN";
      player: PlayerId;
      victim: PlayerId;
      resource: Resource;
    }
  | { type: "DEV_CARD_BOUGHT"; player: PlayerId; card: DevCardKind }
  | { type: "DEV_CARD_PLAYED"; player: PlayerId; card: DevCardKind }
  | { type: "LONGEST_ROAD_CHANGED"; owner: PlayerId; length: number }
  | { type: "LARGEST_ARMY_CHANGED"; owner: PlayerId; size: number }
  | {
      type: "BANK_TRADED";
      player: PlayerId;
      give: Resource;
      receive: Resource;
      ratio: number;
    }
  | {
      type: "PLAYER_TRADED";
      player: PlayerId;
      partner: PlayerId;
      give: Partial<ResourceHand>;
      receive: Partial<ResourceHand>;
    }
  | { type: "TURN_ENDED"; nextPlayer: PlayerId; turnNumber: number }
  | { type: "GAME_WON"; winner: PlayerId }
  | { type: "COMMAND_REJECTED"; reason: string };

export const BIOME_TO_RESOURCE: Record<Biome, Resource | null> = {
  forest: "wood",
  wheat: "wheat",
  pasture: "sheep",
  clay: "clay",
  mountain: "ore",
  desert: null,
};

export const COSTS = {
  road: { wood: 1, clay: 1 },
  settlement: { wood: 1, clay: 1, wheat: 1, sheep: 1 },
  city: { wheat: 2, ore: 3 },
  devCard: { sheep: 1, wheat: 1, ore: 1 },
} as const;

const DEV_DECK_TEMPLATE: DevCardKind[] = [
  ...Array<DevCardKind>(14).fill("knight"),
  ...Array<DevCardKind>(5).fill("victory_point"),
  ...Array<DevCardKind>(2).fill("road_building"),
  ...Array<DevCardKind>(2).fill("year_of_plenty"),
  ...Array<DevCardKind>(2).fill("monopoly"),
];

function emptyHand(): ResourceHand {
  return { wood: 0, wheat: 0, sheep: 0, clay: 0, ore: 0 };
}

export function totalCards(hand: ResourceHand): number {
  return hand.wood + hand.wheat + hand.sheep + hand.clay + hand.ore;
}

function canAfford(hand: ResourceHand, cost: Partial<ResourceHand>): boolean {
  return (Object.entries(cost) as Array<[Resource, number]>).every(
    ([res, amt]) => hand[res] >= amt,
  );
}

function payCost(
  hand: ResourceHand,
  cost: Partial<ResourceHand>,
): ResourceHand {
  const next = { ...hand };
  for (const [res, amt] of Object.entries(cost) as Array<[Resource, number]>) {
    next[res] -= amt;
  }
  return next;
}

/** Computes the longest simple road path for a player, broken by opponent buildings. */
export function computeLongestRoad(state: GameState, player: PlayerId): number {
  const ownedEdges = Object.entries(state.roads)
    .filter(([, owner]) => owner === player)
    .map(([eid]) => eid);
  if (ownedEdges.length === 0) return 0;

  let best = 0;
  const visited = new Set<string>();

  const dfs = (vertexId: string, length: number) => {
    if (length > best) best = length;
    const building = state.buildings[vertexId];
    // Opponent settlement/city splits continuity through this vertex
    if (length > 0 && building && building.owner !== player) return;

    const v = state.topology.vertices[vertexId];
    if (!v) return;
    for (const eid of v.edgeIds) {
      if (state.roads[eid] !== player || visited.has(eid)) continue;
      const edge = state.topology.edges[eid];
      const nextV =
        edge.vertices[0] === vertexId ? edge.vertices[1] : edge.vertices[0];
      visited.add(eid);
      dfs(nextV, length + 1);
      visited.delete(eid);
    }
  };

  const startVertices = new Set<string>();
  for (const eid of ownedEdges) {
    const [a, b] = state.topology.edges[eid].vertices;
    startVertices.add(a);
    startVertices.add(b);
  }
  for (const vid of startVertices) dfs(vid, 0);
  return best;
}

function recalculateVictoryPoints(state: GameState): GameState {
  const nextPlayers = state.players.map((p) => {
    const vpCards = p.devCards.filter((c) => c === "victory_point").length;
    const bonusRoad = state.longestRoadOwner === p.id ? 2 : 0;
    const bonusArmy = state.largestArmyOwner === p.id ? 2 : 0;
    return {
      ...p,
      victoryPoints:
        p.settlementsBuilt +
        p.citiesBuilt * 2 +
        vpCards +
        bonusRoad +
        bonusArmy,
    };
  });
  return { ...state, players: nextPlayers };
}

function updateLongestRoad(state: GameState, events: GameEvent[]): GameState {
  let owner = state.longestRoadOwner;
  let bestLen = state.longestRoadLength;
  for (const p of state.players) {
    const len = computeLongestRoad(state, p.id);
    if (len >= 5 && len > bestLen) {
      bestLen = len;
      owner = p.id;
    }
  }
  if (owner !== null && owner !== state.longestRoadOwner) {
    events.push({ type: "LONGEST_ROAD_CHANGED", owner, length: bestLen });
  }
  return recalculateVictoryPoints({
    ...state,
    longestRoadOwner: owner,
    longestRoadLength: bestLen,
  });
}

function updateLargestArmy(state: GameState, events: GameEvent[]): GameState {
  let owner = state.largestArmyOwner;
  let bestSize = state.largestArmySize;
  for (const p of state.players) {
    if (p.knightsPlayed >= 3 && p.knightsPlayed > bestSize) {
      bestSize = p.knightsPlayed;
      owner = p.id;
    }
  }
  if (owner !== null && owner !== state.largestArmyOwner) {
    events.push({ type: "LARGEST_ARMY_CHANGED", owner, size: bestSize });
  }
  return recalculateVictoryPoints({
    ...state,
    largestArmyOwner: owner,
    largestArmySize: bestSize,
  });
}

function finalizeWinCheck(state: GameState, events: GameEvent[]) {
  const winner =
    state.players.find((p) => p.victoryPoints >= state.targetVictoryPoints)
      ?.id ?? null;
  if (winner !== null) {
    events.push({ type: "GAME_WON", winner });
    return { state: { ...state, winner, phase: "finished" as const }, events };
  }
  return { state, events };
}

export function createGameState(
  board: BoardData,
  playerCount: 3 | 4 = 4,
  seed = 1337,
  targetVictoryPoints = 10,
): GameState {
  const topology = buildBoardTopology(board);
  const desert =
    board.hexes.find((h) => h.biome === "desert") ?? board.hexes[0];
  const shuffledDeck = shuffle(DEV_DECK_TEMPLATE, { seed: seed + 991 });
  const players: PlayerState[] = Array.from(
    { length: playerCount },
    (_, idx) => ({
      id: idx as PlayerId,
      resources: emptyHand(),
      devCards: [],
      devCardsBoughtThisTurn: [],
      knightsPlayed: 0,
      victoryPoints: 0,
      settlementsBuilt: 0,
      citiesBuilt: 0,
      roadsBuilt: 0,
    }),
  );

  return {
    board,
    topology,
    players,
    currentPlayer: 0,
    phase: "setup_settlement",
    turnNumber: 1,
    setupRound: 1,
    setupIndex: 0,
    lastPlacedSettlement: null,
    lastRoll: null,
    robberHexId: desert.id,
    buildings: {},
    roads: {},
    devDeck: shuffledDeck.items,
    playedDevCardThisTurn: false,
    pendingDiscards: {},
    longestRoadOwner: null,
    longestRoadLength: 0,
    largestArmyOwner: null,
    largestArmySize: 0,
    targetVictoryPoints,
    winner: null,
    rng: shuffledDeck.rng,
  };
}

function reject(state: GameState, reason: string) {
  return { state, events: [{ type: "COMMAND_REJECTED", reason } as GameEvent] };
}

function isDistanceRuleValid(state: GameState, vertexId: string): boolean {
  const v = state.topology.vertices[vertexId];
  if (!v || state.buildings[vertexId]) return false;
  return v.neighborVertexIds.every((nId) => !state.buildings[nId]);
}

function hasConnectedRoad(
  state: GameState,
  player: PlayerId,
  vertexId: string,
): boolean {
  const v = state.topology.vertices[vertexId];
  return v ? v.edgeIds.some((eId) => state.roads[eId] === player) : false;
}

function canPlaceRoadAt(
  state: GameState,
  player: PlayerId,
  edgeId: string,
): boolean {
  const edge = state.topology.edges[edgeId];
  if (!edge || state.roads[edgeId] !== undefined) return false;
  return edge.vertices.some((vId) => {
    const b = state.buildings[vId];
    if (b && b.owner === player) return true;
    const v = state.topology.vertices[vId];
    return v.edgeIds.some(
      (other) => other !== edgeId && state.roads[other] === player,
    );
  });
}

export const ALL_RESOURCES: Resource[] = [
  "wood",
  "clay",
  "sheep",
  "wheat",
  "ore",
];

/** Returns the best bank/port exchange ratio (2, 3, or 4) owned by a player for each resource. */
export function getPlayerPortRatios(
  state: GameState,
  player: PlayerId,
): Record<Resource, 2 | 3 | 4> {
  const ratios: Record<Resource, 2 | 3 | 4> = {
    wood: 4,
    clay: 4,
    sheep: 4,
    wheat: 4,
    ore: 4,
  };

  for (const port of state.board.ports) {
    const landHex = state.board.hexes.find(
      (h) => h.coord.q === port.landCoord.q && h.coord.r === port.landCoord.r,
    );
    if (!landHex) continue;
    const vIds = state.topology.hexVertices[landHex.id] ?? [];
    if (vIds.length < 2) continue;

    // Match the exact outward dock direction rendered by HarborDock
    const [lx, lz] = axialToWorld(port.landCoord);
    const dir = EDGE_DIRECTIONS[port.edgeIndex];
    const [dx, dz] = axialToWorld(dir, 1.0);
    const len = Math.hypot(dx, dz) || 1;
    const targetX = lx + (dx / len) * (HEX_RADIUS * 0.9);
    const targetZ = lz + (dz / len) * (HEX_RADIUS * 0.9);

    const closest = [...vIds]
      .sort((a, b) => {
        const va = state.topology.vertices[a];
        const vb = state.topology.vertices[b];
        const da = (va.x - targetX) ** 2 + (va.z - targetZ) ** 2;
        const db = (vb.x - targetX) ** 2 + (vb.z - targetZ) ** 2;
        return da - db;
      })
      .slice(0, 2);

    const ownsPort = closest.some(
      (vId) => state.buildings[vId]?.owner === player,
    );
    if (!ownsPort) continue;

    if (port.kind === "generic") {
      for (const r of ALL_RESOURCES) {
        if (ratios[r] > 3) ratios[r] = 3;
      }
    } else if (ratios[port.kind] > 2) {
      ratios[port.kind] = 2;
    }
  }

  return ratios;
}

export function getTradeRatio(
  state: GameState,
  player: PlayerId,
  give: Resource,
): 2 | 3 | 4 {
  return getPlayerPortRatios(state, player)[give];
}

/** Returns unique rival player IDs adjacent to hexId who hold at least 1 resource card. */
export function getRobberVictims(
  state: GameState,
  hexId: string,
  thief: PlayerId,
): PlayerId[] {
  const vIds = state.topology.hexVertices[hexId] ?? [];
  const seen = new Set<PlayerId>();
  for (const vId of vIds) {
    const b = state.buildings[vId];
    if (!b || b.owner === thief) continue;
    if (totalCards(state.players[b.owner].resources) > 0) {
      seen.add(b.owner);
    }
  }
  return Array.from(seen);
}

export function dispatch(
  state: GameState,
  cmd: GameCommand,
): { state: GameState; events: GameEvent[] } {
  if (state.phase === "finished") {
    return reject(state, "La partida ya terminó");
  }

  // DISCARD_RESOURCES may be sent by any player listed in pendingDiscards
  if (cmd.type !== "DISCARD_RESOURCES" && cmd.player !== state.currentPlayer) {
    return reject(state, "No es el turno de este jugador");
  }

  const events: GameEvent[] = [];
  const nextPlayers = state.players.map((p) => ({
    ...p,
    resources: { ...p.resources },
    devCards: [...p.devCards],
    devCardsBoughtThisTurn: [...p.devCardsBoughtThisTurn],
  }));
  const player = nextPlayers[cmd.player];

  switch (cmd.type) {
    case "PLACE_SETTLEMENT": {
      if (state.phase !== "setup_settlement") {
        return reject(state, "Solo válido en colocación inicial");
      }
      if (!isDistanceRuleValid(state, cmd.vertexId)) {
        return reject(
          state,
          "Vértice inválido o demasiado cerca de otro poblado",
        );
      }
      player.settlementsBuilt += 1;
      events.push({
        type: "SETTLEMENT_PLACED",
        player: cmd.player,
        vertexId: cmd.vertexId,
        setup: true,
      });

      if (state.setupRound === 2) {
        const v = state.topology.vertices[cmd.vertexId];
        for (const hId of v.hexIds) {
          const hex = state.board.hexes.find((h) => h.id === hId);
          const res = hex ? BIOME_TO_RESOURCE[hex.biome] : null;
          if (res && hex) {
            player.resources[res] += 1;
            events.push({
              type: "RESOURCE_PRODUCED",
              player: cmd.player,
              resource: res,
              amount: 1,
              hexId: hex.id,
            });
          }
        }
      }

      const nextState = recalculateVictoryPoints({
        ...state,
        players: nextPlayers,
        buildings: {
          ...state.buildings,
          [cmd.vertexId]: { owner: cmd.player, type: "settlement" },
        },
        lastPlacedSettlement: cmd.vertexId,
        phase: "setup_road",
      });
      return { state: nextState, events };
    }

    case "PLACE_ROAD": {
      if (state.phase !== "setup_road" || !state.lastPlacedSettlement) {
        return reject(
          state,
          "Solo válido justo después de colocar poblado inicial",
        );
      }
      const edge = state.topology.edges[cmd.edgeId];
      if (
        !edge ||
        state.roads[cmd.edgeId] !== undefined ||
        !edge.vertices.includes(state.lastPlacedSettlement)
      ) {
        return reject(
          state,
          "El camino debe conectarse al último poblado colocado",
        );
      }
      player.roadsBuilt += 1;
      events.push({
        type: "ROAD_BUILT",
        player: cmd.player,
        edgeId: cmd.edgeId,
        setup: true,
      });

      const count = state.players.length;
      let nextRound: 1 | 2 = state.setupRound;
      let nextIdx = state.setupIndex;
      let nextPhase: GamePhase = "setup_settlement";
      let nextPlayer: PlayerId = state.currentPlayer;

      if (state.setupRound === 1) {
        if (state.setupIndex < count - 1) {
          nextIdx += 1;
          nextPlayer = nextIdx as PlayerId;
        } else {
          nextRound = 2;
          nextIdx = count - 1;
          nextPlayer = nextIdx as PlayerId;
        }
      } else {
        if (state.setupIndex > 0) {
          nextIdx -= 1;
          nextPlayer = nextIdx as PlayerId;
        } else {
          nextPhase = "roll_dice";
          nextPlayer = 0;
        }
      }

      return {
        state: {
          ...state,
          players: nextPlayers,
          roads: { ...state.roads, [cmd.edgeId]: cmd.player },
          lastPlacedSettlement: null,
          setupRound: nextRound,
          setupIndex: nextIdx,
          currentPlayer: nextPlayer,
          phase: nextPhase,
        },
        events,
      };
    }

    case "ROLL_DICE": {
      if (state.phase !== "roll_dice") {
        return reject(state, "No es momento de tirar dados");
      }
      const roll = rollDice(state.rng);
      events.push({
        type: "DICE_ROLLED",
        player: cmd.player,
        die1: roll.die1,
        die2: roll.die2,
        total: roll.total,
      });

      if (roll.total === 7) {
        const pendingDiscards: Record<number, number> = {};
        for (const p of nextPlayers) {
          const cnt = totalCards(p.resources);
          if (cnt > 7) {
            pendingDiscards[p.id] = Math.floor(cnt / 2);
          }
        }
        const hasDiscards = Object.keys(pendingDiscards).length > 0;
        return {
          state: {
            ...state,
            rng: roll.rng,
            lastRoll: { die1: roll.die1, die2: roll.die2, total: roll.total },
            pendingDiscards,
            phase: hasDiscards ? "discard_resources" : "move_robber",
          },
          events,
        };
      }

      for (const hex of state.board.hexes) {
        if (hex.token !== roll.total || hex.id === state.robberHexId) continue;
        const res = BIOME_TO_RESOURCE[hex.biome];
        if (!res) continue;
        const vIds = state.topology.hexVertices[hex.id] ?? [];
        for (const vId of vIds) {
          const b = state.buildings[vId];
          if (!b) continue;
          const amount = b.type === "city" ? 2 : 1;
          nextPlayers[b.owner].resources[res] += amount;
          events.push({
            type: "RESOURCE_PRODUCED",
            player: b.owner,
            resource: res,
            amount,
            hexId: hex.id,
          });
        }
      }

      return {
        state: {
          ...state,
          players: nextPlayers,
          rng: roll.rng,
          lastRoll: { die1: roll.die1, die2: roll.die2, total: roll.total },
          phase: "main",
        },
        events,
      };
    }

    case "DISCARD_RESOURCES": {
      if (state.phase !== "discard_resources") {
        return reject(state, "No corresponde descartar cartas");
      }
      const required = state.pendingDiscards[cmd.player];
      if (!required) {
        return reject(state, "Este jugador no debe descartar");
      }
      const sum = Object.values(cmd.cards).reduce((a, b) => a + (b ?? 0), 0);
      if (sum !== required) {
        return reject(state, `Debés descartar exactamente ${required} cartas`);
      }
      if (!canAfford(player.resources, cmd.cards)) {
        return reject(state, "No tenés esas cartas para descartar");
      }
      player.resources = payCost(player.resources, cmd.cards);
      const nextPending = { ...state.pendingDiscards };
      delete nextPending[cmd.player];
      events.push({
        type: "RESOURCES_DISCARDED",
        player: cmd.player,
        amount: required,
      });
      return {
        state: {
          ...state,
          players: nextPlayers,
          pendingDiscards: nextPending,
          phase:
            Object.keys(nextPending).length === 0
              ? "move_robber"
              : "discard_resources",
        },
        events,
      };
    }

    case "MOVE_ROBBER": {
      if (state.phase !== "move_robber") {
        return reject(state, "No corresponde mover el ladrón");
      }
      if (cmd.hexId === state.robberHexId) {
        return reject(state, "El ladrón debe moverse a otra casilla");
      }
      if (!state.board.hexes.some((h) => h.id === cmd.hexId)) {
        return reject(state, "Casilla inexistente");
      }
      events.push({
        type: "ROBBER_MOVED",
        player: cmd.player,
        hexId: cmd.hexId,
      });

      let nextRng = state.rng;
      const victims = getRobberVictims(state, cmd.hexId, cmd.player);
      const chosenVictim =
        victims.length === 1
          ? victims[0]
          : cmd.victim !== undefined && victims.includes(cmd.victim)
            ? cmd.victim
            : victims[0];

      if (chosenVictim !== undefined) {
        const victimPlayer = nextPlayers[chosenVictim];
        const pool: Resource[] = [];
        for (const r of ALL_RESOURCES) {
          for (let i = 0; i < victimPlayer.resources[r]; i++) {
            pool.push(r);
          }
        }
        if (pool.length > 0) {
          const step = nextFloat(nextRng);
          nextRng = step.rng;
          const stolen = pool[Math.floor(step.value * pool.length)];
          victimPlayer.resources[stolen] -= 1;
          player.resources[stolen] += 1;
          events.push({
            type: "RESOURCE_STOLEN",
            player: cmd.player,
            victim: chosenVictim,
            resource: stolen,
          });
        }
      }

      return {
        state: {
          ...state,
          players: nextPlayers,
          rng: nextRng,
          robberHexId: cmd.hexId,
          phase: "main",
        },
        events,
      };
    }

    case "BUILD_ROAD": {
      if (state.phase !== "main")
        return reject(state, "No podés construir ahora");
      if (!canAfford(player.resources, COSTS.road))
        return reject(state, "Recursos insuficientes");
      if (!canPlaceRoadAt(state, cmd.player, cmd.edgeId))
        return reject(state, "Arista inválida");
      player.resources = payCost(player.resources, COSTS.road);
      player.roadsBuilt += 1;
      events.push({
        type: "ROAD_BUILT",
        player: cmd.player,
        edgeId: cmd.edgeId,
        setup: false,
      });
      const nextState = updateLongestRoad(
        {
          ...state,
          players: nextPlayers,
          roads: { ...state.roads, [cmd.edgeId]: cmd.player },
        },
        events,
      );
      return finalizeWinCheck(nextState, events);
    }

    case "BUILD_SETTLEMENT": {
      if (state.phase !== "main")
        return reject(state, "No podés construir ahora");
      if (!canAfford(player.resources, COSTS.settlement))
        return reject(state, "Recursos insuficientes");
      if (!isDistanceRuleValid(state, cmd.vertexId))
        return reject(state, "Vértice inválido");
      if (!hasConnectedRoad(state, cmd.player, cmd.vertexId)) {
        return reject(state, "Debe conectarse a un camino propio");
      }
      player.resources = payCost(player.resources, COSTS.settlement);
      player.settlementsBuilt += 1;
      events.push({
        type: "SETTLEMENT_PLACED",
        player: cmd.player,
        vertexId: cmd.vertexId,
        setup: false,
      });
      const nextState = recalculateVictoryPoints({
        ...state,
        players: nextPlayers,
        buildings: {
          ...state.buildings,
          [cmd.vertexId]: { owner: cmd.player, type: "settlement" },
        },
      });
      return finalizeWinCheck(nextState, events);
    }

    case "BUILD_CITY": {
      if (state.phase !== "main")
        return reject(state, "No podés construir ahora");
      if (!canAfford(player.resources, COSTS.city))
        return reject(state, "Recursos insuficientes");
      const existing = state.buildings[cmd.vertexId];
      if (
        !existing ||
        existing.owner !== cmd.player ||
        existing.type !== "settlement"
      ) {
        return reject(
          state,
          "Necesitás un poblado propio para mejorar a ciudad",
        );
      }
      player.resources = payCost(player.resources, COSTS.city);
      player.settlementsBuilt -= 1;
      player.citiesBuilt += 1;
      events.push({
        type: "CITY_BUILT",
        player: cmd.player,
        vertexId: cmd.vertexId,
      });
      const nextState = recalculateVictoryPoints({
        ...state,
        players: nextPlayers,
        buildings: {
          ...state.buildings,
          [cmd.vertexId]: { owner: cmd.player, type: "city" },
        },
      });
      return finalizeWinCheck(nextState, events);
    }

    case "BUY_DEV_CARD": {
      if (state.phase !== "main")
        return reject(state, "No podés comprar cartas ahora");
      if (state.devDeck.length === 0)
        return reject(state, "No quedan cartas de desarrollo");
      if (!canAfford(player.resources, COSTS.devCard))
        return reject(state, "Recursos insuficientes");
      player.resources = payCost(player.resources, COSTS.devCard);
      const [card, ...restDeck] = state.devDeck;
      player.devCards.push(card);
      player.devCardsBoughtThisTurn.push(card);
      events.push({ type: "DEV_CARD_BOUGHT", player: cmd.player, card });
      const nextState = recalculateVictoryPoints({
        ...state,
        players: nextPlayers,
        devDeck: restDeck,
      });
      return finalizeWinCheck(nextState, events);
    }

    case "PLAY_DEV_CARD": {
      if (state.phase !== "main" && state.phase !== "roll_dice") {
        return reject(state, "No podés jugar cartas de desarrollo ahora");
      }
      if (state.playedDevCardThisTurn) {
        return reject(state, "Ya jugaste una carta de desarrollo este turno");
      }
      const totalOwned = player.devCards.filter((c) => c === cmd.card).length;
      const boughtNow = player.devCardsBoughtThisTurn.filter(
        (c) => c === cmd.card,
      ).length;
      if (totalOwned - boughtNow <= 0) {
        return reject(
          state,
          "No tenés esa carta disponible para jugar este turno",
        );
      }
      const removeIdx = player.devCards.indexOf(cmd.card);
      player.devCards.splice(removeIdx, 1);
      events.push({
        type: "DEV_CARD_PLAYED",
        player: cmd.player,
        card: cmd.card,
      });

      let nextState: GameState = {
        ...state,
        players: nextPlayers,
        playedDevCardThisTurn: true,
      };

      if (cmd.card === "knight") {
        player.knightsPlayed += 1;
        nextState = updateLargestArmy(
          { ...nextState, phase: "move_robber" },
          events,
        );
        return finalizeWinCheck(nextState, events);
      }
      if (cmd.card === "year_of_plenty") {
        const picks = (cmd.resources ?? []).slice(0, 2);
        for (const r of picks) player.resources[r] += 1;
      } else if (cmd.card === "monopoly") {
        const target = cmd.resources?.[0];
        if (target) {
          for (const other of nextPlayers) {
            if (other.id === cmd.player) continue;
            player.resources[target] += other.resources[target];
            other.resources[target] = 0;
          }
        }
      } else if (cmd.card === "road_building") {
        const nextRoads = { ...nextState.roads };
        for (const eId of (cmd.edges ?? []).slice(0, 2)) {
          if (
            canPlaceRoadAt({ ...nextState, roads: nextRoads }, cmd.player, eId)
          ) {
            nextRoads[eId] = cmd.player;
            player.roadsBuilt += 1;
            events.push({
              type: "ROAD_BUILT",
              player: cmd.player,
              edgeId: eId,
              setup: false,
            });
          }
        }
        nextState = updateLongestRoad(
          { ...nextState, roads: nextRoads },
          events,
        );
      }

      return finalizeWinCheck(nextState, events);
    }

    case "BANK_TRADE": {
      if (state.phase !== "main")
        return reject(state, "No podés comerciar ahora");
      if (cmd.give === cmd.receive)
        return reject(state, "Elegí recursos distintos");
      const bestRatio = getTradeRatio(state, cmd.player, cmd.give);
      const ratio = cmd.ratio !== undefined ? Math.max(bestRatio, cmd.ratio) : bestRatio;
      if (player.resources[cmd.give] < ratio) {
        return reject(state, `Necesitás ${ratio} de ${cmd.give}`);
      }
      player.resources[cmd.give] -= ratio;
      player.resources[cmd.receive] += 1;
      events.push({
        type: "BANK_TRADED",
        player: cmd.player,
        give: cmd.give,
        receive: cmd.receive,
        ratio,
      });
      return { state: { ...state, players: nextPlayers }, events };
    }

    case "PLAYER_TRADE": {
      if (state.phase !== "main")
        return reject(state, "No podés comerciar ahora");
      if (cmd.partner === cmd.player)
        return reject(state, "Elegí otro jugador");
      const partner = nextPlayers[cmd.partner];
      if (!partner) return reject(state, "Jugador inválido");
      const giveTotal = Object.values(cmd.give).reduce(
        (a, b) => a + (b ?? 0),
        0,
      );
      const recvTotal = Object.values(cmd.receive).reduce(
        (a, b) => a + (b ?? 0),
        0,
      );
      if (giveTotal <= 0 || recvTotal <= 0) {
        return reject(
          state,
          "La oferta debe incluir al menos un recurso por lado",
        );
      }
      if (!canAfford(player.resources, cmd.give)) {
        return reject(state, "No tenés los recursos que ofrecés");
      }
      if (!canAfford(partner.resources, cmd.receive)) {
        return reject(state, "El otro jugador no tiene los recursos pedidos");
      }
      player.resources = payCost(player.resources, cmd.give);
      partner.resources = payCost(partner.resources, cmd.receive);
      for (const [res, amt] of Object.entries(cmd.receive) as Array<
        [Resource, number]
      >) {
        player.resources[res] += amt;
      }
      for (const [res, amt] of Object.entries(cmd.give) as Array<
        [Resource, number]
      >) {
        partner.resources[res] += amt;
      }
      events.push({
        type: "PLAYER_TRADED",
        player: cmd.player,
        partner: cmd.partner,
        give: cmd.give,
        receive: cmd.receive,
      });
      return { state: { ...state, players: nextPlayers }, events };
    }

    case "END_TURN": {
      if (state.phase !== "main")
        return reject(state, "No podés terminar el turno todavía");
      // Clear bought-this-turn locks for next turns
      player.devCardsBoughtThisTurn = [];
      const nextPlayer = ((state.currentPlayer + 1) %
        state.players.length) as PlayerId;
      const nextTurn =
        nextPlayer === 0 ? state.turnNumber + 1 : state.turnNumber;
      events.push({ type: "TURN_ENDED", nextPlayer, turnNumber: nextTurn });
      return {
        state: {
          ...state,
          players: nextPlayers,
          currentPlayer: nextPlayer,
          turnNumber: nextTurn,
          playedDevCardThisTurn: false,
          phase: "roll_dice",
        },
        events,
      };
    }
  }
}
