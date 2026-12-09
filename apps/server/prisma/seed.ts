import { PrismaClient, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  const passwordHash = await bcrypt.hash('jit@2026', 10);

  const users = [
    {
      id: 'usr-student-it-1',
      email: 'aravind.it@jeppiaarinstitute.org',
      name: 'Aravind Kumar S',
      role: Role.STUDENT,
      department: 'IT',
      registerNumber: '210622205014',
    },
    {
      id: 'usr-student-cse-1',
      email: 'priya.cse@jeppiaarinstitute.org',
      name: 'Priyadharshini M',
      role: Role.STUDENT,
      department: 'CSE',
      registerNumber: '210622104088',
    },
    {
      id: 'usr-faculty-it-1',
      email: 'karthik.faculty@jeppiaarinstitute.org',
      name: 'Dr. Karthik Raja V',
      role: Role.FACULTY,
      department: 'IT',
      employeeId: 'JIT-FAC-104',
    },
    {
      id: 'usr-hod-it-1',
      email: 'hod.it@jeppiaarinstitute.org',
      name: 'Dr. Revathi Sundaram',
      role: Role.HOD,
      department: 'IT',
      employeeId: 'JIT-HOD-IT',
    },
    {
      id: 'usr-admin-1',
      email: 'admin@jeppiaarinstitute.org',
      name: 'Dr. Principal / Dean Office',
      role: Role.ADMIN,
      department: 'S&H',
      employeeId: 'JIT-ADM-001',
    },
  ];

  for (const user of users) {
    await prisma.user.upsert({
      where: { email: user.email },
      update: {},
      create: {
        ...user,
        passwordHash,
      },
    });
  }

  await prisma.circular.upsert({
    where: { referenceCode: 'JIT/CIR/2026/041' },
    update: {},
    create: {
      referenceCode: 'JIT/CIR/2026/041',
      title: 'Anna University End Semester Exam Registration & Hall Ticket Schedule',
      content:
        'All final and pre-final year students must verify their CIA/SEA internal marks on the portal and clear exam fee dues before Friday 4:00 PM.',
      department: 'ALL',
      issuedBy: 'Office of the Controller of Examinations',
      authorRole: 'ADMIN',
      isPinned: true,
    },
  });

  console.log('Seeded JIT Campus Suite PostgreSQL database.');
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
