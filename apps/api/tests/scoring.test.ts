import { describe, expect, it } from "vitest";
import {
  applyDelivery,
  formatOvers,
  type InningsScore,
  type Delivery,
} from "../src/cricket/scoring.js";

const initial: InningsScore = {
  runs: 0,
  wickets: 0,
  legalBalls: 0,
  target: null,
};

const legalDelivery: Delivery = {
  batterRuns: 0,
  extras: 0,
  extraType: "NONE",
  isLegal: true,
  wicket: false,
};

describe("Cricket scoring engine", () => {
  it("formats overs correctly", () => {
    expect(formatOvers(5)).toBe("0.5");
    expect(formatOvers(6)).toBe("1.0");
    expect(formatOvers(14)).toBe("2.2");
  });

  it("counts boundaries and legal deliveries", () => {
    const result = applyDelivery(initial, {
      ...legalDelivery,
      batterRuns: 4,
    });

    expect(result.runs).toBe(4);
    expect(result.legalBalls).toBe(1);
    expect(result.runRate).toBe(24);
  });

  it.each(["WIDE", "NO_BALL"] as const)(
    "does not count %s as a legal delivery",
    (extraType) => {
      const result = applyDelivery(initial, {
        ...legalDelivery,
        extraType,
        extras: 1,
        isLegal: false,
      });

      expect(result.runs).toBe(1);
      expect(result.legalBalls).toBe(0);
    }
  );

  it("completes an innings after 10 wickets", () => {
    const result = applyDelivery(
      { ...initial, wickets: 9 },
      { ...legalDelivery, wicket: true }
    );

    expect(result.wickets).toBe(10);
    expect(result.completed).toBe(true);
  });

  it("completes an innings after 20 overs", () => {
    const result = applyDelivery(
      { ...initial, legalBalls: 119 },
      legalDelivery
    );

    expect(result.overs).toBe("20.0");
    expect(result.completed).toBe(true);
  });

  it("completes a successful run chase", () => {
    const result = applyDelivery(
      { ...initial, runs: 149, target: 150 },
      { ...legalDelivery, batterRuns: 1 }
    );

    expect(result.completed).toBe(true);
  });
});