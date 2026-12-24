import type { Biome, BoardData, PlayerId } from "@catan/shared";
import { rollDice, type RngState } from "./rng";
import { buildBoardTopology, type BoardTopology } from "./topology";

export type Resource = "wood" | "wheat" | "sheep" | "clay" | "ore";

export type GamePhase =
  | "setup_settlement"
  | "setup_road"
  | "roll_dice"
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
  winner: PlayerId | null;
  rng: RngState;
}

export type GameCommand =
  | { type: "PLACE_SETTLEMENT"; player: PlayerId; vertexId: string }
  | { type: "PLACE_ROAD"; player: PlayerId; edgeId: string }
  | { type: "ROLL_DICE"; player: PlayerId }
  | { type: "MOVE_ROBBER"; player: PlayerId; hexId: string }
  | { type: "BUILD_ROAD"; player: PlayerId; edgeId: string }
  | { type: "BUILD_SETTLEMENT"; player: PlayerId; vertexId: string }
  | { type: "BUILD_CITY"; player: PlayerId; vertexId: string }
  | {
      type: "BANK_TRADE";
      player: PlayerId;
      give: Resource;
      receive: Resource;
      ratio?: 2 | 3 | 4;
    }
  | { type: "END_TURN"; player: PlayerId };

export type GameEvent =
  | { type: "SETTLEMENT_PLACED"; player: PlayerId; vertexId: string; setup: boolean }
  | { type: "CITY_BUILT"; player: PlayerId; vertexId: string }
  | { type: "ROAD_BUILT"; player: PlayerId; edgeId: string; setup: boolean }
  | { type: "DICE_ROLLED"; player: PlayerId; die1: number; die2: number; total: number }
  | { type: "RESOURCE_PRODUCED"; player: PlayerId; resource: Resource; amount: number; hexId: string }
  | { type: "ROBBER_MOVED"; player: PlayerId; hexId: string }
  | { type: "BANK_TRADED"; player: PlayerId; give: Resource; receive: Resource; ratio: number }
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
} as const;

function emptyHand(): ResourceHand {
  return { wood: 0, wheat: 0, sheep: 0, clay: 0, ore: 0 };
}

function canAfford(hand: ResourceHand, cost: Partial<ResourceHand>): boolean {
  return (Object.entries(cost) as Array<[Resource, number]>).every(
    ([res, amt]) => hand[res] >= amt
  );
}

function payCost(hand: ResourceHand, cost: Partial<ResourceHand>): ResourceHand {
  const next = { ...hand };
  for (const [res, amt] of Object.entries(cost) as Array<[Resource, number]>) {
    next[res] -= amt;
  }
  return next;
}

