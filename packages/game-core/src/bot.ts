import type { PlayerId } from "@catan/shared";
import {
  BIOME_TO_RESOURCE,
  COSTS,
  type GameCommand,
  type GameState,
  type Resource,
  type ResourceHand,
} from "./rules";

const PIPS: Record<number, number> = {
  2: 1,
  12: 1,
  3: 2,
  11: 2,
  4: 3,
  10: 3,
  5: 4,
  9: 4,
  6: 5,
  8: 5,
};

const ALL_RESOURCES: Resource[] = ["wood", "clay", "sheep", "wheat", "ore"];

function hexPips(token: number | null): number {
  return token !== null ? (PIPS[token] ?? 0) : 0;
}

function canAffordCost(
  hand: ResourceHand,
  cost: Partial<ResourceHand>,
): boolean {
  for (const [r, amt] of Object.entries(cost) as Array<[Resource, number]>) {
    if (hand[r] < amt) return false;
  }
  return true;
}

function getOwnedResources(state: GameState, player: PlayerId): Set<Resource> {
  const owned = new Set<Resource>();
  for (const [vId, b] of Object.entries(state.buildings)) {
    if (b.owner !== player) continue;
    const v = state.topology.vertices[vId];
    if (!v) continue;
    for (const hId of v.hexIds) {
      const hex = state.board.hexes.find((h) => h.id === hId);
      const res = hex ? BIOME_TO_RESOURCE[hex.biome] : null;
      if (res) owned.add(res);
    }
  }
  return owned;
}

function scoreVertex(
  state: GameState,
  vertexId: string,
  player: PlayerId,
): number {
  const v = state.topology.vertices[vertexId];
  if (!v) return -999;

  const existingOwned = getOwnedResources(state, player);
  const resSet = new Set<Resource>();
  let pipsSum = 0;
  let newResBonus = 0;
  let earlyBuildBonus = 0;

  for (const hId of v.hexIds) {
    const hex = state.board.hexes.find((h) => h.id === hId);
    if (!hex) continue;
    const pips = hexPips(hex.token);
    pipsSum += pips;
    const res = BIOME_TO_RESOURCE[hex.biome];
    if (res) {
      resSet.add(res);
      if (!existingOwned.has(res)) newResBonus += 2.5;
      if (res === "wood" || res === "clay") earlyBuildBonus += 0.8;
    }
  }

  return pipsSum * 3.0 + resSet.size * 2.2 + newResBonus + earlyBuildBonus;
}

function isVertexFreeAndValid(state: GameState, vertexId: string): boolean {
  if (state.buildings[vertexId]) return false;
  const v = state.topology.vertices[vertexId];
  if (!v) return false;
  return !v.neighborVertexIds.some((n) => Boolean(state.buildings[n]));
}

function getLegalBuildSettlementVertices(
  state: GameState,
  player: PlayerId,
): string[] {
  const out: string[] = [];
  for (const v of Object.values(state.topology.vertices)) {
    if (!isVertexFreeAndValid(state, v.id)) continue;
    const hasConnectedRoad = v.edgeIds.some(
      (eid) => state.roads[eid] === player,
    );
    if (hasConnectedRoad) out.push(v.id);
  }
  return out;
}

function getLegalBuildRoadEdges(state: GameState, player: PlayerId): string[] {
  const out: string[] = [];
  for (const edge of Object.values(state.topology.edges)) {
    if (state.roads[edge.id] !== undefined) continue;
    const connected = edge.vertices.some((vId) => {
      const b = state.buildings[vId];
      if (b?.owner === player) return true;
      if (b && b.owner !== player) return false;
      const v = state.topology.vertices[vId];
      return v?.edgeIds.some((eid) => state.roads[eid] === player) ?? false;
    });
    if (connected) out.push(edge.id);
  }
  return out;
}

