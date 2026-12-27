import { startCommentaryWorker } from "./ai/commentary.js";
import "dotenv/config";
import { createServer } from "node:http";
import app from "./app.js";
import { prisma } from "./lib/prisma.js";
import { initializeDemoMatch } from "./cricket/demo.js";
import { startSimulator } from "./cricket/simulator.js";
import { createWebSocketHub } from "./realtime/hub.js";

const port = Number(process.env.PORT) || 4000;

async function main() {
  await initializeDemoMatch();

  const server = createServer(app);
  const hub = createWebSocketHub(server);

  server.listen(port, () => {
    console.log(`API running on http://localhost:${port}`);
    console.log(`WebSocket running on ws://localhost:${port}/ws`);
  });

  const stopCommentary = startCommentaryWorker();
  const stopSimulator = startSimulator();

  console.log("Demo match simulator started");

  function shutdown() {
    stopSimulator();
    stopCommentary();

    for (const client of hub.clients) {
      client.terminate();
    }

    hub.close();

    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  }

  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

main().catch(async (error) => {
  console.error("Server startup failed:", error);
  await prisma.$disconnect();
  process.exit(1);
});
