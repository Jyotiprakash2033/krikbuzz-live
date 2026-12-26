import "dotenv/config";
import express from "express";
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";
import {
  requireAuth,
  requireAdmin,
} from "../src/middleware/auth.middleware.js";

const email = `test-${randomUUID()}@example.com`;
const password = "TestPassword123!";

const protectedApp = express();

protectedApp.get(
  "/admin",
  requireAuth,
  requireAdmin,
  (_req, res) => res.json({ status: "ok" })
);

afterAll(async () => {
  await prisma.user.deleteMany({ where: { email } });
  await prisma.$disconnect();
}, 30000);

describe("Authentication and authorization", () => {
  it("supports signup, login and server-side role enforcement", async () => {
    const signup = await request(app)
      .post("/api/auth/signup")
      .send({ name: "Test Fan", email, password });

    expect(signup.status).toBe(201);
    expect(signup.body.token).toBeTruthy();
    expect(signup.body.user.role).toBe("FAN");
    expect(signup.body.user.passwordHash).toBeUndefined();

    const duplicate = await request(app)
      .post("/api/auth/signup")
      .send({ name: "Test Fan", email, password });

    expect(duplicate.status).toBe(409);

    const login = await request(app)
      .post("/api/auth/login")
      .send({ email, password });

    expect(login.status).toBe(200);
    expect(login.body.token).toBeTruthy();

    const invalidLogin = await request(app)
      .post("/api/auth/login")
      .send({ email, password: "wrong-password" });

    expect(invalidLogin.status).toBe(401);

    const unauthorized = await request(protectedApp).get("/admin");

    expect(unauthorized.status).toBe(401);

    const forbidden = await request(protectedApp)
      .get("/admin")
      .set("Authorization", `Bearer ${login.body.token}`);

    expect(forbidden.status).toBe(403);

    await prisma.user.update({
      where: { email },
      data: { role: "ADMIN" },
    });

    const authorized = await request(protectedApp)
      .get("/admin")
      .set("Authorization", `Bearer ${login.body.token}`);

    expect(authorized.status).toBe(200);
  }, 30000);

  it("rejects attempts to assign an admin role during signup", async () => {
    const response = await request(app)
      .post("/api/auth/signup")
      .send({
        name: "Test Fan",
        email,
        password,
        role: "ADMIN",
      });

    expect(response.status).toBe(400);
  });
});