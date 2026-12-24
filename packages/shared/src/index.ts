export type Biome =
  | "forest"
  | "wheat"
  | "pasture"
  | "clay"
  | "mountain"
  | "desert";

export type PortKind =
  | "generic"
  | "wood"
  | "wheat"
  | "sheep"
  | "clay"
  | "ore";

export type PlayerId = 0 | 1 | 2 | 3;

export interface AxialCoord {
  q: number;
  r: number;
}

export interface HexTile {
  id: string;
  coord: AxialCoord;
  biome: Biome;
  token: number | null;
  hasRobber?: boolean;
}

export interface HarborPort {
  id: string;
  kind: PortKind;
  ratio: 2 | 3;
  /** Coastal land hex this dock extends from */
  landCoord: AxialCoord;
  /** Outward facing direction index (0..5) in flat-top/pointy-top axial space */
  edgeIndex: number;
}

export interface BoardData {
  hexes: HexTile[];
  ports: HarborPort[];
}

export const HEX_RADIUS = 1.90;
export const HEX_HEIGHT = 0.42;

export const PLAYER_COLORS: Record<PlayerId, { name: string; hex: string }> = {
  0: { name: "Rojo", hex: "#c83829" },
  1: { name: "Azul", hex: "#2f6fb3" },
  2: { name: "Naranja", hex: "#df8426" },
  3: { name: "Violeta", hex: "#7c4ddb" },
};

export const BIOME_COLORS: Record<Biome, { top: string; rim: string; label: string }> = {
  forest: { top: "#4c7a3d", rim: "#d9c292", label: "Bosque" },
  wheat: { top: "#dfb94e", rim: "#d9c292", label: "Trigo" },
  pasture: { top: "#8bc14b", rim: "#d9c292", label: "Pastos" },
  clay: { top: "#c86d44", rim: "#d9c292", label: "Arcilla" },
  mountain: { top: "#868582", rim: "#d9c292", label: "Montaña" },
  desert: { top: "#e5cb8d", rim: "#d4b472", label: "Desierto" },
};

export const PORT_COLORS: Record<PortKind, string> = {
  generic: "#f5efe0",
  wood: "#3d7a47",
  wheat: "#e2b83e",
  sheep: "#7ec46c",
  clay: "#c8603a",
  ore: "#5f6973",
};

export const MODEL_PATHS = {
  sheep: "/models/animals/sheep.glb",
  seagull: "/models/animals/seagull.glb",
  cloud: "/models/nature/cloud.glb",
  pineTree: "/models/nature/pine_tree.glb",
  wheatPatch: "/models/nature/wheat_patch.glb",
  rock: "/models/nature/rock.glb",
  rockB: "/models/nature/rock_b.glb",
  rockC: "/models/nature/rock_c.glb",
  clayQuarry: "/models/nature/clay_quarry.glb",
  fence: "/models/nature/fence.glb",
  road: "/models/pieces/road.glb",
  settlement: "/models/pieces/settlement.glb",
  city: "/models/pieces/city.glb",
  trophyRoad: "/models/pieces/trophy_road.glb",
  trophyArmy: "/models/pieces/trophy_army.glb",
  windmill: "/models/structures/windmill.glb",
  forge: "/models/structures/forge.glb",
  dock: "/models/structures/dock.glb",
  lighthouse: "/models/structures/lighthouse.glb",
  ship: "/models/units/ship.glb",
  fishingBoat: "/models/units/fishing_boat.glb",
  cart: "/models/units/cart.glb",
  robber: "/models/units/robber.glb",
} as const;

/** Pointy-top axial (q, r) to world (x, z) coordinates */
export function axialToWorld(coord: AxialCoord, radius = HEX_RADIUS): [number, number] {
  const x = radius * Math.sqrt(3) * (coord.q + coord.r / 2);
  const z = radius * (3 / 2) * coord.r;
  return [x, z];
}

/** Outward unit direction for pointy-top hex edge index (0..5) */
export const EDGE_DIRECTIONS: AxialCoord[] = [
  { q: 1, r: 0 },   // 0: E
  { q: 1, r: -1 },  // 1: NE
  { q: 0, r: -1 },  // 2: NW
  { q: -1, r: 0 },  // 3: W
  { q: -1, r: 1 },  // 4: SW
  { q: 0, r: 1 },   // 5: SE
];

/**
 * Computes exact world midpoint (x, z) and Y rotation so a road aligned along its local Z axis
 * sits centered and perfectly parallel on a pointy-top hex edge.
 */
export function getHexEdgeTransform(
  coord: AxialCoord,
  edgeIndex: number,
  radius = HEX_RADIUS
): { position: [number, number]; rotationY: number } {
  const [cx, cz] = axialToWorld(coord, radius);
  const dir = EDGE_DIRECTIONS[((edgeIndex % 6) + 6) % 6];
  const [dx, dz] = axialToWorld(dir, radius);
  // Midpoint between this hex center and its neighbor center is the exact edge center
  const mx = cx + dx * 0.5;
  const mz = cz + dz * 0.5;
  // Tangent along the edge is perpendicular to outward normal (dx, dz)
  const rotationY = Math.atan2(-dz, dx);
  return { position: [mx, mz], rotationY };
}

/** Computes exact world (x, z) for a pointy-top hex corner vertex (0..5). */
export function getHexVertexWorld(
  coord: AxialCoord,
  vertexIndex: number,
  radius = HEX_RADIUS
): [number, number] {
  const [cx, cz] = axialToWorld(coord, radius);
  const angleRad = ((60 * vertexIndex - 30) * Math.PI) / 180;
  return [cx + radius * Math.cos(angleRad), cz + radius * Math.sin(angleRad)];
}
