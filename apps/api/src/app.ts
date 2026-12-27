import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import type { ErrorRequestHandler } from "express";

import askRouter from "./routes/ask.routes.js";
import chatRouter from "./routes/chat.routes.js";
import predictionRouter from "./routes/prediction.routes.js";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import authRouter from "./routes/auth.routes.js";
import matchRouter from "./routes/match.routes.js";

const app = express();

app.use(helmet());

app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
  })
);

app.use(express.json({ limit: "16kb" }));

app.get("/api/health", (_req, res) => {
  res.status(200).json({ status: "ok" });
});

app.use("/api/auth", authRouter);
app.use("/api/auth", authRouter);
app.use("/api/matches", matchRouter);
app.use("/api/matches", predictionRouter);
app.use("/api/matches", chatRouter);
app.use("/api/matches", askRouter);

app.use("/api", (_req, res) => {
  res.status(404).json({ error: "Endpoint not found" });
});

const webDist = fileURLToPath(
  new URL("../../web/dist/", import.meta.url)
);

if (existsSync(webDist)) {
  app.use(express.static(webDist));

  app.use((req, res, next) => {
    if (req.method === "GET" && req.accepts("html")) {
      res.sendFile(join(webDist, "index.html"));
      return;
    }

    next();
  });
}

const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  console.error("Request failed:", error instanceof Error ? error.message : "Unknown error");
  res.status(500).json({ error: "Internal server error" });
};

app.use(errorHandler);

export default app;



