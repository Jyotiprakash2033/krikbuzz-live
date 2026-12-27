interface DeliveryFacts {
  batter: string;
  bowler: string;
  batterRuns: number;
  extras: number;
  extraType: string;
  wicket: boolean;
}

export function commentaryChoices(ball: DeliveryFacts): string[] {
  if (ball.wicket) {
    return [
      `${ball.bowler} dismisses ${ball.batter}.`,
      `Wicket! ${ball.batter} is out.`,
      `${ball.batter} departs as ${ball.bowler} takes a wicket.`,
    ];
  }

  if (ball.extraType === "WIDE") {
    return [
      `Wide from ${ball.bowler}, adding ${ball.extras} extra run(s).`,
      `The batting side receives ${ball.extras} extra run(s) from a wide.`,
    ];
  }

  if (ball.extraType === "NO_BALL") {
    return [
      `No-ball from ${ball.bowler}.`,
      `${ball.bowler} delivers an illegal ball for ${ball.extras} extra run(s).`,
    ];
  }

  if (ball.batterRuns === 0) {
    return [
      `${ball.batter} scores no runs from that delivery.`,
      `Dot ball from ${ball.bowler}.`,
      `No runs added on this ball.`,
    ];
  }

  if (ball.batterRuns === 4 || ball.batterRuns === 6) {
    return [
      `${ball.batter} scores ${ball.batterRuns} runs.`,
      `${ball.batter} finds a boundary worth ${ball.batterRuns} runs.`,
      `${ball.batter} adds ${ball.batterRuns} to the score.`,
    ];
  }

  return [
    `${ball.batter} adds ${ball.batterRuns} run(s).`,
    `${ball.batterRuns} run(s) scored by ${ball.batter}.`,
  ];
}
