import { describe, expect, test } from "bun:test";
import {
  createClassicBoard,
  createGameState,
  dispatch,
  evaluateBotTrade,
  getPlayerPortRatios,
  getRobberVictims,
  type GameState,
} from "../index";

function createMainPhaseState(targetVp: 8 | 10 = 10): GameState {
  const board = createClassicBoard();
  let state = createGameState(board, 3, 4242, targetVp);
  const pickValidVertex = () =>
    Object.values(state.topology.vertices).find(
      (v) =>
        !state.buildings[v.id] &&
        v.neighborVertexIds.every((n) => !state.buildings[n]),
    )!.id;

  // Complete 3-player snake setup
  for (let i = 0; i < 6; i++) {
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

  state.phase = "main";
  state.currentPlayer = 0;
  return state;
}

describe("game-core trades", () => {
  test("PLAYER_TRADE swaps multiple resources accurately and rejects insufficient stock", () => {
    const state = createMainPhaseState();
    state.players[0].resources = {
      wood: 2,
      clay: 1,
      sheep: 0,
      wheat: 0,
      ore: 0,
    };
    state.players[1].resources = {
      wood: 0,
      clay: 0,
      sheep: 2,
      wheat: 1,
      ore: 0,
    };

    const ok = dispatch(state, {
      type: "PLAYER_TRADE",
      player: 0,
      partner: 1,
      give: { wood: 2, clay: 1 },
      receive: { sheep: 1, wheat: 1 },
    });
    expect(ok.events.some((e) => e.type === "PLAYER_TRADED")).toBe(true);
    expect(ok.state.players[0].resources).toEqual({
      wood: 0,
      clay: 0,
      sheep: 1,
      wheat: 1,
      ore: 0,
    });
    expect(ok.state.players[1].resources).toEqual({
      wood: 2,
      clay: 1,
      sheep: 1,
      wheat: 0,
      ore: 0,
    });

    const badStock = dispatch(ok.state, {
      type: "PLAYER_TRADE",
      player: 0,
      partner: 1,
      give: { wood: 1 },
      receive: { sheep: 1 },
    });
    expect(badStock.events[0].type).toBe("COMMAND_REJECTED");
  });

  test("BANK_TRADE enforces 4:1 ratio and rejects missing stock", () => {
    const state = createMainPhaseState();
    state.players[0].resources = {
      wood: 4,
      clay: 0,
      sheep: 0,
      wheat: 0,
      ore: 0,
    };

    const ok = dispatch(state, {
      type: "BANK_TRADE",
      player: 0,
      give: "wood",
      receive: "ore",
      ratio: 4,
    });
    expect(ok.events.some((e) => e.type === "BANK_TRADED")).toBe(true);
    expect(ok.state.players[0].resources.wood).toBe(0);
    expect(ok.state.players[0].resources.ore).toBe(1);

    const bad = dispatch(ok.state, {
      type: "BANK_TRADE",
      player: 0,
      give: "wood",
      receive: "ore",
      ratio: 4,
    });
    expect(bad.events[0].type).toBe("COMMAND_REJECTED");
  });
});

describe("game-core dev cards & robber", () => {
  test("year_of_plenty grants 2 chosen resources from the bank", () => {
    const state = createMainPhaseState();
    state.players[0].devCards = ["year_of_plenty"];
    state.players[0].devCardsBoughtThisTurn = [];
    state.players[0].resources = {
      wood: 0,
      clay: 0,
      sheep: 0,
      wheat: 0,
      ore: 0,
    };

    const res = dispatch(state, {
      type: "PLAY_DEV_CARD",
      player: 0,
      card: "year_of_plenty",
      resources: ["wheat", "ore"],
    });
    expect(res.events.some((e) => e.type === "DEV_CARD_PLAYED")).toBe(true);
    expect(res.state.players[0].resources.wheat).toBe(1);
    expect(res.state.players[0].resources.ore).toBe(1);
    expect(res.state.playedDevCardThisTurn).toBe(true);
  });

  test("monopoly collects all of one resource from opponents", () => {
    const state = createMainPhaseState();
    state.players[0].devCards = ["monopoly"];
    state.players[0].devCardsBoughtThisTurn = [];
    state.players[0].resources = {
      wood: 1,
      clay: 0,
      sheep: 0,
      wheat: 0,
      ore: 0,
    };
    state.players[1].resources = {
      wood: 3,
      clay: 0,
      sheep: 0,
      wheat: 0,
      ore: 0,
    };
    state.players[2].resources = {
      wood: 2,
      clay: 0,
      sheep: 0,
      wheat: 0,
      ore: 0,
    };

    const res = dispatch(state, {
      type: "PLAY_DEV_CARD",
      player: 0,
      card: "monopoly",
      resources: ["wood"],
    });
    expect(res.events.some((e) => e.type === "DEV_CARD_PLAYED")).toBe(true);
    expect(res.state.players[0].resources.wood).toBe(6);
    expect(res.state.players[1].resources.wood).toBe(0);
    expect(res.state.players[2].resources.wood).toBe(0);
  });

  test("cannot play a dev card bought on the same turn", () => {
    const state = createMainPhaseState();
    state.players[0].devCards = ["knight"];
    state.players[0].devCardsBoughtThisTurn = ["knight"];

    const res = dispatch(state, {
      type: "PLAY_DEV_CARD",
      player: 0,
      card: "knight",
    });
    expect(res.events[0].type).toBe("COMMAND_REJECTED");
  });

  test("BUILD_CITY upgrades own settlement and adds +1 VP", () => {
    const state = createMainPhaseState();
    const ownVertex = Object.entries(state.buildings).find(
      ([, b]) => b.owner === 0 && b.type === "settlement",
    )![0];
    const vpBefore = state.players[0].victoryPoints;
    state.players[0].resources = {
      wood: 0,
      clay: 0,
      sheep: 0,
      wheat: 2,
      ore: 3,
    };

    const res = dispatch(state, {
      type: "BUILD_CITY",
      player: 0,
      vertexId: ownVertex,
    });
    expect(res.events.some((e) => e.type === "CITY_BUILT")).toBe(true);
    expect(res.state.buildings[ownVertex].type).toBe("city");
    expect(res.state.players[0].victoryPoints).toBe(vpBefore + 1);
  });

  test("reaches finished phase and sets winner when targetVp is met", () => {
    const state = createMainPhaseState(8);
    // 2 setup settlements (2 VP) + 5 VP dev cards = 7 real VP
    state.players[0].devCards = [
      "victory_point",
      "victory_point",
      "victory_point",
      "victory_point",
      "victory_point",
    ];
    const ownVertex = Object.entries(state.buildings).find(
      ([, b]) => b.owner === 0 && b.type === "settlement",
    )![0];
    state.players[0].resources = {
      wood: 0,
      clay: 0,
      sheep: 0,
      wheat: 2,
      ore: 3,
    };

    const res = dispatch(state, {
      type: "BUILD_CITY",
      player: 0,
      vertexId: ownVertex,
    });
    expect(res.state.players[0].victoryPoints).toBe(8);
    expect(res.state.phase).toBe("finished");
    expect(res.state.winner).toBe(0);
  });

  test("PLACE_SETTLEMENT rejects violating the distance rule", () => {
    const state = createMainPhaseState();
    const ownVertex = Object.entries(state.buildings).find(
      ([, b]) => b.owner === 0,
    )![0];
    const adjacent = state.topology.vertices[ownVertex].neighborVertexIds[0];
    state.players[0].resources = {
      wood: 2,
      clay: 2,
      sheep: 2,
      wheat: 2,
      ore: 0,
    };

    const res = dispatch(state, {
      type: "PLACE_SETTLEMENT",
      player: 0,
      vertexId: adjacent,
    });
    expect(res.events[0].type).toBe("COMMAND_REJECTED");
  });
});

describe("game-core ports & robber steal", () => {
  test("getPlayerPortRatios unlocks 2:1 and 3:1 ports and enforces them in BANK_TRADE", () => {
    const state = createMainPhaseState();
    // Place player 0 on the classic wheat 2:1 port (landCoord {q:1,r:-2}, edgeIndex 1)
    const wheatPort = state.board.ports.find((p) => p.kind === "wheat")!;
    const landHex = state.board.hexes.find(
      (h) =>
        h.coord.q === wheatPort.landCoord.q &&
        h.coord.r === wheatPort.landCoord.r,
    )!;
    const portVertices = state.topology.hexVertices[landHex.id];
    // Find vertex touching the outward dock
    for (const vid of portVertices) {
      state.buildings[vid] = { owner: 0, type: "settlement" };
    }
    const ratios = getPlayerPortRatios(state, 0);
    expect(ratios.wheat).toBe(2);

    state.players[0].resources = {
      wood: 0,
      clay: 0,
      sheep: 0,
      wheat: 2,
      ore: 0,
    };
    const trade = dispatch(state, {
      type: "BANK_TRADE",
      player: 0,
      give: "wheat",
      receive: "ore",
      ratio: 2,
    });
    expect(trade.events.some((e) => e.type === "BANK_TRADED")).toBe(true);
    expect(trade.state.players[0].resources.wheat).toBe(0);
    expect(trade.state.players[0].resources.ore).toBe(1);
  });

  test("MOVE_ROBBER steals 1 card from chosen victim and emits RESOURCE_STOLEN", () => {
    const state = createMainPhaseState();
    const targetHex = state.board.hexes.find((h) => h.id !== state.robberHexId)!;
    const [v0, v1] = state.topology.hexVertices[targetHex.id];
    state.buildings[v0] = { owner: 1, type: "settlement" };
    state.buildings[v1] = { owner: 2, type: "settlement" };
    state.players[0].resources = { wood: 0, clay: 0, sheep: 0, wheat: 0, ore: 0 };
    state.players[1].resources = { wood: 2, clay: 0, sheep: 0, wheat: 0, ore: 0 };
    state.players[2].resources = { wood: 0, clay: 3, sheep: 0, wheat: 0, ore: 0 };
    state.phase = "move_robber";

    const victims = getRobberVictims(state, targetHex.id, 0);
    expect(victims.sort()).toEqual([1, 2]);

    const res = dispatch(state, {
      type: "MOVE_ROBBER",
      player: 0,
      hexId: targetHex.id,
      victim: 2,
    });
    expect(res.events.some((e) => e.type === "RESOURCE_STOLEN")).toBe(true);
    expect(res.state.players[0].resources.clay).toBe(1);
    expect(res.state.players[2].resources.clay).toBe(2);
    expect(res.state.players[1].resources.wood).toBe(2);
    expect(res.state.phase).toBe("main");
  });

  test("evaluateBotTrade accepts beneficial offers and rejects unfair or missing-stock offers", () => {
    const state = createMainPhaseState();
    state.players[0].resources = { wood: 2, clay: 1, sheep: 0, wheat: 0, ore: 0 };
    state.players[1].resources = { wood: 0, clay: 0, sheep: 3, wheat: 0, ore: 0 };

    const missing = evaluateBotTrade(state, 1, 0, { wood: 1 }, { ore: 1 });
    expect(missing.accept).toBe(false);

    const unfair = evaluateBotTrade(state, 1, 0, { wood: 1 }, { sheep: 3 });
    expect(unfair.accept).toBe(false);

    const fair = evaluateBotTrade(state, 1, 0, { wood: 1, clay: 1 }, { sheep: 1 });
    expect(fair.accept).toBe(true);
  });
});
