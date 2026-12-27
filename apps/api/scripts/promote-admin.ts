import "dotenv/config";
import { prisma } from "../src/lib/prisma.js";

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();

  if (!email) {
    throw new Error("Provide an existing user's email");
  }

  await prisma.user.update({
    where: { email },
    data: { role: "ADMIN" },
  });

  console.log("Admin role assigned successfully.");
}

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
