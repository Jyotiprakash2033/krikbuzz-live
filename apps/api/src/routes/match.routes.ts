import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { formatOvers } from "../cricket/scoring.js";
import { simulateAndPublish } from "../cricket/simulator.js";
import {
  requireAuth,
  requireAdmin,
} from "../middleware/auth.middleware.js";

const router = Router();

router.get("/", async (_req, res, next) => {
  try {
    const matches = await prisma.match.findMany({
      include: {
        innings: {
          orderBy: { number: "desc" },
          take: 1,
        },
      },
    });

    res.json({
      matches: matches.map(({ innings, ...match }) => {
        const current = innings[0];

        return {
          ...match,
          score: current
            ? {
                ...current,
                overs: formatOvers(current.legalBalls),
                runRate: current.legalBalls
                  ? Number(
                      ((current.runs * 6) / current.legalBalls).toFixed(2)
                    )
                  : 0,
              }
            : null,
        };
      }),
    });
  } catch (error) {
    next(error);
  }
});

router.get("/:id/balls", async (req, res, next) => {
  const id = req.params.id;
  const rawSince = req.query.since ?? "0";

  if (typeof id !== "string") {
    return res.status(400).json({ error: "Invalid match ID" });
  }

  if (typeof rawSince !== "string" || !/^\d+$/.test(rawSince)) {
    return res.status(400).json({ error: "Invalid sequence number" });
  }

  const since = Number(rawSince);

  if (!Number.isSafeInteger(since) || since > 2147483647) {
    return res.status(400).json({ error: "Invalid sequence number" });
  }

  try {
    const match = await prisma.match.findUnique({
      where: { id },
    });

    if (!match) {
      return res.status(404).json({ error: "Match not found" });
    }

    const balls = await prisma.ball.findMany({
      where: {
        matchId: id,
        seq: { gt: since },
      },
      orderBy: { seq: "asc" },
    });

    res.json({ balls });
  } catch (error) {
    next(error);
  }
});

router.post(
  "/:id/simulate",
  requireAuth,
  requireAdmin,
  async (req, res, next) => {
    const id = req.params.id;

    if (typeof id !== "string") {
      return res.status(400).json({ error: "Invalid match ID" });
    }

    try {
      const match = await prisma.match.findUnique({
        where: { id },
      });

      if (!match) {
        return res.status(404).json({ error: "Match not found" });
      }

      const ball = await simulateAndPublish(id);

      res.status(201).json(ball);
    } catch (error) {
      next(error);
    }
  }
);

export default router;