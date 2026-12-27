import { subscribeToMatchEvents } from "./events.js";
import type { Server } from "node:http";
import { WebSocket, WebSocketServer } from "ws";
import { prisma } from "../lib/prisma.js";
import {
  subscribeToBalls,
  type BallEvent,
} from "../cricket/simulator.js";

interface Session {
  matchId: string;
  cursor: number;
  replaying: boolean;
  pending: BallEvent[];
}

export function createWebSocketHub(server: Server) {
  const wss = new WebSocketServer({
    server,
    path: "/ws",
    maxPayload: 16 * 1024,
  });

  const sessions = new Map<WebSocket, Session>();

  function sendBall(
    socket: WebSocket,
    session: Session,
    event: BallEvent
  ): boolean {
    if (socket.readyState !== WebSocket.OPEN) {
      return false;
    }

    if (event.seq <= session.cursor) {
      return true;
    }

    if (event.seq !== session.cursor + 1) {
      socket.close(1011, "Sequence gap; reconnect");
      return false;
    }

    if (socket.bufferedAmount > 1024 * 1024) {
      socket.close(1013, "Slow consumer; reconnect");
      return false;
    }

    socket.send(JSON.stringify(event));
    session.cursor = event.seq;

    return true;
  }

  const unsubscribe = subscribeToBalls((event) => {
    for (const [socket, session] of sessions) {
      if (session.matchId !== event.matchId) {
        continue;
      }

      if (session.replaying) {
        session.pending.push(event);

        if (session.pending.length > 5000) {
          socket.close(1013, "Replay buffer exceeded");
        }

        continue;
      }

      sendBall(socket, session, event);
    }
  });

  const unsubscribeEvents = subscribeToMatchEvents((event) => {
    const payload = JSON.stringify(event);

    for (const [socket, session] of sessions) {
      if (session.matchId !== event.matchId || session.replaying) continue;
      if (socket.readyState !== WebSocket.OPEN) continue;

      if (socket.bufferedAmount > 1024 * 1024) {
        socket.close(1013, "Slow consumer");
        continue;
      }

      socket.send(payload);
    }
  });

  wss.on("connection", async (socket, request) => {
    socket.on("close", () => {
      sessions.delete(socket);
    });

    socket.on("error", () => {
      sessions.delete(socket);
    });

    try {
      const url = new URL(
        request.url ?? "/ws",
        "http://localhost"
      );

      const matchId = url.searchParams.get("matchId");
      const rawSince = url.searchParams.get("since") ?? "0";
      const since = Number(rawSince);

      if (
        !matchId ||
        !/^\d+$/.test(rawSince) ||
        !Number.isSafeInteger(since) ||
        since > 2147483647
      ) {
        socket.close(1008, "Invalid match or sequence");
        return;
      }

      const session: Session = {
        matchId,
        cursor: since,
        replaying: true,
        pending: [],
      };

      // Register before querying so incoming balls are buffered.
      sessions.set(socket, session);

      const match = await prisma.match.findUnique({
        where: { id: matchId },
      });

      if (!match || since > match.lastSeq) {
        socket.close(1008, "Invalid match or sequence");
        return;
      }

      const highWatermark = match.lastSeq;

      while (session.cursor < highWatermark) {
        const missedBalls = await prisma.ball.findMany({
          where: {
            matchId,
            seq: {
              gt: session.cursor,
              lte: highWatermark,
            },
          },
          orderBy: { seq: "asc" },
          take: 500,
        });

        if (missedBalls.length === 0) {
          socket.close(1011, "Replay unavailable");
          return;
        }

        for (const ball of missedBalls) {
          const sent = sendBall(socket, session, {
            type: "ball",
            ...ball,
          });

          if (!sent) return;
        }
      }

      // Flush balls committed while replay was in progress.
      session.pending.sort((a, b) => a.seq - b.seq);

      for (const event of session.pending) {
        if (!sendBall(socket, session, event)) {
          return;
        }
      }

      session.pending = [];
      session.replaying = false;

    } catch (error) {
      console.error("WebSocket replay failed:", error);
      socket.close(1011, "Replay failed");
    }
  });

  wss.on("close", () => {
    unsubscribe();
    unsubscribeEvents();
    sessions.clear();
  });

  return wss;
}
