import type { Resource } from "@catan/game-core";
import { IconClose, RESOURCE_META } from "./hudConstants";

const COST_ROWS: Array<{
  name: string;
  items: Array<{ r: Resource; n: number }>;
}> = [
  {
    name: "Camino",
    items: [
      { r: "wood", n: 1 },
      { r: "clay", n: 1 },
    ],
  },
  {
    name: "Poblado",
    items: [
      { r: "wood", n: 1 },
      { r: "clay", n: 1 },
      { r: "wheat", n: 1 },
      { r: "sheep", n: 1 },
    ],
  },
  {
    name: "Ciudad",
    items: [
      { r: "wheat", n: 2 },
      { r: "ore", n: 3 },
    ],
  },
  {
    name: "Desarrollo",
    items: [
      { r: "sheep", n: 1 },
      { r: "wheat", n: 1 },
      { r: "ore", n: 1 },
    ],
  },
];

export function CostsPopover({ onClose }: { onClose: () => void }) {
  return (
    <div
      data-hud-popover="true"
      role="region"
      aria-label="Costos de construcción"
      className="hud-panel hud-scroll hud-landscape-popover fixed top-[calc(env(safe-area-inset-top)+4rem)] right-[max(0.75rem,env(safe-area-inset-right))] z-30 max-h-[calc(100dvh-5.5rem)] w-[min(23rem,calc(100vw-1.5rem))] text-xs min-[900px]:top-24"
    >
      <div className="hud-scroll-body">
        <div className="mb-3 flex items-center justify-between">
          <span className="font-display text-sm font-bold tracking-wider text-hud-gold uppercase">
            Costos de construcción
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar costos"
            className="cursor-pointer rounded p-1 text-hud-muted hover:text-white"
          >
            <IconClose />
          </button>
        </div>
        <div className="flex flex-col gap-2.5 text-hud-warm">
          {COST_ROWS.map((row) => (
            <div
              key={row.name}
              className="flex items-center justify-between gap-2"
            >
              <span className="text-sm font-bold">{row.name}</span>
              <div className="flex items-center gap-1.5">
                {row.items.map((it) => (
                  <span
                    key={it.r}
                    title={RESOURCE_META[it.r].label}
                    className="font-num inline-flex items-center gap-1 rounded-lg border border-hud-brass/45 bg-hud-deep/85 px-2 py-1 text-sm font-extrabold text-hud-cream"
                  >
                    <img
                      src={`/ui/icons/${it.r}.webp`}
                      alt={RESOURCE_META[it.r].label}
                      width={24}
                      height={24}
                      className="h-6 w-6 object-contain drop-shadow"
                    />
                    {it.n}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
