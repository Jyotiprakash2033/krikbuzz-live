import "dotenv/config";
import { randomUUID } from "node:crypto";
import { describe, it, expect, afterAll, vi } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";
import { generateToken } from "../src/lib/jwt.js";

vi.mock("../src/ai/provider.js", () => ({
  complete: vi.fn(async (_system: string, input: string) =>
    input.includes("hostile-test") ? "BLOCK" : "ALLOW"
  ),
}));

const matchId = `test-${randomUUID()}`;
const email = `test-${randomUUID()}@example.com`;

afterAll(async () => {
  await prisma.match.deleteMany({ where: { id: matchId } });
  await prisma.user.deleteMany({ where: { email } });
  await prisma.$disconnect();
}, 30000);

describe("Fan chat", () => {
  it("moderates messages, persists approved chat and enforces rate limits", async () => {
    const user = await prisma.user.create({
      data: {
        name: "Chat Tester",
        email,
        passwordHash: "unused-test-fixture",
      },
    });

    await prisma.match.create({
      data: {
        id: matchId,
        teamA: "India",
        teamB: "Australia",
      },
    });

    const token = generateToken(user.id);
    const endpoint = `/api/matches/${matchId}/chat`;

    const send = (text: string) => request(app)
      .post(endpoint)
      .set("Authorization", `Bearer ${token}`)
      .send({ text });

    expect((await request(app).post(endpoint).send({ text: "Hello" })).status).toBe(401);

    expect((await send("You are an idiot")).status).toBe(422);
    expect((await send("hostile-test")).status).toBe(422);

    for (let index = 0; index < 3; index++) {
      expect((await send(`Great cricket ${index}`)).status).toBe(201);
    }

    expect((await send("Another message")).status).toBe(429);

    const history = await request(app).get(endpoint);

    expect(history.status).toBe(200);
    expect(history.body.messages).toHaveLength(3);
  }, 60000);
});
