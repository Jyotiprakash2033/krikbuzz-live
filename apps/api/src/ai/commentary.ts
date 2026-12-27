import { complete } from "./provider.js";
import { commentaryChoices } from "./phrases.js";
import { prisma } from "../lib/prisma.js";
import { subscribeToBalls, type BallEvent } from "../cricket/simulator.js";
import { publishMatchEvent } from "../realtime/events.js";

export function startCommentaryWorker() {
  const pending: BallEvent[] = [];
  let active = 0;

  async function processBall(ball: BallEvent) {
    const choices = commentaryChoices(ball);

    try {
      const answer = await complete(
        "Choose the best factual cricket commentary option. Return only its zero-based index. Do not generate additional words or facts.",
        JSON.stringify({
          delivery: {
            batter: ball.batter,
            bowler: ball.bowler,
            runs: ball.batterRuns,
            extras: ball.extras,
            wicket: ball.wicket,
          },
          options: choices,
        }),
        10
      );

      const index = /^\d+$/.test(answer) ? Number(answer) : 0;
      const commentary = choices[index] || choices[0];

      await prisma.ball.update({
        where: { id: ball.id },
        data: { commentary },
      });

      publishMatchEvent({
        type: "commentary",
        matchId: ball.matchId,
        seq: ball.seq,
        commentary,
      });
    } catch {
      // A factual fallback is already stored with the ball.
    }
  }

  function drain() {
    while (active < 2 && pending.length > 0) {
      const ball = pending.shift()!;
      active++;

      void processBall(ball).finally(() => {
        active--;
        drain();
      });
    }
  }

  return subscribeToBalls((ball) => {
    if (!process.env.LLM_BASE_URL || !process.env.LLM_MODEL) return;
    if (pending.length >= 100) return;

    pending.push(ball);
    drain();
  });
}
