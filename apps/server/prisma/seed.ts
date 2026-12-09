import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  // Intentionally clean by default: accounts and portal records are created
  // when real users register and sync data from https://jitsriperumbudur.org/studentlogin/
  await prisma.$connect();
  console.log('Database connected cleanly (no mock/demo records seeded).');
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
