import type { Biome, BoardData, HarborPort, HexTile } from "@catan/shared";

export * from "./rng";
export * from "./board";
export * from "./topology";
export * from "./rules";
export * from "./bot";

/**
 * Generates the classic 19-hex Catan island in pointy-top axial coordinates (radius 2).
 * Center (0, 0) is the desert with the robber so the island silhouette reads immediately.
 */
export function createClassicBoard(): BoardData {
  const layout: Array<{
    q: number;
    r: number;
    biome: Biome;
    token: number | null;
  }> = [
    // Row r = -2 (top)
    { q: 0, r: -2, biome: "forest", token: 11 },
    { q: 1, r: -2, biome: "wheat", token: 12 },
    { q: 2, r: -2, biome: "clay", token: 9 },

    // Row r = -1
    { q: -1, r: -1, biome: "mountain", token: 4 },
    { q: 0, r: -1, biome: "pasture", token: 6 },
    { q: 1, r: -1, biome: "wheat", token: 5 },
    { q: 2, r: -1, biome: "forest", token: 10 },

    // Row r = 0 (center)
    { q: -2, r: 0, biome: "pasture", token: 3 },
    { q: -1, r: 0, biome: "mountain", token: 8 },
    { q: 0, r: 0, biome: "desert", token: null },
    { q: 1, r: 0, biome: "pasture", token: 11 },
    { q: 2, r: 0, biome: "forest", token: 4 },

    // Row r = 1
    { q: -2, r: 1, biome: "wheat", token: 9 },
    { q: -1, r: 1, biome: "clay", token: 5 },
    { q: 0, r: 1, biome: "forest", token: 6 },
    { q: 1, r: 1, biome: "mountain", token: 3 },

    // Row r = 2 (bottom)
    { q: -2, r: 2, biome: "clay", token: 10 },
    { q: -1, r: 2, biome: "wheat", token: 2 },
    { q: 0, r: 2, biome: "pasture", token: 8 },
  ];

  const hexes: HexTile[] = layout.map((h) => ({
    id: `${h.q},${h.r}`,
    coord: { q: h.q, r: h.r },
    biome: h.biome,
    token: h.token,
    hasRobber: h.biome === "desert",
  }));

  const ports: HarborPort[] = [
    {
      id: "port-nw",
      kind: "generic",
      ratio: 3,
      landCoord: { q: 0, r: -2 },
      edgeIndex: 2,
    },
    {
      id: "port-ne",
      kind: "wheat",
      ratio: 2,
      landCoord: { q: 1, r: -2 },
      edgeIndex: 1,
    },
    {
      id: "port-e1",
      kind: "ore",
      ratio: 2,
      landCoord: { q: 2, r: -1 },
      edgeIndex: 0,
    },
    {
      id: "port-e2",
      kind: "generic",
      ratio: 3,
      landCoord: { q: 2, r: 0 },
      edgeIndex: 5,
    },
    {
      id: "port-se",
      kind: "sheep",
      ratio: 2,
      landCoord: { q: 0, r: 2 },
      edgeIndex: 5,
    },
    {
      id: "port-s",
      kind: "generic",
      ratio: 3,
      landCoord: { q: -1, r: 2 },
      edgeIndex: 4,
    },
    {
      id: "port-sw",
      kind: "clay",
      ratio: 2,
      landCoord: { q: -2, r: 2 },
      edgeIndex: 3,
    },
    {
      id: "port-w",
      kind: "wood",
      ratio: 2,
      landCoord: { q: -2, r: 0 },
      edgeIndex: 3,
    },
    {
      id: "port-n",
      kind: "generic",
      ratio: 3,
      landCoord: { q: -1, r: -1 },
      edgeIndex: 2,
    },
  ];

  return { hexes, ports };
}
