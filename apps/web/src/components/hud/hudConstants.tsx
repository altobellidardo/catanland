import { type RefObject, useEffect } from "react";
import type { DevCardKind, GameState, Resource } from "@catan/game-core";
import type { PlayerId } from "@catan/shared";

export type BuildMode = "none" | "road" | "settlement" | "city";

export const BUILD_MODE_LABEL: Record<Exclude<BuildMode, "none">, string> = {
  road: "CAMINO",
  settlement: "POBLADO",
  city: "CIUDAD",
};

export const RESOURCE_META: Record<Resource, { label: string; short: string }> =
  {
    wood: { label: "Madera", short: "MAD" },
    clay: { label: "Arcilla", short: "ARC" },
    sheep: { label: "Oveja", short: "OVE" },
    wheat: { label: "Trigo", short: "TRI" },
    ore: { label: "Mineral", short: "MIN" },
  };

export const RESOURCE_LIST: Resource[] = [
  "wood",
  "clay",
  "sheep",
  "wheat",
  "ore",
];

export const DEV_CARD_META: Record<
  DevCardKind,
  { name: string; desc: string; playable: boolean }
> = {
  knight: {
    name: "Caballero",
    desc: "Mové el ladrón y suma para Mayor ejército",
    playable: true,
  },
  year_of_plenty: {
    name: "Año de abundancia",
    desc: "Elegí 2 recursos gratis del banco",
    playable: true,
  },
  monopoly: {
    name: "Monopolio",
    desc: "Llevate todo de 1 recurso de los rivales",
    playable: true,
  },
  road_building: {
    name: "2 Caminos",
    desc: "Construí 2 caminos gratis en tu red",
    playable: true,
  },
  victory_point: {
    name: "Punto de Victoria",
    desc: "+1 PV permanente (pasiva)",
    playable: false,
  },
};

export const DEV_CARD_ORDER: DevCardKind[] = [
  "knight",
  "year_of_plenty",
  "monopoly",
  "road_building",
  "victory_point",
];

export const PHASE_LABEL: Record<GameState["phase"], string> = {
  setup_settlement: "Colocá un poblado inicial",
  setup_road: "Colocá un camino conectado",
  roll_dice: "Tirá los dados",
  discard_resources: "Descarte por 7",
  move_robber: "Mové el ladrón a otro hexágono",
  main: "Construí o comerciá",
  finished: "¡Partida terminada!",
};

export function findTwoLegalRoadEdges(
  state: GameState,
  player: PlayerId,
): string[] {
  const picked: string[] = [];
  const tempRoads = { ...state.roads };
  for (let step = 0; step < 2; step++) {
    const candidate = Object.values(state.topology.edges).find((edge) => {
      if (tempRoads[edge.id] !== undefined) return false;
      return edge.vertices.some((vId) => {
        const b = state.buildings[vId];
        if (b?.owner === player) return true;
        if (b && b.owner !== player) return false;
        const v = state.topology.vertices[vId];
        return v?.edgeIds.some((eid) => tempRoads[eid] === player) ?? false;
      });
    });
    if (!candidate) break;
    picked.push(candidate.id);
    tempRoads[candidate.id] = player;
  }
  return picked;
}

export function canAfford(
  hand: Record<Resource, number>,
  cost: Partial<Record<Resource, number>>,
): boolean {
  for (const [r, amount] of Object.entries(cost)) {
    if ((hand[r as Resource] ?? 0) < (amount ?? 0)) return false;
  }
  return true;
}

/** Traps keyboard Tab focus inside an active modal dialog. */
export function useFocusTrap(
  containerRef: RefObject<HTMLDivElement | null>,
  active: boolean,
) {
  useEffect(() => {
    if (!active || !containerRef.current) return;
    const root = containerRef.current;
    const focusables = () =>
      Array.from(
        root.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      );

    const list = focusables();
    list[0]?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const items = focusables();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    root.addEventListener("keydown", onKeyDown);
    return () => root.removeEventListener("keydown", onKeyDown);
  }, [containerRef, active]);
}

/* --- Íconos SVG nítidos --- */
export function IconGear({
  className = "h-3.5 w-3.5",
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M19.14 12.94c.04-.31.06-.63.06-.94s-.02-.63-.06-.94l2.03-1.58a.5.5 0 0 0 .12-.64l-1.92-3.32a.5.5 0 0 0-.61-.22l-2.39.96a7.1 7.1 0 0 0-1.63-.94l-.36-2.54a.49.49 0 0 0-.49-.42h-3.84a.49.49 0 0 0-.49.42l-.36 2.54c-.58.23-1.13.55-1.63.94l-2.39-.96a.5.5 0 0 0-.61.22L2.71 8.84a.5.5 0 0 0 .12.64l2.03 1.58c-.04.31-.06.63-.06.94s.02.63.06.94l-2.03 1.58a.5.5 0 0 0-.12.64l1.92 3.32a.5.5 0 0 0 .61.22l2.39-.96c.5.39 1.05.71 1.63.94l.36 2.54c.04.24.25.42.49.42h3.84c.24 0 .45-.18.49-.42l.36-2.54c.58-.23 1.13-.55 1.63-.94l2.39.96a.5.5 0 0 0 .61-.22l1.92-3.32a.5.5 0 0 0-.12-.64l-2.03-1.58ZM12 15.6A3.6 3.6 0 1 1 12 8.4a3.6 3.6 0 0 1 0 7.2Z" />
    </svg>
  );
}

