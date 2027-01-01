import type { GameEvent, GameState } from "@catan/game-core";
import { PLAYER_COLORS } from "@catan/shared";
import {
  DEV_CARD_META,
  IconClose,
  IconScroll,
  RESOURCE_LIST,
  RESOURCE_META,
} from "./hudConstants";

export interface LogEntry {
  id: number;
  text: string;
  color: string;
}

const BANK_STARTING_PER_RESOURCE = 19;

/** Converts domain events emitted by dispatch() into short Spanish play-log lines. */
export function formatGameEvents(
  events: GameEvent[],
  nextId: () => number,
): LogEntry[] {
  const out: LogEntry[] = [];
  for (const ev of events) {
    switch (ev.type) {
      case "DICE_ROLLED":
        out.push({
          id: nextId(),
          text: `${PLAYER_COLORS[ev.player].name} tiró ${ev.die1}+${ev.die2} = ${ev.total}`,
          color: PLAYER_COLORS[ev.player].hex,
        });
        break;
      case "RESOURCE_PRODUCED":
        out.push({
          id: nextId(),
          text: `${PLAYER_COLORS[ev.player].name} +${ev.amount} ${RESOURCE_META[ev.resource].label}`,
          color: PLAYER_COLORS[ev.player].hex,
        });
        break;
      case "SETTLEMENT_PLACED":
        out.push({
          id: nextId(),
          text: `${PLAYER_COLORS[ev.player].name} construyó poblado`,
          color: PLAYER_COLORS[ev.player].hex,
        });
        break;
      case "CITY_BUILT":
        out.push({
          id: nextId(),
          text: `${PLAYER_COLORS[ev.player].name} mejoró a ciudad`,
          color: PLAYER_COLORS[ev.player].hex,
        });
        break;
      case "ROAD_BUILT":
        if (!ev.setup) {
          out.push({
            id: nextId(),
            text: `${PLAYER_COLORS[ev.player].name} construyó camino`,
            color: PLAYER_COLORS[ev.player].hex,
          });
        }
        break;
      case "ROBBER_MOVED":
        out.push({
          id: nextId(),
          text: `${PLAYER_COLORS[ev.player].name} movió el ladrón`,
          color: PLAYER_COLORS[ev.player].hex,
        });
        break;
      case "RESOURCE_STOLEN":
        out.push({
          id: nextId(),
          text: `${PLAYER_COLORS[ev.player].name} robó 1 carta a ${PLAYER_COLORS[ev.victim].name}`,
          color: PLAYER_COLORS[ev.player].hex,
        });
        break;
      case "RESOURCES_DISCARDED":
        out.push({
          id: nextId(),
          text: `${PLAYER_COLORS[ev.player].name} descartó ${ev.amount}`,
          color: PLAYER_COLORS[ev.player].hex,
        });
        break;
      case "DEV_CARD_BOUGHT":
        out.push({
          id: nextId(),
          text: `${PLAYER_COLORS[ev.player].name} compró desarrollo`,
          color: PLAYER_COLORS[ev.player].hex,
        });
        break;
      case "DEV_CARD_PLAYED":
        out.push({
          id: nextId(),
          text: `${PLAYER_COLORS[ev.player].name} jugó ${DEV_CARD_META[ev.card].name}`,
          color: PLAYER_COLORS[ev.player].hex,
        });
        break;
      case "BANK_TRADED":
        out.push({
          id: nextId(),
          text: `${PLAYER_COLORS[ev.player].name} cambió ${ev.ratio} ${RESOURCE_META[ev.give].short} → 1 ${RESOURCE_META[ev.receive].short}`,
          color: PLAYER_COLORS[ev.player].hex,
        });
        break;
      case "PLAYER_TRADED":
        out.push({
          id: nextId(),
          text: `${PLAYER_COLORS[ev.player].name} comerció con ${PLAYER_COLORS[ev.partner].name}`,
          color: PLAYER_COLORS[ev.player].hex,
        });
        break;
      case "LONGEST_ROAD_CHANGED":
        out.push({
          id: nextId(),
          text: `${PLAYER_COLORS[ev.owner].name} tomó Ruta más larga (${ev.length})`,
          color: "#f29a8a",
        });
        break;
      case "LARGEST_ARMY_CHANGED":
        out.push({
          id: nextId(),
          text: `${PLAYER_COLORS[ev.owner].name} tomó Mayor ejército (${ev.size})`,
          color: "#8fd9e6",
        });
        break;
      case "GAME_WON":
        out.push({
          id: nextId(),
          text: `¡${PLAYER_COLORS[ev.winner].name} ganó la partida!`,
          color: "#eab952",
        });
        break;
      default:
        break;
    }
  }
  return out;
}

