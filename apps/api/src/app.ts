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

export default app;


