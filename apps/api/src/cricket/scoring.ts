export type ExtraType = "NONE" | "WIDE" | "NO_BALL";

export interface InningsScore {
  runs: number;
  wickets: number;
  legalBalls: number;
  target: number | null;
}

export interface Delivery {
  batterRuns: number;
  extras: number;
  extraType: ExtraType;
  isLegal: boolean;
  wicket: boolean;
}

export function formatOvers(legalBalls: number): string {
  return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
}

export function applyDelivery(
  score: InningsScore,
  delivery: Delivery
) {
  const runs = score.runs + delivery.batterRuns + delivery.extras;
  const wickets = score.wickets + Number(delivery.wicket);
  const legalBalls = score.legalBalls + Number(delivery.isLegal);

  const completed =
    wickets >= 10 ||
    legalBalls >= 120 ||
    (score.target !== null && runs >= score.target);

  return {
    runs,
    wickets,
    legalBalls,
    overs: formatOvers(legalBalls),
    runRate: legalBalls === 0
      ? 0
      : Number(((runs * 6) / legalBalls).toFixed(2)),
    completed,
  };
}

export function generateDelivery(): Delivery {
  const random = Math.random();

  if (random < 0.04) {
    return {
      batterRuns: 0,
      extras: 1,
      extraType: "WIDE",
      isLegal: false,
      wicket: false,
    };
  }

  if (random < 0.06) {
    return {
      batterRuns: 0,
      extras: 1,
      extraType: "NO_BALL",
      isLegal: false,
      wicket: false,
    };
  }

  const wicket = random < 0.12;
  const outcomes = [0, 0, 0, 1, 1, 1, 2, 2, 3, 4, 4, 6];

  return {
    batterRuns: wicket
      ? 0
      : outcomes[Math.floor(Math.random() * outcomes.length)],
    extras: 0,
    extraType: "NONE",
    isLegal: true,
    wicket,
  };
}