export function getBankRemaining(game: GameState) {
  const remaining = {} as Record<(typeof RESOURCE_LIST)[number], number>;
  for (const r of RESOURCE_LIST) {
    const owned = game.players.reduce((sum, p) => sum + p.resources[r], 0);
    remaining[r] = Math.max(0, BANK_STARTING_PER_RESOURCE - owned);
  }
  return remaining;
}

export function EventLogPopover({
  game,
  entries,
  onClose,
}: {
  game: GameState;
  entries: LogEntry[];
  onClose: () => void;
}) {
  const bank = getBankRemaining(game);

  return (
    <div
      data-hud-popover="true"
      role="region"
      aria-label="Registro de jugadas y banco"
      className="hud-panel hud-scroll hud-landscape-popover fixed bottom-[calc(env(safe-area-inset-bottom)+11rem)] left-[max(0.5rem,env(safe-area-inset-left))] z-30 max-h-[calc(100dvh-14rem)] w-[min(21rem,calc(100vw-1rem))] text-xs sm:bottom-28 sm:left-3 sm:max-h-[calc(100dvh-10rem)]"
    >
      <div className="hud-scroll-body flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <span className="font-display text-sm font-bold tracking-wider text-hud-gold uppercase">
            Jugadas y banco
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar registro"
            className="cursor-pointer rounded p-1 text-hud-muted hover:text-white"
          >
            <IconClose />
          </button>
        </div>

        {/* Compact bank stock overview */}
        <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-lg border border-hud-oak-border/60 bg-hud-deep/75 px-2 py-1.5">
          {RESOURCE_LIST.map((r) => (
            <span
              key={r}
              title={`Banco ${RESOURCE_META[r].label}: ${bank[r]}`}
              className="font-num inline-flex items-center gap-0.5 text-[11px] font-bold text-hud-cream"
            >
              <img
                src={`/ui/icons/${r}.webp`}
                alt={RESOURCE_META[r].label}
                className="h-3.5 w-3.5 object-contain"
              />
              {bank[r]}
            </span>
          ))}
          <span
            title={`Mazo de desarrollo: ${game.devDeck.length}`}
            className="font-num inline-flex items-center gap-0.5 border-l border-hud-oak-border/60 pl-1.5 text-[11px] font-bold text-hud-gold"
          >
            <IconScroll className="h-3 w-3 text-hud-brass" />
            {game.devDeck.length}
          </span>
        </div>

        {/* Recent event list */}
        <div className="flex flex-col gap-1.5">
          {entries.length === 0 ? (
            <p className="py-2 text-center text-xs text-hud-muted">
              Todavía no hay jugadas registradas.
            </p>
          ) : (
            entries.map((entry) => (
              <div
                key={entry.id}
                className="flex items-start gap-2 rounded-md border border-hud-oak-border/40 bg-hud-deep/55 px-2.5 py-1.5 leading-snug text-hud-warm"
              >
                <span
                  className="mt-1 h-2 w-2 shrink-0 rounded-full"
                  style={{ background: entry.color }}
                />
                <span>{entry.text}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
