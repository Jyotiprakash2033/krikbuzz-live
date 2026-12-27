import "dotenv/config";
import { randomUUID } from "node:crypto";
import { describe, it, expect, afterAll, vi } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";
import { generateToken } from "../src/lib/jwt.js";
import { simulateBall } from "../src/cricket/engine.js";
import { commentaryChoices } from "../src/ai/phrases.js";

vi.mock("../src/ai/provider.js", () => ({
  complete: vi.fn(async () => "UNKNOWN"),
}));

const matchId = `test-${randomUUID()}`;
const email = `test-${randomUUID()}@example.com`;

afterAll(async () => {
  await prisma.match.deleteMany({ where: { id: matchId } });
  await prisma.user.deleteMany({ where: { email } });
  await prisma.$disconnect();
}, 30000);

describe("Grounded AI", () => {
  it("generates a factual commentary fallback", () => {
    const choices = commentaryChoices({
      batter: "Arjun Sharma",
      bowler: "Jack Wilson",
      batterRuns: 6,
      extras: 0,
      extraType: "NONE",
      wicket: false,
    });

    expect(choices.length).toBeGreaterThan(0);
    expect(choices.every((line) => line.includes("6"))).toBe(true);
  });

  it("answers using stored data and refuses unsupported questions", async () => {
    const user = await prisma.user.create({
      data: {
        name: "AI Tester",
        email,
        passwordHash: "unused-test-fixture",
      },
    });

    await prisma.match.create({
      data: {
        id: matchId,
        teamA: "India",
        teamB: "Australia",
        innings: {
          create: {
            number: 1,
            battingTeam: "India",
            bowlingTeam: "Australia",
            striker: "Arjun Sharma",
            nonStriker: "Rohan Verma",
          },
        },
      },
    });

    const ball = await simulateBall(matchId, {
      batterRuns: 4,
      extras: 0,
      extraType: "NONE",
      isLegal: true,
      wicket: false,
    });

    expect(ball.commentary).toBeTruthy();

    const token = generateToken(user.id);

    const ask = (question: string) => request(app)
      .post(`/api/matches/${matchId}/ask`)
      .set("Authorization", `Bearer ${token}`)
      .send({ question });

    const top = await ask("Who is the top scorer?");

    expect(top.status).toBe(200);
    expect(top.body.answer).toContain("Arjun Sharma");
    expect(top.body.answer).toContain("4 runs");

    const score = await ask("What is the current score?");

    expect(score.body.answer).toContain("4/0");

    const unsupported = await ask("Who will win tomorrow?");

    expect(unsupported.body.answer).toContain("cannot answer");
  }, 60000);
});
