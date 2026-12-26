import jwt from "jsonwebtoken";

function getSecret(): string {
  const secret = process.env.JWT_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error("JWT_SECRET is missing or too short");
  }

  return secret;
}

export function generateToken(userId: string): string {
  return jwt.sign({}, getSecret(), {
    subject: userId,
    expiresIn: "7d",
    algorithm: "HS256",
    issuer: "krikbuzz-live",
  });
}

export function verifyToken(token: string): string {
  const payload = jwt.verify(token, getSecret(), {
    algorithms: ["HS256"],
    issuer: "krikbuzz-live",
  });

  if (typeof payload === "string" || !payload.sub) {
    throw new Error("Invalid token");
  }

  return payload.sub;
}