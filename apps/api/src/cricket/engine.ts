import { commentaryChoices } from "../ai/phrases.js";
import { settleOver } from "../predictions/service.js";
import { prisma } from "../lib/prisma.js";
import { DEMO_MATCH_ID, getTeam } from "./demo.js";
import {
  applyDelivery,
  generateDelivery,
  type Delivery,
} from "./scoring.js";

export async function simulateBall(
  matchId = DEMO_MATCH_ID,
  delivery: Delivery = generateDelivery()
) {
  return prisma.$transaction(async (tx) => {
    const match = await tx.match.update({
      where: { id: matchId },
      data: { lastSeq: { increment: 1 } },
    });

    const innings = await tx.innings.findUniqueOrThrow({
      where: {
        matchId_number: {
          matchId,
          number: match.activeInnings,
        },
      },
    });

    const score = applyDelivery(innings, delivery);
    const over = Math.floor(innings.legalBalls / 6) + 1;

    const batters = getTeam(innings.battingTeam);
    const bowlers = getTeam(innings.bowlingTeam).slice(-5);
    const bowler = bowlers[(over - 1) % bowlers.length];

    let striker = innings.striker;
    let nonStriker = innings.nonStriker;
    let nextBatterIndex = innings.nextBatterIndex;

    if (!score.completed) {
      if (delivery.wicket) {
        striker = batters[nextBatterIndex];
        nextBatterIndex++;
      }

      if (delivery.batterRuns % 2 === 1) {
        [striker, nonStriker] = [nonStriker, striker];
      }

      if (delivery.isLegal && score.legalBalls % 6 === 0) {
        [striker, nonStriker] = [nonStriker, striker];
      }
    }

    const ball = await tx.ball.create({
      data: {
        matchId,
        seq: match.lastSeq,
        innings: innings.number,
        over,
        legalBallIndex: score.legalBalls,
        batter: innings.striker,
        bowler,
        ...delivery,
        commentary: commentaryChoices({
          ...delivery,
          batter: innings.striker,
          bowler,
        })[0],
        scoreAfter: {
          ...score,
          battingTeam: innings.battingTeam,
          bowlingTeam: innings.bowlingTeam,
          target: innings.target,
        },
      },
    });

    if (score.completed || (delivery.isLegal && score.legalBalls % 6 === 0)) {
      await settleOver(tx, matchId, innings.number, over);
    }

    await tx.innings.update({
      where: { id: innings.id },
      data: {
        runs: score.runs,
        wickets: score.wickets,
        legalBalls: score.legalBalls,
        striker,
        nonStriker,
        nextBatterIndex,
        status: score.completed ? "COMPLETED" : "LIVE",
      },
    });

    if (score.completed) {
      const nextNumber = innings.number + 1;
      const nextTeam = getTeam(innings.bowlingTeam);

      await tx.innings.create({
        data: {
          matchId,
          number: nextNumber,
          battingTeam: innings.bowlingTeam,
          bowlingTeam: innings.battingTeam,
          striker: nextTeam[0],
          nonStriker: nextTeam[1],
          target: innings.number % 2 === 1
            ? score.runs + 1
            : null,
        },
      });

      await tx.match.update({
        where: { id: matchId },
        data: { activeInnings: nextNumber },
      });
    }

    return ball;
  }, {
    maxWait: 5000,
    timeout: 45000,
  });
}