export function IconUsers({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M7 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7 0a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM2.5 15.5C2.5 13 4.5 11.5 7 11.5s4.5 1.5 4.5 4v1h-9v-1Zm10.5 1v-1c0-1.1-.3-2.1-.9-2.9.6-.2 1.2-.3 1.9-.3 2 0 3.5 1.2 3.5 3.2v1H13Z" />
    </svg>
  );
}

export function IconClose({
  className = "h-3.5 w-3.5",
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      className={className}
      aria-hidden="true"
    >
      <path strokeLinecap="round" d="M4 4l8 8M12 4l-8 8" />
    </svg>
  );
}

export function IconCards({
  className = "h-3.5 w-3.5",
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      className={className}
      aria-hidden="true"
    >
      <rect x="2.5" y="3.5" width="7.5" height="10" rx="1.5" />
      <path d="M6 3.5V2.5A1.5 1.5 0 0 1 7.5 1h5A1.5 1.5 0 0 1 14 2.5v8A1.5 1.5 0 0 1 12.5 12H10" />
    </svg>
  );
}

export function IconScroll({
  className = "h-3.5 w-3.5",
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      className={className}
      aria-hidden="true"
    >
      <path d="M4 2.5h8.5a1.5 1.5 0 0 1 0 3H11v8H3.5a1.5 1.5 0 0 1-1.5-1.5V4a1.5 1.5 0 0 1 2-1.5Z" />
      <path strokeLinecap="round" d="M5 6.5h3.5M5 9h3.5" />
    </svg>
  );
}

export function IconCrown({
  className = "h-3.5 w-3.5",
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M2 12.5h12l-1-7-3 2.5L8 3.5 6 8 3 5.5l-1 7Z" />
    </svg>
  );
}

export function IconCameraReset({
  className = "h-4 w-4",
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      className={className}
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M4 9V6a2 2 0 0 1 2-2h3M15 4h3a2 2 0 0 1 2 2v3M20 15v3a2 2 0 0 1-2 2h-3M9 20H6a2 2 0 0 1-2-2v-3"
      />
      <circle cx="12" cy="12" r="2.5" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function IconRoad({ className = "h-3 w-3" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      className={className}
      aria-hidden="true"
    >
      <path strokeLinecap="round" d="M3 13L6 3M13 13L10 3M8 5v2M8 9.5v2" />
    </svg>
  );
}

export function IconSwords({ className = "h-3 w-3" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      className={className}
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M3 13l9-9M10 3h3v3M13 13L4 4M6 3H3v3"
      />
    </svg>
  );
}

export function IconLog({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      className={className}
      aria-hidden="true"
    >
      <path strokeLinecap="round" d="M8 6h12M8 12h12M8 18h12" />
      <circle cx="4" cy="6" r="1" fill="currentColor" stroke="none" />
      <circle cx="4" cy="12" r="1" fill="currentColor" stroke="none" />
      <circle cx="4" cy="18" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

const DIE_PIPS: Record<number, Array<[number, number]>> = {
  1: [[12, 12]],
  2: [
    [7, 7],
    [17, 17],
  ],
  3: [
    [7, 7],
    [12, 12],
    [17, 17],
  ],
  4: [
    [7, 7],
    [17, 7],
    [7, 17],
    [17, 17],
  ],
  5: [
    [7, 7],
    [17, 7],
    [12, 12],
    [7, 17],
    [17, 17],
  ],
  6: [
    [7, 6.5],
    [17, 6.5],
    [7, 12],
    [17, 12],
    [7, 17.5],
    [17, 17.5],
  ],
};

/** Crisp die face with real pips (red center dot for 1, matching the 3D dice). */
export function PipDie({ value }: { value: number }) {
  const pips = DIE_PIPS[value] ?? [];
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-full w-full p-[2px]"
      aria-label={String(value)}
    >
      {pips.map(([cx, cy], i) => (
        <circle
          key={i}
          cx={cx}
          cy={cy}
          r={value === 1 ? 3.2 : 2.3}
          fill={value === 1 ? "#b92d22" : "#2b2118"}
        />
      ))}
    </svg>
  );
}
