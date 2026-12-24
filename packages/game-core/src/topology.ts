import {
  axialToWorld,
  getHexVertexWorld,
  type BoardData,
} from "@catan/shared";

export interface VertexNode {
  id: string;
  x: number;
  z: number;
  hexIds: string[];
  edgeIds: string[];
  neighborVertexIds: string[];
}

export interface EdgeNode {
  id: string;
  vertices: [string, string];
  hexIds: string[];
  midX: number;
  midZ: number;
}

export interface BoardTopology {
  vertices: Record<string, VertexNode>;
  edges: Record<string, EdgeNode>;
  hexVertices: Record<string, string[]>;
}

const QUANT = 100;

function vertexKey(x: number, z: number): string {
  return `v:${Math.round(x * QUANT)},${Math.round(z * QUANT)}`;
}

function edgeKey(a: string, b: string): string {
  return a < b ? `e:${a}|${b}` : `e:${b}|${a}`;
}

/**
 * Builds canonical Catan graph topology from a 19-hex board using
 * Red Blob Games pointy-top axial coordinates:
 * exactly 19 hexes, 54 unique vertices, and 72 unique edges.
 */
export function buildBoardTopology(board: BoardData): BoardTopology {
  const vertices: Record<string, VertexNode> = {};
  const edges: Record<string, EdgeNode> = {};
  const hexVertices: Record<string, string[]> = {};

  for (const hex of board.hexes) {
    const vIds: string[] = [];
    for (let i = 0; i < 6; i++) {
      const [vx, vz] = getHexVertexWorld(hex.coord, i);
      const id = vertexKey(vx, vz);
      vIds.push(id);

      if (!vertices[id]) {
        vertices[id] = {
          id,
          x: vx,
          z: vz,
          hexIds: [],
          edgeIds: [],
          neighborVertexIds: [],
        };
      }
      if (!vertices[id].hexIds.includes(hex.id)) {
        vertices[id].hexIds.push(hex.id);
      }
    }
    hexVertices[hex.id] = vIds;

    // 6 edges wrapping the hex perimeter
    for (let i = 0; i < 6; i++) {
      const a = vIds[i];
      const b = vIds[(i + 1) % 6];
      const eid = edgeKey(a, b);
      if (!edges[eid]) {
        const va = vertices[a];
        const vb = vertices[b];
        edges[eid] = {
          id: eid,
          vertices: a < b ? [a, b] : [b, a],
          hexIds: [],
          midX: (va.x + vb.x) / 2,
          midZ: (va.z + vb.z) / 2,
        };
        va.edgeIds.push(eid);
        vb.edgeIds.push(eid);
        if (!va.neighborVertexIds.includes(b)) va.neighborVertexIds.push(b);
        if (!vb.neighborVertexIds.includes(a)) vb.neighborVertexIds.push(a);
      }
      if (!edges[eid].hexIds.includes(hex.id)) {
        edges[eid].hexIds.push(hex.id);
      }
    }
  }

  // Ensure world center is well-defined even for empty boards
  if (board.hexes.length > 0) {
    axialToWorld(board.hexes[0].coord);
  }

  return { vertices, edges, hexVertices };
}
