import { Prisma, PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main(): Promise<void> {
  const now = new Date();
  const gym = await prisma.gym.upsert({
    where: { slug: "iron-gym-demo" },
    update: {},
    create: {
      slug: "iron-gym-demo",
      name: "Iron Gym Demo",
      address: "Av. Colon 500, Cordoba",
      subscriptionPlan: "FREE_TRIAL",
      subscriptionStatus: "FREE_TRIAL",
      trialEndsAt: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000),
    },
  });

  const superAdmin = await prisma.user.upsert({
    where: { email: "admin@agogue.local" },
    update: { role: "SUPER_ADMIN", gymId: null },
    create: {
      email: "admin@agogue.local",
      firstName: "Agogue",
      lastName: "Admin",
      role: "SUPER_ADMIN",
    },
  });

  const owner = await prisma.user.upsert({
    where: { email: "propietario@iron-gym.local" },
    update: { role: "PROPIETARIO", gymId: gym.id },
    create: {
      gymId: gym.id,
      email: "propietario@iron-gym.local",
      firstName: "Carlos",
      lastName: "Lopez",
      role: "PROPIETARIO",
    },
  });

  const trainer = await prisma.user.upsert({
    where: { email: "entrenador@iron-gym.local" },
    update: { role: "ENTRENADOR", gymId: gym.id },
    create: {
      gymId: gym.id,
      email: "entrenador@iron-gym.local",
      firstName: "Lucia",
      lastName: "Diaz",
      role: "ENTRENADOR",
    },
  });

  const memberOne = await prisma.user.upsert({
    where: { email: "socio1@iron-gym.local" },
    update: { role: "SOCIO", gymId: gym.id, dni: "38456123" },
    create: {
      gymId: gym.id,
      email: "socio1@iron-gym.local",
      firstName: "Ana",
      lastName: "Lopez",
      dni: "38456123",
      role: "SOCIO",
    },
  });

  const memberTwo = await prisma.user.upsert({
    where: { email: "socio2@iron-gym.local" },
    update: { role: "SOCIO", gymId: gym.id, dni: "40123456" },
    create: {
      gymId: gym.id,
      email: "socio2@iron-gym.local",
      firstName: "Pedro",
      lastName: "Ruiz",
      dni: "40123456",
      role: "SOCIO",
    },
  });

  const plan = await prisma.plan.upsert({
    where: { gymId_name: { gymId: gym.id, name: "Pase Libre Mensual" } },
    update: {},
    create: {
      gymId: gym.id,
      name: "Pase Libre Mensual",
      price: new Prisma.Decimal(25000),
      durationDays: 30,
      gracePeriodDays: 3,
    },
  });

  const expiration = new Date(now.getTime() + plan.durationDays * 24 * 60 * 60 * 1000);
  for (const member of [memberOne, memberTwo]) {
    await prisma.membership.upsert({
      where: {
        id_gymId: {
          id: `${member.id}-${gym.id}-membership`,
          gymId: gym.id,
        },
      },
      update: {},
      create: {
        id: `${member.id}-${gym.id}-membership`,
        gymId: gym.id,
        userId: member.id,
        planId: plan.id,
        startsAt: now,
        expiresAt: expiration,
      },
    });
  }

  const exerciseDefinitions = [
    { name: "Sentadilla", description: "Flexion de rodillas y cadera." },
    { name: "Press de banca", description: "Empuje horizontal con barra." },
    { name: "Remo con barra", description: "Traccion horizontal con barra." },
    { name: "Peso muerto", description: "Extension de cadera con barra." },
    { name: "Press militar", description: "Empuje vertical con barra." },
  ];

  const exercises = await Promise.all(
    exerciseDefinitions.map((exercise) =>
      prisma.exercise.upsert({
        where: { gymId_name: { gymId: gym.id, name: exercise.name } },
        update: {},
        create: { gymId: gym.id, ...exercise },
      }),
    ),
  );

  const template = await prisma.routine.upsert({
    where: { gymId_title: { gymId: gym.id, title: "Plantilla Full Body" } },
    update: {},
    create: {
      gymId: gym.id,
      title: "Plantilla Full Body",
      description: "Rutina estandar clonable para tres sesiones semanales.",
      isTemplate: true,
      createdById: trainer.id,
    },
  });

  for (const [position, exercise] of exercises.entries()) {
    await prisma.routineExercise.upsert({
      where: {
        routineId_dayLabel_position: {
          routineId: template.id,
          dayLabel: "Dia 1",
          position,
        },
      },
      update: {},
      create: {
        gymId: gym.id,
        routineId: template.id,
        exerciseId: exercise.id,
        dayLabel: "Dia 1",
        position,
        sets: 3,
        repetitions: "8-12",
        restSeconds: 90,
      },
    });
  }

  console.info("Seed listo", {
    gym: gym.name,
    users: [superAdmin.email, owner.email, trainer.email, memberOne.email, memberTwo.email],
    plan: plan.name,
    template: template.title,
    exercises: exercises.length,
  });
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });