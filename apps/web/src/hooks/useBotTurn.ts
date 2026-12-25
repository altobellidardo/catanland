import { useEffect } from "react";
import {
  chooseBotCommand,
  type GameCommand,
  type GameState,
} from "@catan/game-core";
import type { PlayerId } from "@catan/shared";

/** Autonomous bot turn loop with a readable cadence for setup, dice rolls, and main actions. */
export function useBotTurn({
  game,
  botPlayers,
  paused,
  onCommand,
}: {
  game: GameState;
  botPlayers: ReadonlySet<PlayerId>;
  paused: boolean;
  onCommand: (cmd: GameCommand) => void;
}) {
  useEffect(() => {
    if (paused || game.phase === "finished") return;

    let actingBot: PlayerId | undefined;
    if (game.phase === "discard_resources") {
      const botPending = Object.keys(game.pendingDiscards)
        .map((k) => Number(k) as PlayerId)
        .find((pid) => botPlayers.has(pid));
      if (botPending === undefined) return;
      actingBot = botPending;
    } else if (botPlayers.has(game.currentPlayer)) {
      actingBot = game.currentPlayer;
    } else {
      return;
    }

    const delayMs =
      game.phase === "roll_dice"
        ? 680
        : game.phase === "setup_settlement" || game.phase === "setup_road"
          ? 420
          : 580;

    const timer = setTimeout(() => {
      const cmd = chooseBotCommand(game, actingBot);
      if (cmd) onCommand(cmd);
    }, delayMs);

    return () => clearTimeout(timer);
  }, [game, botPlayers, paused, onCommand]);
}
