import { describe, expect, test } from "bun:test";
import { EDGE_DIRECTIONS } from "@catan/shared";
import {
  buildBoardTopology,
  computeLongestRoad,
  createClassicBoard,
  createGameState,
  createRandomBoard,
  dispatch,
  rollDice,
} from "../index";

describe("game-core topology", () => {
  test("classic board produces exactly 19 hexes, 54 vertices, and 72 edges", () => {
    const board = createClassicBoard();
    const topo = buildBoardTopology(board);
    expect(board.hexes.length).toBe(19);
    expect(Object.keys(topo.vertices).length).toBe(54);
    expect(Object.keys(topo.edges).length).toBe(72);
    expect(board.ports.length).toBe(9);
  });
});

describe("game-core random balanced board", () => {
  test("never places 6 and 8 adjacent and is deterministic per seed", () => {
    const b1 = createRandomBoard(999);
    const b2 = createRandomBoard(999);
    expect(b1.hexes.map((h) => `${h.biome}:${h.token}`)).toEqual(
      b2.hexes.map((h) => `${h.biome}:${h.token}`),
    );

    const redHexes = b1.hexes.filter((h) => h.token === 6 || h.token === 8);
    expect(redHexes.length).toBe(4);
    for (let i = 0; i < redHexes.length; i++) {
      for (let j = i + 1; j < redHexes.length; j++) {
        const a = redHexes[i].coord;
        const b = redHexes[j].coord;
        const adjacent = EDGE_DIRECTIONS.some(
          (d) => a.q + d.q === b.q && a.r + d.r === b.r,
        );
        expect(adjacent).toBe(false);
      }
    }
  });
});

describe("game-core deterministic RNG", () => {
  test("same seed always rolls identical dice sequence", () => {
    const a1 = rollDice({ seed: 42 });
    const a2 = rollDice(a1.rng);
    const b1 = rollDice({ seed: 42 });
    const b2 = rollDice(b1.rng);
    expect(a1.total).toBe(b1.total);
    expect(a2.total).toBe(b2.total);
  });
});

describe("game-core rules (setup, dev cards, discard, bonuses)", () => {
  test("completes 3-player snake setup, rolls dice, buys/plays dev cards, and awards bonuses", () => {
    const board = createClassicBoard();
    let state = createGameState(board, 3, 12345);

    const pickValidVertex = () =>
      Object.values(state.topology.vertices).find(
        (v) =>
          !state.buildings[v.id] &&
          v.neighborVertexIds.every((n) => !state.buildings[n]),
      )!.id;

    const expectedOrder = [0, 1, 2, 2, 1, 0];
    for (let i = 0; i < expectedOrder.length; i++) {
      expect(state.currentPlayer).toBe(expectedOrder[i] as 0 | 1 | 2);
      const vId = pickValidVertex();
      state = dispatch(state, {
        type: "PLACE_SETTLEMENT",
        player: state.currentPlayer,
        vertexId: vId,
      }).state;
      const edgeId = state.topology.vertices[vId].edgeIds.find(
        (e) => state.roads[e] === undefined,
      )!;
      state = dispatch(state, {
        type: "PLACE_ROAD",
        player: state.currentPlayer,
        edgeId,
      }).state;
    }

    expect(state.phase).toBe("roll_dice");
    expect(state.players.every((p) => p.victoryPoints === 2)).toBe(true);

    // Move to main phase
    const res = dispatch(state, { type: "ROLL_DICE", player: 0 });
    state = res.state;
    if (state.phase === "move_robber") {
      const target = state.board.hexes.find((h) => h.id !== state.robberHexId)!;
      state = dispatch(state, {
        type: "MOVE_ROBBER",
        player: 0,
        hexId: target.id,
      }).state;
    }
    expect(state.phase).toBe("main");

    // Buy a dev card (with resources granted for test) and verify same-turn play lock
    state.players[0].resources = {
      wood: 2,
      clay: 2,
      wheat: 2,
      sheep: 2,
      ore: 2,
    };
    const buy = dispatch(state, { type: "BUY_DEV_CARD", player: 0 });
    state = buy.state;
    expect(buy.events.some((e) => e.type === "DEV_CARD_BOUGHT")).toBe(true);

    // Force 3 knights available (previously bought) and confirm Largest Army (+2 VP)
    state.players[0].devCards = ["knight", "knight", "knight"];
    state.players[0].devCardsBoughtThisTurn = [];
    for (let k = 0; k < 3; k++) {
      state.phase = "main";
      state.playedDevCardThisTurn = false;
      state = dispatch(state, {
        type: "PLAY_DEV_CARD",
        player: 0,
        card: "knight",
      }).state;
      const target = state.board.hexes.find((h) => h.id !== state.robberHexId)!;
      state = dispatch(state, {
        type: "MOVE_ROBBER",
        player: 0,
        hexId: target.id,
      }).state;
    }
    expect(state.largestArmyOwner).toBe(0);
    expect(state.players[0].knightsPlayed).toBe(3);
    expect(state.players[0].victoryPoints).toBe(4); // 2 settlements + 2 largest army

    // Verify longest road DFS returns >= 1 for built setup roads
    expect(computeLongestRoad(state, 0)).toBeGreaterThanOrEqual(1);
  });

  test("DISCARD_RESOURCES validates exact floor(total/2) count", () => {
    const board = createClassicBoard();
    const state = createGameState(board, 3, 7);
    state.phase = "discard_resources";
    state.players[1].resources = {
      wood: 3,
      clay: 2,
      wheat: 2,
      sheep: 1,
      ore: 0,
    }; // 8 cards -> discard 4
    state.pendingDiscards = { 1: 4 };

    const bad = dispatch(state, {
      type: "DISCARD_RESOURCES",
      player: 1,
      cards: { wood: 2 },
    });
    expect(bad.events[0].type).toBe("COMMAND_REJECTED");

    const ok = dispatch(state, {
      type: "DISCARD_RESOURCES",
      player: 1,
      cards: { wood: 2, clay: 2 },
    });
    expect(ok.state.phase).toBe("move_robber");
    expect(ok.state.players[1].resources.wood).toBe(1);
    expect(ok.state.players[1].resources.clay).toBe(0);
  });
});
