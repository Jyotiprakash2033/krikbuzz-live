import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/auth.middleware.js";
import { moderate } from "../chat/moderation.js";
import { publishMatchEvent } from "../realtime/events.js";

const router = Router();
const attempts = new Map<string, number[]>();

function canSend(userId: string): boolean {
  const now = Date.now();
  const recent = (attempts.get(userId) ?? []).filter(
    (time) => now - time < 10000
  );

  if (recent.length >= 5) return false;

  recent.push(now);
  attempts.set(userId, recent);

  return true;
}

const schema = z.object({
  text: z.string().trim().min(1).max(300),
}).strict();

router.get("/:id/chat", async (req, res, next) => {
  const id = req.params.id;

  if (typeof id !== "string") {
    return res.status(400).json({ error: "Invalid match" });
  }

  try {
    const messages = await prisma.chatMessage.findMany({
      where: { matchId: id },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        user: { select: { id: true, name: true } },
      },
    });

    res.json({ messages: messages.reverse() });
  } catch (error) {
    next(error);
  }
});

router.post("/:id/chat", requireAuth, async (req, res, next) => {
  const id = req.params.id;
  const parsed = schema.safeParse(req.body);

  if (typeof id !== "string" || !parsed.success) {
    return res.status(400).json({ error: "Invalid message" });
  }

  const userId = req.auth!.id;

  if (!canSend(userId)) {
    return res.status(429).json({
      error: "Maximum 5 messages per 10 seconds",
    });
  }

  try {
    const match = await prisma.match.findUnique({
      where: { id },
    });

    if (!match) {
      return res.status(404).json({ error: "Match not found" });
    }

    let approved: boolean;

    try {
      approved = await moderate(parsed.data.text);
    } catch {
      return res.status(503).json({
        error: "Moderation temporarily unavailable",
      });
    }

    if (!approved) {
      return res.status(422).json({
        error: "Message rejected by moderation",
      });
    }

    const message = await prisma.chatMessage.create({
      data: {
        matchId: id,
        userId,
        text: parsed.data.text,
      },
      include: {
        user: { select: { id: true, name: true } },
      },
    });

    publishMatchEvent({
      type: "chat",
      matchId: id,
      message,
    });

    res.status(201).json(message);
  } catch (error) {
    next(error);
  }
});

export default router;
