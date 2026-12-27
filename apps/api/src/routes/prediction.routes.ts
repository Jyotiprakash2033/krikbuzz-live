import { Router } from "express";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/auth.middleware.js";

const router = Router();

const schema = z.object({
  innings: z.number().int().positive(),
  over: z.number().int().min(1).max(20),
  bucket: z.enum(["0-5", "6-10", "11+"]),
}).strict();

router.post("/:id/predictions", requireAuth, async (req, res, next) => {
  const id = req.params.id;
  const parsed = schema.safeParse(req.body);

  if (typeof id !== "string" || !parsed.success) {
    return res.status(400).json({ error: "Invalid prediction" });
  }

  const prediction = parsed.data;
  const userId = req.auth!.id;

  try {
    const result = await prisma.$transaction(async (tx) => {
      // Use the same match-row lock as the ball simulator.
      const locked = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM "Match" WHERE id = ${id} FOR UPDATE
      `;

      if (!locked.length) {
        return { status: 404, body: { error: "Match not found" } };
      }

      const match = await tx.match.findUniqueOrThrow({
        where: { id },
      });

      if (match.activeInnings !== prediction.innings) {
        return { status: 409, body: { error: "Innings is locked" } };
      }

      const innings = await tx.innings.findUniqueOrThrow({
        where: {
          matchId_number: {
            matchId: id,
            number: prediction.innings,
          },
        },
      });

      const currentOver = Math.floor(innings.legalBalls / 6) + 1;

      if (
        prediction.over < currentOver ||
        prediction.over > currentOver + 1
      ) {
        return { status: 409, body: { error: "Over is unavailable" } };
      }

      const started = await tx.ball.count({
        where: {
          matchId: id,
          innings: prediction.innings,
          over: prediction.over,
        },
      });

      if (started > 0) {
        return { status: 409, body: { error: "Over has started" } };
      }

      const created = await tx.prediction.create({
        data: {
          userId,
          matchId: id,
          ...prediction,
        },
      });

      return { status: 201, body: created };

    }, { timeout: 15000 });

    res.status(result.status).json(result.body);

  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return res.status(409).json({ error: "Already predicted this over" });
    }

    next(error);
  }
});

router.get("/:id/predictions", requireAuth, async (req, res, next) => {
  const id = req.params.id;

  if (typeof id !== "string") {
    return res.status(400).json({ error: "Invalid match" });
  }

  try {
    const predictions = await prisma.prediction.findMany({
      where: { matchId: id, userId: req.auth!.id },
      orderBy: { createdAt: "desc" },
      take: 20,
    });

    res.json({ predictions });
  } catch (error) {
    next(error);
  }
});

router.get("/:id/leaderboard", async (req, res, next) => {
  const id = req.params.id;

  if (typeof id !== "string") {
    return res.status(400).json({ error: "Invalid match" });
  }

  try {
    const rows = await prisma.prediction.groupBy({
      by: ["userId"],
      where: { matchId: id, settledAt: { not: null } },
      _sum: { points: true },
      _count: { _all: true },
      orderBy: [
        { _sum: { points: "desc" } },
        { userId: "asc" },
      ],
    });

    const users = await prisma.user.findMany({
      where: { id: { in: rows.map((row) => row.userId) } },
      select: { id: true, name: true },
    });

    const names = new Map(users.map((user) => [user.id, user.name]));

    res.json({
      leaderboard: rows.map((row, index) => ({
        rank: index + 1,
        userId: row.userId,
        name: names.get(row.userId),
        points: row._sum.points ?? 0,
        predictions: row._count._all,
      })),
    });

  } catch (error) {
    next(error);
  }
});

export default router;