function pickBestDiscard(
  hand: ResourceHand,
  required: number,
): Partial<ResourceHand> {
  const copy = { ...hand };
  const cards: Partial<ResourceHand> = {};
  let left = required;

  // Iteratively discard from whichever resource has the highest count
  while (left > 0) {
    let bestRes: Resource | null = null;
    let bestAmt = 0;
    for (const r of ALL_RESOURCES) {
      if (copy[r] > bestAmt) {
        bestAmt = copy[r];
        bestRes = r;
      }
    }
    if (!bestRes || bestAmt <= 0) break;
    copy[bestRes] -= 1;
    cards[bestRes] = (cards[bestRes] ?? 0) + 1;
    left -= 1;
  }
  return cards;
}

function pickBestRobberHex(state: GameState, player: PlayerId): string {
  const maxVp = Math.max(...state.players.map((p) => p.victoryPoints));
  let bestHex =
    state.board.hexes.find((h) => h.id !== state.robberHexId)?.id ??
    state.robberHexId;
  let bestScore = -Infinity;

  for (const hex of state.board.hexes) {
    if (hex.id === state.robberHexId) continue;
    const pips = hexPips(hex.token);
    let score = pips * 0.2;

    for (const [vId, b] of Object.entries(state.buildings)) {
      const v = state.topology.vertices[vId];
      if (!v || !v.hexIds.includes(hex.id)) continue;
      const weight = b.type === "city" ? 2 : 1;
      if (b.owner === player) {
        score -= pips * 3.5 * weight;
      } else {
        const leaderMult =
          state.players[b.owner].victoryPoints === maxVp ? 1.6 : 1.0;
        score += pips * weight * leaderMult;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestHex = hex.id;
    }
  }
  return bestHex;
}

function findHelpfulBankTrade(
  hand: ResourceHand,
  targets: Array<Partial<ResourceHand>>,
): { give: Resource; receive: Resource } | null {
  for (const cost of targets) {
    const missing: Resource[] = [];
    for (const [r, amt] of Object.entries(cost) as Array<[Resource, number]>) {
      const deficit = amt - hand[r];
      for (let i = 0; i < deficit; i++) missing.push(r);
    }
    if (missing.length !== 1) continue;
    const need = missing[0];
    // Find a resource with at least 4 cards to spare beyond what this cost requires
    for (const r of ALL_RESOURCES) {
      if (r === need) continue;
      const requiredForCost = cost[r] ?? 0;
      if (hand[r] - requiredForCost >= 4) {
        return { give: r, receive: need };
      }
    }
  }
  return null;
}

/**
 * Deterministic heuristic AI that picks the next legal GameCommand for a bot player.
 */
export function chooseBotCommand(
  state: GameState,
  botPlayer?: PlayerId,
): GameCommand | null {
  if (state.phase === "finished") return null;

  // Discard phase can require any listed player to act
  if (state.phase === "discard_resources") {
    const targetId =
      botPlayer !== undefined && state.pendingDiscards[botPlayer]
        ? botPlayer
        : (Number(Object.keys(state.pendingDiscards)[0]) as
            PlayerId | undefined);
    if (targetId === undefined || !state.pendingDiscards[targetId]) return null;
    const required = state.pendingDiscards[targetId];
    return {
      type: "DISCARD_RESOURCES",
      player: targetId,
      cards: pickBestDiscard(state.players[targetId].resources, required),
    };
  }

  const player = botPlayer ?? state.currentPlayer;
  if (player !== state.currentPlayer) return null;
  const me = state.players[player];

  if (state.phase === "setup_settlement") {
    let bestV: string | null = null;
    let bestScore = -Infinity;
    for (const v of Object.values(state.topology.vertices)) {
      if (!isVertexFreeAndValid(state, v.id)) continue;
      const s = scoreVertex(state, v.id, player);
      if (s > bestScore) {
        bestScore = s;
        bestV = v.id;
      }
    }
    return bestV ? { type: "PLACE_SETTLEMENT", player, vertexId: bestV } : null;
  }

  if (state.phase === "setup_road") {
    const anchor = state.lastPlacedSettlement;
    if (!anchor) return null;
    let bestEdge: string | null = null;
    let bestScore = -Infinity;
    for (const edge of Object.values(state.topology.edges)) {
      if (state.roads[edge.id] !== undefined) continue;
      if (!edge.vertices.includes(anchor)) continue;
      const otherV: string =
        edge.vertices[0] === anchor ? edge.vertices[1] : edge.vertices[0];
      const neighbors: string[] =
        state.topology.vertices[otherV]?.neighborVertexIds ?? [];
      // Look 1 hop ahead for strong expansion vertices
      let s = 0;
      for (const nextId of neighbors) {
        if (nextId !== anchor && isVertexFreeAndValid(state, nextId)) {
          s = Math.max(s, scoreVertex(state, nextId, player));
        }
      }
      if (s > bestScore) {
        bestScore = s;
        bestEdge = edge.id;
      }
    }
    return bestEdge ? { type: "PLACE_ROAD", player, edgeId: bestEdge } : null;
  }

  if (state.phase === "roll_dice") {
    return { type: "ROLL_DICE", player };
  }

  if (state.phase === "move_robber") {
    return {
      type: "MOVE_ROBBER",
      player,
      hexId: pickBestRobberHex(state, player),
    };
  }

  // Main phase priorities:
  // 1. Upgrade best settlement to a City
  if (me.citiesBuilt < 4 && canAffordCost(me.resources, COSTS.city)) {
    let bestV: string | null = null;
    let bestScore = -Infinity;
    for (const [vId, b] of Object.entries(state.buildings)) {
      if (b.owner !== player || b.type !== "settlement") continue;
      const s = scoreVertex(state, vId, player);
      if (s > bestScore) {
        bestScore = s;
        bestV = vId;
      }
    }
    if (bestV) return { type: "BUILD_CITY", player, vertexId: bestV };
  }

  // 2. Build a new Settlement on the highest-scoring legal vertex
  if (
    me.settlementsBuilt < 5 &&
    canAffordCost(me.resources, COSTS.settlement)
  ) {
    const legalVertices = getLegalBuildSettlementVertices(state, player);
    if (legalVertices.length > 0) {
      let bestV = legalVertices[0];
      let bestScore = -Infinity;
      for (const vId of legalVertices) {
        const s = scoreVertex(state, vId, player);
        if (s > bestScore) {
          bestScore = s;
          bestV = vId;
        }
      }
      return { type: "BUILD_SETTLEMENT", player, vertexId: bestV };
    }
  }

  // 3. Play a Knight if robber is blocking us or we can contest Largest Army
  if (!state.playedDevCardThisTurn) {
    const boughtKnights = me.devCardsBoughtThisTurn.filter(
      (c) => c === "knight",
    ).length;
    const totalKnights = me.devCards.filter((c) => c === "knight").length;
    if (totalKnights > boughtKnights) {
      const robberBlocksMe = Object.entries(state.buildings).some(
        ([vId, b]) => {
          if (b.owner !== player) return false;
          return (
            state.topology.vertices[vId]?.hexIds.includes(state.robberHexId) ??
            false
          );
        },
      );
      if (robberBlocksMe || me.knightsPlayed >= 2) {
        return { type: "PLAY_DEV_CARD", player, card: "knight" };
      }
    }
  }

  // 4. Build a Road toward a good open settlement spot (or extend road network)
  if (me.roadsBuilt < 15 && canAffordCost(me.resources, COSTS.road)) {
    const legalEdges = getLegalBuildRoadEdges(state, player);
    const hasOpenSettlementSpot =
      getLegalBuildSettlementVertices(state, player).length > 0;
    if (
      legalEdges.length > 0 &&
      (!hasOpenSettlementSpot || me.roadsBuilt < 7)
    ) {
      let bestEdge = legalEdges[0];
      let bestScore = -Infinity;
      for (const eId of legalEdges) {
        const edge = state.topology.edges[eId];
        let s = 0;
        for (const vId of edge.vertices) {
          if (isVertexFreeAndValid(state, vId)) {
            s = Math.max(s, scoreVertex(state, vId, player) + 4);
          }
          const v = state.topology.vertices[vId];
          for (const nId of v?.neighborVertexIds ?? []) {
            if (isVertexFreeAndValid(state, nId)) {
              s = Math.max(s, scoreVertex(state, nId, player));
            }
          }
        }
        if (s > bestScore) {
          bestScore = s;
          bestEdge = eId;
        }
      }
      return { type: "BUILD_ROAD", player, edgeId: bestEdge };
    }
  }

  // 5. Buy a Development Card if deck is non-empty
  if (state.devDeck.length > 0 && canAffordCost(me.resources, COSTS.devCard)) {
    return { type: "BUY_DEV_CARD", player };
  }

  // 6. Bank trade 4:1 if it immediately unlocks a build/card
  const trade = findHelpfulBankTrade(me.resources, [
    COSTS.city,
    COSTS.settlement,
    COSTS.road,
    COSTS.devCard,
  ]);
  if (trade) {
    return {
      type: "BANK_TRADE",
      player,
      give: trade.give,
      receive: trade.receive,
      ratio: 4,
    };
  }

  return { type: "END_TURN", player };
}

/**
 * Evaluates a trade offer sent TO a bot (`give` = what proposer sends to bot,
 * `receive` = what proposer requests from bot).
 */
export function evaluateBotTrade(
  state: GameState,
  botId: PlayerId,
  proposerId: PlayerId,
  give: Partial<Record<Resource, number>>,
  receive: Partial<Record<Resource, number>>,
): { accept: boolean; reason: string } {
  const bot = state.players[botId];
  const proposer = state.players[proposerId];
  if (!bot || !proposer) return { accept: false, reason: "Jugador inválido" };

  // Check bot stock for every requested resource
  for (const [res, amt] of Object.entries(receive)) {
    const needed = amt ?? 0;
    if (needed > 0 && bot.resources[res as Resource] < needed) {
      return { accept: false, reason: "No tiene esas cartas" };
    }
  }

  // Resources the bot currently lacks to build city / settlement / road / devCard
  const missingForGoal = new Set<Resource>();
  for (const cost of [COSTS.city, COSTS.settlement, COSTS.road, COSTS.devCard]) {
    for (const [res, amt] of Object.entries(cost)) {
      if ((bot.resources[res as Resource] ?? 0) < (amt ?? 0)) {
        missingForGoal.add(res as Resource);
      }
    }
  }

  let incomingScore = 0;
  for (const [res, amt] of Object.entries(give)) {
    const n = amt ?? 0;
    if (n <= 0) continue;
    const r = res as Resource;
    const needBonus = missingForGoal.has(r) ? 0.55 : 0;
    const abundancePenalty = bot.resources[r] >= 3 ? -0.2 : 0;
    incomingScore += n * (1 + needBonus + abundancePenalty);
  }

  let outgoingScore = 0;
  for (const [res, amt] of Object.entries(receive)) {
    const n = amt ?? 0;
    if (n <= 0) continue;
    const r = res as Resource;
    const scarcityBonus = bot.resources[r] - n <= 0 ? 0.35 : 0;
    const goalBonus = missingForGoal.has(r) ? 0.2 : 0;
    outgoingScore += n * (1 + scarcityBonus + goalBonus);
  }

  // Slightly more reluctant if proposer is close to winning
  if (proposer.victoryPoints >= state.targetVictoryPoints - 2) {
    outgoingScore += 0.6;
  }

  if (incomingScore >= outgoingScore) {
    return { accept: true, reason: "Aceptó el intercambio" };
  }
  return { accept: false, reason: "No le conviene la oferta" };
}
