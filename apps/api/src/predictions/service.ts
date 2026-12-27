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
  await tx.$executeRaw`
    WITH totals AS (
      SELECT COALESCE(SUM("batterRuns" + "extras"), 0) AS runs
      FROM "Ball"
      WHERE "matchId" = ${matchId}
        AND "innings" = ${innings}
        AND "over" = ${over}
    ),
    actual AS (
      SELECT CASE
        WHEN runs <= 5 THEN 0
        WHEN runs <= 10 THEN 1
        ELSE 2
      END AS bucket_index
      FROM totals
    )
    UPDATE "Prediction" AS p
    SET
      points = CASE ABS(
        CASE p.bucket
          WHEN '0-5' THEN 0
          WHEN '6-10' THEN 1
          WHEN '11+' THEN 2
          ELSE -99
        END - actual.bucket_index
      )
        WHEN 0 THEN 10
        WHEN 1 THEN 3
        ELSE 0
      END,
      "settledAt" = NOW()
    FROM actual
    WHERE p."matchId" = ${matchId}
      AND p."innings" = ${innings}
      AND p."over" = ${over}
      AND p."settledAt" IS NULL
  `;
}
