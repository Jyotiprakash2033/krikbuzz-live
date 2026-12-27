import type { Prisma } from "@prisma/client";

export const buckets = ["0-5", "6-10", "11+"] as const;
export type Bucket = typeof buckets[number];

export function runsBucket(runs: number): Bucket {
  if (runs <= 5) return "0-5";
  if (runs <= 10) return "6-10";
  return "11+";
}

export function predictionPoints(
  predicted: Bucket,
  actual: Bucket
): number {
  const distance = Math.abs(
    buckets.indexOf(predicted) - buckets.indexOf(actual)
  );

  return distance === 0 ? 10 : distance === 1 ? 3 : 0;
}

export async function settleOver(
  tx: Prisma.TransactionClient,
  matchId: string,
  innings: number,
  over: number
) {
  const totals = await tx.ball.aggregate({
    where: { matchId, innings, over },
    _sum: { batterRuns: true, extras: true },
  });

  const runs =
    (totals._sum.batterRuns ?? 0) +
    (totals._sum.extras ?? 0);

  const actual = runsBucket(runs);

  for (const bucket of buckets) {
    await tx.prediction.updateMany({
      where: {
        matchId,
        innings,
        over,
        bucket,
        settledAt: null,
      },
      data: {
        points: predictionPoints(bucket, actual),
        settledAt: new Date(),
      },
    });
  }
}
