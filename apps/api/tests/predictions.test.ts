import "dotenv/config";
import { randomUUID } from "node:crypto";
import { describe, it, expect, afterAll } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";
import { generateToken } from "../src/lib/jwt.js";
import { simulateBall } from "../src/cricket/engine.js";
import {
  runsBucket,
  predictionPoints,
} from "../src/predictions/service.js";

const matchId = `test-${randomUUID()}`;
const email = `test-${randomUUID()}@example.com`;

afterAll(async () => {
  await prisma.match.deleteMany({ where: { id: matchId } });
  await prisma.user.deleteMany({ where: { email } });
  await prisma.$disconnect();
}, 30000);

describe("Prediction scoring", () => {
  it("assigns correct buckets and points", () => {
    expect(runsBucket(5)).toBe("0-5");
    expect(runsBucket(6)).toBe("6-10");
    expect(runsBucket(11)).toBe("11+");

    expect(predictionPoints("6-10", "6-10")).toBe(10);
    expect(predictionPoints("0-5", "6-10")).toBe(3);
    expect(predictionPoints("0-5", "11+")).toBe(0);
  });

  it("locks started overs, rejects duplicates and settles points", async () => {
    const user = await prisma.user.create({
      data: {
        name: "Prediction Tester",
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

    const token = generateToken(user.id);
    const endpoint = `/api/matches/${matchId}/predictions`;
    const prediction = { innings: 1, over: 1, bucket: "6-10" };

    const submit = () => request(app)
      .post(endpoint)
      .set("Authorization", `Bearer ${token}`)
      .send(prediction);

    expect((await submit()).status).toBe(201);
    expect((await submit()).status).toBe(409);

    const delivery = {
      batterRuns: 1,
      extras: 0,
      extraType: "NONE" as const,
      isLegal: true,
      wicket: false,
    };

    await simulateBall(matchId, delivery);

    const locked = await submit();
    expect(locked.status).toBe(409);
    expect(locked.body.error).toBe("Over has started");

    for (let index = 0; index < 5; index++) {
      await simulateBall(matchId, delivery);
    }

    const leaderboard = await request(app)
      .get(`/api/matches/${matchId}/leaderboard`);

    expect(leaderboard.status).toBe(200);
    expect(leaderboard.body.leaderboard[0].points).toBe(10);
  }, 60000);
});
