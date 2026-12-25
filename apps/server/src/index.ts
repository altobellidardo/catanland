import {
  createClassicBoard,
  createGameState,
  createRandomBoard,
  dispatch,
  type GameCommand,
  type GameEvent,
  type GameState,
} from "@catan/game-core";
import type { PlayerId } from "@catan/shared";
import type { ServerWebSocket } from "bun";

interface SocketData {
  roomCode: string | null;
  playerId: PlayerId | null;
}

interface RoomMember {
  playerId: PlayerId;
  name: string;
  token: string;
  connected: boolean;
  ws: ServerWebSocket<SocketData> | null;
}

interface Room {
  code: string;
  hostId: PlayerId;
  members: RoomMember[];
  started: boolean;
  state: GameState | null;
  updatedAt: number;
}

type ClientMessage =
  | { type: "CREATE_ROOM"; name?: string; seed?: number; randomBoard?: boolean }
  | { type: "JOIN_ROOM"; code: string; name?: string; token?: string }
  | { type: "START_GAME"; seed?: number; randomBoard?: boolean }
  | { type: "COMMAND"; command: GameCommand };

const PORT = Number(process.env.PORT ?? 4200);
const rooms = new Map<string, Room>();

function makeCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 5; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(out) ? makeCode() : out;
}

function makeToken(): string {
  return crypto.randomUUID();
}

function send(ws: ServerWebSocket<SocketData> | null, payload: unknown) {
  if (!ws) return;
  try {
    ws.send(JSON.stringify(payload));
  } catch {
    // Ignore closed sockets safely
  }
}

function publicMembers(room: Room) {
  return room.members.map((m) => ({
    playerId: m.playerId,
    name: m.name,
    connected: m.connected,
  }));
}

/**
 * Redacts private development cards belonging to opponents before broadcasting state.
 */
function stateForPlayer(state: GameState, viewerId: PlayerId) {
  return {
    ...state,
    players: state.players.map((p) =>
      p.id === viewerId
        ? p
        : {
            ...p,
            devCards: [],
            devCardsBoughtThisTurn: [],
            devCardCount: p.devCards.length,
          },
    ),
    devDeck: [],
    devDeckCount: state.devDeck.length,
  };
}

function broadcastRoom(room: Room, events?: GameEvent[]) {
  room.updatedAt = Date.now();
  for (const m of room.members) {
    if (!m.connected || !m.ws) continue;
    send(m.ws, {
      type: "ROOM_STATE",
      code: room.code,
      hostId: room.hostId,
      started: room.started,
      members: publicMembers(room),
      state: room.state ? stateForPlayer(room.state, m.playerId) : null,
      events: events ?? [],
    });
  }
}

const server = Bun.serve<SocketData>({
  port: PORT,
  fetch(req, srv) {
    const url = new URL(req.url);

    if (url.pathname === "/health") {
      return Response.json({
        ok: true,
        rooms: rooms.size,
        uptimeSeconds: Math.round(process.uptime()),
      });
    }

    if (url.pathname === "/ws") {
      const upgraded = srv.upgrade(req, {
        data: { roomCode: null, playerId: null },
      });
      if (upgraded) return undefined;
      return new Response("WebSocket upgrade failed", { status: 400 });
    }

    return new Response("Catan 3D Authoritative Server (M5)", { status: 200 });
  },
  websocket: {
    open() {
      // Waiting for CREATE_ROOM or JOIN_ROOM
    },
    message(ws, raw) {
      let msg: ClientMessage;
      try {
        msg = JSON.parse(String(raw)) as ClientMessage;
      } catch {
        send(ws, { type: "ERROR", message: "JSON inválido" });
        return;
      }

      if (msg.type === "CREATE_ROOM") {
        const code = makeCode();
        const token = makeToken();
        const member: RoomMember = {
          playerId: 0,
          name: (msg.name ?? "Jugador 1").slice(0, 24),
          token,
          connected: true,
          ws,
        };
        const room: Room = {
          code,
          hostId: 0,
          members: [member],
          started: false,
          state: null,
          updatedAt: Date.now(),
        };
        rooms.set(code, room);
        ws.data = { roomCode: code, playerId: 0 };
        send(ws, { type: "JOINED", code, playerId: 0, token });
        broadcastRoom(room);
        return;
      }

      if (msg.type === "JOIN_ROOM") {
        const code = (msg.code ?? "").toUpperCase().trim();
        const room = rooms.get(code);
        if (!room) {
          send(ws, { type: "ERROR", message: "Sala no encontrada" });
          return;
        }

        // Reconnect existing player cleanly using their token (no stuck lobby!)
        if (msg.token) {
          const existing = room.members.find((m) => m.token === msg.token);
          if (existing) {
            existing.ws = ws;
            existing.connected = true;
            ws.data = { roomCode: code, playerId: existing.playerId };
            send(ws, {
              type: "JOINED",
              code,
              playerId: existing.playerId,
              token: existing.token,
              reconnected: true,
            });
            broadcastRoom(room);
            return;
          }
        }

        if (room.started) {
          send(ws, { type: "ERROR", message: "La partida ya comenzó" });
          return;
        }
        if (room.members.length >= 4) {
          send(ws, { type: "ERROR", message: "La sala está llena (máx. 4)" });
          return;
        }

        const playerId = room.members.length as PlayerId;
        const token = makeToken();
        room.members.push({
          playerId,
          name: (msg.name ?? `Jugador ${playerId + 1}`).slice(0, 24),
          token,
          connected: true,
          ws,
        });
        ws.data = { roomCode: code, playerId };
        send(ws, { type: "JOINED", code, playerId, token });
        broadcastRoom(room);
        return;
      }

      const code = ws.data.roomCode;
      const playerId = ws.data.playerId;
      if (!code || playerId === null) {
        send(ws, { type: "ERROR", message: "Primero unite a una sala" });
        return;
      }
      const room = rooms.get(code);
      if (!room) {
        send(ws, { type: "ERROR", message: "Sala cerrada" });
        return;
      }

      if (msg.type === "START_GAME") {
        if (playerId !== room.hostId) {
          send(ws, {
            type: "ERROR",
            message: "Solo el anfitrión puede iniciar",
          });
          return;
        }
        if (room.members.length < 3) {
          send(ws, { type: "ERROR", message: "Se necesitan 3 o 4 jugadores" });
          return;
        }
        const seed = msg.seed ?? Date.now() % 1_000_000;
        const board = msg.randomBoard
          ? createRandomBoard(seed)
          : createClassicBoard();
        room.state = createGameState(board, room.members.length as 3 | 4, seed);
        room.started = true;
        broadcastRoom(room);
        return;
      }

      if (msg.type === "COMMAND") {
        if (!room.state) {
          send(ws, { type: "ERROR", message: "La partida no comenzó" });
          return;
        }
        // Server enforces authoritative sender identity
        if (msg.command.player !== playerId) {
          send(ws, { type: "ERROR", message: "Identidad de jugador inválida" });
          return;
        }
        const result = dispatch(room.state, msg.command);
        room.state = result.state;
        broadcastRoom(room, result.events);
      }
    },
    close(ws) {
      const { roomCode, playerId } = ws.data;
      if (!roomCode || playerId === null) return;
      const room = rooms.get(roomCode);
      if (!room) return;
      const member = room.members.find((m) => m.playerId === playerId);
      if (member) {
        member.connected = false;
        member.ws = null;
        broadcastRoom(room);
      }
    },
  },
});

console.log(
  `Catan 3D Server (M5) running at http://localhost:${server.port} (ws://localhost:${server.port}/ws)`,
);
