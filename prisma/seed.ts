import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/database/prisma";

async function main() {
  const passwordHash = await bcrypt.hash("myme-demo-2026", 10);
  await prisma.user.upsert({
    where: { email: "demo@myme.studio" },
    update: { credits: 999999, passwordHash, name: "Director Demo" },
    create: {
      email: "demo@myme.studio",
      name: "Director Demo",
      passwordHash,
      credits: 999999,
      role: "USER",
    },
  });
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
