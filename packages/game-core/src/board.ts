import {
  EDGE_DIRECTIONS,
  type AxialCoord,
  type Biome,
  type BoardData,
  type HarborPort,
} from "@catan/shared";
import { nextFloat, type RngState } from "./rng";

const CLASSIC_COORDS: AxialCoord[] = [
  { q: 0, r: -2 },
  { q: 1, r: -2 },
  { q: 2, r: -2 },
  { q: -1, r: -1 },
  { q: 0, r: -1 },
  { q: 1, r: -1 },
  { q: 2, r: -1 },
  { q: -2, r: 0 },
  { q: -1, r: 0 },
  { q: 0, r: 0 },
  { q: 1, r: 0 },
  { q: 2, r: 0 },
  { q: -2, r: 1 },
  { q: -1, r: 1 },
  { q: 0, r: 1 },
  { q: 1, r: 1 },
  { q: -2, r: 2 },
  { q: -1, r: 2 },
  { q: 0, r: 2 },
];

const BIOME_POOL: Biome[] = [
  "forest",
  "forest",
  "forest",
  "forest",
  "wheat",
  "wheat",
  "wheat",
  "wheat",
  "pasture",
  "pasture",
  "pasture",
  "pasture",
  "clay",
  "clay",
  "clay",
  "mountain",
  "mountain",
  "mountain",
  "desert",
];

const TOKEN_POOL = [2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12];

export function shuffle<T>(
  items: T[],
  rng: RngState,
): { items: T[]; rng: RngState } {
  const out = [...items];
  let cur = rng;
  for (let i = out.length - 1; i > 0; i--) {
    const step = nextFloat(cur);
    cur = step.rng;
    const j = Math.floor(step.value * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return { items: out, rng: cur };
}

function areAxialNeighbors(a: AxialCoord, b: AxialCoord): boolean {
  return EDGE_DIRECTIONS.some((d) => a.q + d.q === b.q && a.r + d.r === b.r);
}

function hasAdjacentRedTokens(
  coords: AxialCoord[],
  tokens: Array<number | null>,
): boolean {
  for (let i = 0; i < coords.length; i++) {
    if (tokens[i] !== 6 && tokens[i] !== 8) continue;
    for (let j = i + 1; j < coords.length; j++) {
      if (tokens[j] !== 6 && tokens[j] !== 8) continue;
      if (areAxialNeighbors(coords[i], coords[j])) return true;
    }
  }
  return false;
}

/**
 * Generates a balanced random 19-hex Catan board with no adjacent 6/8 tokens.
 * Deterministic for any given seed.
 */
export function createRandomBoard(seed = 2026): BoardData {
  let rng: RngState = { seed };
  const shuffledBiomes = shuffle(BIOME_POOL, rng);
  rng = shuffledBiomes.rng;
  const biomes = shuffledBiomes.items;

  let assignedTokens: Array<number | null> = [];
  for (let attempt = 0; attempt < 120; attempt++) {
    const tShuf = shuffle(TOKEN_POOL, rng);
    rng = tShuf.rng;
    let tIdx = 0;
    const candidate = biomes.map((b) =>
      b === "desert" ? null : tShuf.items[tIdx++],
    );
    assignedTokens = candidate;
    if (!hasAdjacentRedTokens(CLASSIC_COORDS, candidate)) break;
  }

  const hexes = CLASSIC_COORDS.map((coord, i) => ({
    id: `${coord.q},${coord.r}`,
    coord,
    biome: biomes[i],
    token: assignedTokens[i],
    hasRobber: biomes[i] === "desert",
  }));

  const portKinds: Array<{ kind: HarborPort["kind"]; ratio: 2 | 3 }> = [
    { kind: "generic", ratio: 3 },
    { kind: "generic", ratio: 3 },
    { kind: "generic", ratio: 3 },
    { kind: "generic", ratio: 3 },
    { kind: "wood", ratio: 2 },
    { kind: "wheat", ratio: 2 },
    { kind: "sheep", ratio: 2 },
    { kind: "clay", ratio: 2 },
    { kind: "ore", ratio: 2 },
  ];
  const pShuf = shuffle(portKinds, rng);
  const portSlots: Array<{
    landCoord: AxialCoord;
    edgeIndex: number;
    id: string;
  }> = [
    { id: "port-nw", landCoord: { q: 0, r: -2 }, edgeIndex: 2 },
    { id: "port-ne", landCoord: { q: 1, r: -2 }, edgeIndex: 1 },
    { id: "port-e1", landCoord: { q: 2, r: -1 }, edgeIndex: 0 },
    { id: "port-e2", landCoord: { q: 2, r: 0 }, edgeIndex: 5 },
    { id: "port-se", landCoord: { q: 0, r: 2 }, edgeIndex: 5 },
    { id: "port-s", landCoord: { q: -1, r: 2 }, edgeIndex: 4 },
    { id: "port-sw", landCoord: { q: -2, r: 2 }, edgeIndex: 3 },
    { id: "port-w", landCoord: { q: -2, r: 0 }, edgeIndex: 3 },
    { id: "port-n", landCoord: { q: -1, r: -1 }, edgeIndex: 2 },
  ];

  const ports: HarborPort[] = portSlots.map((slot, i) => ({
    ...slot,
    kind: pShuf.items[i].kind,
    ratio: pShuf.items[i].ratio,
  }));

  return { hexes, ports };
}
