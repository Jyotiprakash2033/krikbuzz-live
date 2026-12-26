import { Router } from "express";
import { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { prisma } from "../lib/prisma.js";
import { generateToken } from "../lib/jwt.js";
import { signupSchema, loginSchema } from "../schemas/auth.schema.js";

const router = Router();

const publicUser = {
  id: true,
  name: true,
  email: true,
  role: true,
} as const;

router.post("/signup", async (req, res, next) => {
  const result = signupSchema.safeParse(req.body);

  if (!result.success) {
    return res.status(400).json({ error: "Invalid signup data" });
  }

  const { name, email, password } = result.data;

  try {
    const passwordHash = await bcrypt.hash(password, 12);

    const user = await prisma.user.create({
      data: { name, email, passwordHash },
      select: publicUser,
    });

    return res.status(201).json({
      token: generateToken(user.id),
      user,
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return res.status(409).json({
        error: "Email already registered",
      });
    }

    next(error);
  }
});

router.post("/login", async (req, res, next) => {
  const result = loginSchema.safeParse(req.body);

  if (!result.success || Buffer.byteLength(result.data.password, "utf8") > 72) {
    return res.status(400).json({ error: "Invalid login data" });
  }

  const { email, password } = result.data;

  try {
    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({
        error: "Invalid email or password",
      });
    }

    return res.status(200).json({
      token: generateToken(user.id),
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    next(error);
  }
});

export default router;