export function createGameState(
  board: BoardData,
  playerCount: 3 | 4 = 4,
  seed = 1337
): GameState {
  const topology = buildBoardTopology(board);
  const desert = board.hexes.find((h) => h.biome === "desert") ?? board.hexes[0];
  const players: PlayerState[] = Array.from({ length: playerCount }, (_, idx) => ({
    id: idx as PlayerId,
    resources: emptyHand(),
    victoryPoints: 0,
    settlementsBuilt: 0,
    citiesBuilt: 0,
    roadsBuilt: 0,
  }));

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
    winner: null,
    rng: { seed },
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

function hasConnectedRoad(state: GameState, player: PlayerId, vertexId: string): boolean {
  const v = state.topology.vertices[vertexId];
  return v ? v.edgeIds.some((eId) => state.roads[eId] === player) : false;
}

function canPlaceRoadAt(state: GameState, player: PlayerId, edgeId: string): boolean {
  const edge = state.topology.edges[edgeId];
  if (!edge || state.roads[edgeId] !== undefined) return false;
  return edge.vertices.some((vId) => {
    const b = state.buildings[vId];
    if (b && b.owner === player) return true;
    const v = state.topology.vertices[vId];
    return v.edgeIds.some((other) => other !== edgeId && state.roads[other] === player);
  });
}

function checkWinner(state: GameState): PlayerId | null {
  const w = state.players.find((p) => p.victoryPoints >= 10);
  return w ? w.id : null;
}

export function dispatch(
  state: GameState,
  cmd: GameCommand
): { state: GameState; events: GameEvent[] } {
  if (state.phase === "finished") {
    return reject(state, "La partida ya terminó");
  }
  if (cmd.player !== state.currentPlayer) {
    return reject(state, "No es el turno de este jugador");
  }

  const events: GameEvent[] = [];
  const nextPlayers = state.players.map((p) => ({
    ...p,
    resources: { ...p.resources },
  }));
  const player = nextPlayers[cmd.player];

  switch (cmd.type) {
    case "PLACE_SETTLEMENT": {
      if (state.phase !== "setup_settlement") {
        return reject(state, "Solo válido en colocación inicial");
      }
      if (!isDistanceRuleValid(state, cmd.vertexId)) {
        return reject(state, "Vértice inválido o demasiado cerca de otro poblado");
      }
      player.settlementsBuilt += 1;
      player.victoryPoints += 1;
      const nextBuildings = {
        ...state.buildings,
        [cmd.vertexId]: { owner: cmd.player, type: "settlement" as const },
      };
      events.push({
        type: "SETTLEMENT_PLACED",
        player: cmd.player,
        vertexId: cmd.vertexId,
        setup: true,
      });

      // On setup round 2, grant 1 starting resource per adjacent non-desert hex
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

      return {
        state: {
          ...state,
          players: nextPlayers,
          buildings: nextBuildings,
          lastPlacedSettlement: cmd.vertexId,
          phase: "setup_road",
        },
        events,
      };
    }

    case "PLACE_ROAD": {
      if (state.phase !== "setup_road" || !state.lastPlacedSettlement) {
        return reject(state, "Solo válido justo después de colocar poblado inicial");
      }
      const edge = state.topology.edges[cmd.edgeId];
      if (
        !edge ||
        state.roads[cmd.edgeId] !== undefined ||
        !edge.vertices.includes(state.lastPlacedSettlement)
      ) {
        return reject(state, "El camino debe conectarse al último poblado colocado");
      }
      player.roadsBuilt += 1;
      const nextRoads = { ...state.roads, [cmd.edgeId]: cmd.player };
      events.push({
        type: "ROAD_BUILT",
        player: cmd.player,
        edgeId: cmd.edgeId,
        setup: true,
      });

      // Snake turn order: 0->1->...->N-1 then N-1->...->1->0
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
          roads: nextRoads,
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
        return {
          state: {
            ...state,
            rng: roll.rng,
            lastRoll: { die1: roll.die1, die2: roll.die2, total: roll.total },
            phase: "move_robber",
          },
          events,
        };
      }

      // Produce resources on matching hexes not blocked by the robber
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
      events.push({ type: "ROBBER_MOVED", player: cmd.player, hexId: cmd.hexId });
      return {
        state: {
          ...state,
          robberHexId: cmd.hexId,
          phase: "main",
        },
        events,
      };
    }

    case "BUILD_ROAD": {
      if (state.phase !== "main") return reject(state, "No podés construir ahora");
      if (!canAfford(player.resources, COSTS.road)) return reject(state, "Recursos insuficientes");
      if (!canPlaceRoadAt(state, cmd.player, cmd.edgeId)) return reject(state, "Arista inválida");
      player.resources = payCost(player.resources, COSTS.road);
      player.roadsBuilt += 1;
      events.push({ type: "ROAD_BUILT", player: cmd.player, edgeId: cmd.edgeId, setup: false });
      return {
        state: {
          ...state,
          players: nextPlayers,
          roads: { ...state.roads, [cmd.edgeId]: cmd.player },
        },
        events,
      };
    }

    case "BUILD_SETTLEMENT": {
      if (state.phase !== "main") return reject(state, "No podés construir ahora");
      if (!canAfford(player.resources, COSTS.settlement)) return reject(state, "Recursos insuficientes");
      if (!isDistanceRuleValid(state, cmd.vertexId)) return reject(state, "Vértice inválido");
      if (!hasConnectedRoad(state, cmd.player, cmd.vertexId)) {
        return reject(state, "Debe conectarse a un camino propio");
      }
      player.resources = payCost(player.resources, COSTS.settlement);
      player.settlementsBuilt += 1;
      player.victoryPoints += 1;
      const nextState: GameState = {
        ...state,
        players: nextPlayers,
        buildings: {
          ...state.buildings,
          [cmd.vertexId]: { owner: cmd.player, type: "settlement" },
        },
      };
      events.push({
        type: "SETTLEMENT_PLACED",
        player: cmd.player,
        vertexId: cmd.vertexId,
        setup: false,
      });
      const winner = checkWinner(nextState);
      if (winner !== null) {
        events.push({ type: "GAME_WON", winner });
        return { state: { ...nextState, winner, phase: "finished" }, events };
      }
      return { state: nextState, events };
    }

    case "BUILD_CITY": {
      if (state.phase !== "main") return reject(state, "No podés construir ahora");
      if (!canAfford(player.resources, COSTS.city)) return reject(state, "Recursos insuficientes");
      const existing = state.buildings[cmd.vertexId];
      if (!existing || existing.owner !== cmd.player || existing.type !== "settlement") {
        return reject(state, "Necesitás un poblado propio para mejorar a ciudad");
      }
      player.resources = payCost(player.resources, COSTS.city);
      player.citiesBuilt += 1;
      player.victoryPoints += 1;
      const nextState: GameState = {
        ...state,
        players: nextPlayers,
        buildings: {
          ...state.buildings,
          [cmd.vertexId]: { owner: cmd.player, type: "city" },
        },
      };
      events.push({ type: "CITY_BUILT", player: cmd.player, vertexId: cmd.vertexId });
      const winner = checkWinner(nextState);
      if (winner !== null) {
        events.push({ type: "GAME_WON", winner });
        return { state: { ...nextState, winner, phase: "finished" }, events };
      }
      return { state: nextState, events };
    }

    case "BANK_TRADE": {
      if (state.phase !== "main") return reject(state, "No podés comerciar ahora");
      if (cmd.give === cmd.receive) return reject(state, "Elegí recursos distintos");
      const ratio = cmd.ratio ?? 4;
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

    case "END_TURN": {
      if (state.phase !== "main") return reject(state, "No podés terminar el turno todavía");
      const nextPlayer = ((state.currentPlayer + 1) % state.players.length) as PlayerId;
      const nextTurn = nextPlayer === 0 ? state.turnNumber + 1 : state.turnNumber;
      events.push({ type: "TURN_ENDED", nextPlayer, turnNumber: nextTurn });
      return {
        state: {
          ...state,
          currentPlayer: nextPlayer,
          turnNumber: nextTurn,
          phase: "roll_dice",
        },
        events,
      };
    }
  }
}
