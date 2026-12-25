import { describe, expect, it } from "bun:test";
import {
  chooseBotCommand,
  createClassicBoard,
  createGameState,
  dispatch,
} from "../index";

describe("bot heuristic AI", () => {
  it("completes an entire 4-bot game cleanly with zero rejected commands", () => {
    let state = createGameState(createClassicBoard(), 4, 2026, 8);
    let steps = 0;

    while (state.phase !== "finished" && steps < 1500) {
      const cmd = chooseBotCommand(state);
      expect(cmd).not.toBeNull();
      const res = dispatch(state, cmd!);
      const rejected = res.events.find((e) => e.type === "COMMAND_REJECTED");
      expect(rejected).toBeUndefined();
      state = res.state;
      steps++;
    }

    expect(state.phase).toBe("finished");
    expect(state.winner).not.toBeNull();
    expect(state.players[state.winner!].victoryPoints).toBeGreaterThanOrEqual(
      8,
    );
  });
});
