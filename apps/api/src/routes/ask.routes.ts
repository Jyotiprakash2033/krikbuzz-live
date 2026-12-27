import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.middleware.js";
import { answerMatchQuestion } from "../ai/ask.js";

const router = Router();

router.post("/:id/ask", requireAuth, async (req, res, next) => {
  const id = req.params.id;

  const parsed = z.object({
    question: z.string().trim().min(1).max(300),
  }).strict().safeParse(req.body);

  if (typeof id !== "string" || !parsed.success) {
    return res.status(400).json({ error: "Invalid question" });
  }

  try {
    const answer = await answerMatchQuestion(id, parsed.data.question);
    res.json({ answer });
  } catch (error) {
    next(error);
  }
});

export default router;
