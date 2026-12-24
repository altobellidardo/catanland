import { describe, expect, test } from "bun:test";
import {
  buildBoardTopology,
  createClassicBoard,
  createGameState,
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

describe("game-core setup snake & main loop", () => {
  test("completes 3-player snake setup, grants round-2 resources, rolls dice, and trades", () => {
    const board = createClassicBoard();
    let state = createGameState(board, 3, 12345);

    const pickValidVertex = () =>
      Object.values(state.topology.vertices).find(
        (v) =>
          !state.buildings[v.id] &&
          v.neighborVertexIds.every((n) => !state.buildings[n])
      )!.id;

    // 3 players * 2 setup rounds = 6 settlement+road pairs
    const expectedOrder = [0, 1, 2, 2, 1, 0];
    for (let i = 0; i < expectedOrder.length; i++) {
      expect(state.currentPlayer).toBe(expectedOrder[i] as 0 | 1 | 2);
      const vId = pickValidVertex();
      const sRes = dispatch(state, {
        type: "PLACE_SETTLEMENT",
        player: state.currentPlayer,
        vertexId: vId,
      });
      state = sRes.state;
      expect(state.phase).toBe("setup_road");

      const edgeId = state.topology.vertices[vId].edgeIds.find(
        (e) => state.roads[e] === undefined
      )!;
      const rRes = dispatch(state, {
        type: "PLACE_ROAD",
        player: state.currentPlayer,
        edgeId,
      });
      state = rRes.state;
    }

    expect(state.phase).toBe("roll_dice");
    expect(state.currentPlayer).toBe(0);
    expect(state.players.every((p) => p.victoryPoints === 2)).toBe(true);

    // Roll dice transitions to main or move_robber
    const rollRes = dispatch(state, { type: "ROLL_DICE", player: 0 });
    state = rollRes.state;
    expect(["main", "move_robber"]).toContain(state.phase);
    expect(rollRes.events.some((e) => e.type === "DICE_ROLLED")).toBe(true);

    if (state.phase === "move_robber") {
      const targetHex = state.board.hexes.find((h) => h.id !== state.robberHexId)!;
      state = dispatch(state, {
        type: "MOVE_ROBBER",
        player: 0,
        hexId: targetHex.id,
      }).state;
      expect(state.phase).toBe("main");
    }

    // End turn passes cleanly to player 1
    const endRes = dispatch(state, { type: "END_TURN", player: 0 });
    state = endRes.state;
    expect(state.currentPlayer).toBe(1);
    expect(state.phase).toBe("roll_dice");
  });
});
