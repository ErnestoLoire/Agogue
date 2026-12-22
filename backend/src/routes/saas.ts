import { GymSubscriptionStatus, SaasSubscriptionEventType, UserRole } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { requireGym, requireRoles } from "../middleware/auth";

export const saasRouter = Router();

const planFields = {
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(500).nullable().optional(),
  price: z.number().positive().max(10_000_000),
  durationDays: z.number().int().min(1).max(3650),
};

const createPlanSchema = z.object(planFields);
const updatePlanSchema = createPlanSchema.partial().extend({
  isActive: z.boolean().optional(),
}).refine((value) => Object.keys(value).length > 0, "Debe enviarse al menos un cambio");

const billingConfigSchema = z.object({
  alias: z.string().trim().min(1).max(100),
  cbu: z.string().trim().min(1).max(40),
  contact: z.string().trim().min(1).max(160),
});

function subscriptionPeriodEnd(gym: {
  subscriptionStatus: GymSubscriptionStatus;
  trialEndsAt: Date;
  subscriptionEndsAt: Date | null;
}): Date {
  return gym.subscriptionStatus === GymSubscriptionStatus.FREE_TRIAL
    ? gym.trialEndsAt
    : gym.subscriptionEndsAt ?? gym.trialEndsAt;
}

function effectiveStatus(
  status: GymSubscriptionStatus,
  periodEnd: Date,
  now: Date,
): GymSubscriptionStatus {
  if (status === GymSubscriptionStatus.SUSPENDED) return status;
  if (status === GymSubscriptionStatus.EXPIRED || periodEnd <= now) {
    return GymSubscriptionStatus.EXPIRED;
  }
  return status;
}

function daysRemaining(periodEnd: Date, now: Date): number {
  return Math.max(0, Math.ceil((periodEnd.getTime() - now.getTime()) / 86_400_000));
}

saasRouter.get("/plans", requireRoles(UserRole.SUPER_ADMIN), async (_request, response) => {
  const plans = await prisma.saasPlan.findMany({
    orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
  });
  response.json(plans);
});

saasRouter.post("/plans", requireRoles(UserRole.SUPER_ADMIN), async (request, response) => {
  const parsed = createPlanSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: "Datos del plan SaaS inválidos", details: parsed.error.flatten() });
    return;
  }
  const plan = await prisma.saasPlan.create({ data: parsed.data });
  response.status(201).json(plan);
});

saasRouter.patch("/plans/:planId", requireRoles(UserRole.SUPER_ADMIN), async (request, response) => {
  const planId = request.params.planId;
  if (typeof planId !== "string") {
    response.status(400).json({ error: "Identificador del plan inválido" });
    return;
  }
  const parsed = updatePlanSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: "Cambios del plan inválidos", details: parsed.error.flatten() });
    return;
  }
  const plan = await prisma.saasPlan.update({
    where: { id: planId },
    data: parsed.data,
  });
  response.json(plan);
});

saasRouter.get("/gyms", requireRoles(UserRole.SUPER_ADMIN), async (_request, response) => {
  const now = new Date();
  const gyms = await prisma.gym.findMany({
    include: { saasPlan: true },
    orderBy: { createdAt: "desc" },
  });
  response.json(gyms.map((gym) => {
    const periodEnd = subscriptionPeriodEnd(gym);
    return {
      id: gym.id,
      name: gym.name,
      slug: gym.slug,
      address: gym.address,
      saasPlan: gym.saasPlan,
      subscriptionStatus: effectiveStatus(gym.subscriptionStatus, periodEnd, now),
      subscriptionStartedAt: gym.subscriptionStartedAt ?? gym.createdAt,
      subscriptionEndsAt: periodEnd,
      daysRemaining: daysRemaining(periodEnd, now),
    };
  }));
});

saasRouter.put("/gyms/:gymId/plan", requireRoles(UserRole.SUPER_ADMIN), async (request, response) => {
  if (typeof request.params.gymId !== "string") {
    response.status(400).json({ error: "Identificador de gimnasio inválido" });
    return;
  }
  if (!request.authUser) return;

  const parsed = z.object({ planId: z.string().min(1) }).safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: "Seleccioná un plan SaaS válido" });
    return;
  }

  const [gym, plan] = await Promise.all([
    prisma.gym.findUnique({ where: { id: request.params.gymId } }),
    prisma.saasPlan.findFirst({ where: { id: parsed.data.planId, isActive: true } }),
  ]);
  if (!gym) {
    response.status(404).json({ error: "Gimnasio no encontrado" });
    return;
  }
  if (!plan) {
    response.status(404).json({ error: "Plan SaaS activo no encontrado" });
    return;
  }

  const result = await prisma.$transaction(async (transaction) => {
    const updatedGym = await transaction.gym.update({
      where: { id: gym.id },
      data: { saasPlanId: plan.id },
      include: { saasPlan: true },
    });
    await transaction.saasSubscriptionEvent.create({
      data: {
        gymId: gym.id,
        actorUserId: request.authUser!.id,
        eventType: SaasSubscriptionEventType.PLAN_ASSIGNED,
        previousPlanId: gym.saasPlanId,
        newPlanId: plan.id,
        previousStatus: gym.subscriptionStatus,
        newStatus: gym.subscriptionStatus,
      },
    });
    return updatedGym;
  });
  response.json({ gym: result });
});

saasRouter.get("/billing-config", requireRoles(UserRole.SUPER_ADMIN), async (_request, response) => {
  const config = await prisma.saasBillingConfig.findUnique({ where: { id: "default" } });
  response.json({ config });
});

saasRouter.put("/billing-config", requireRoles(UserRole.SUPER_ADMIN), async (request, response) => {
  if (!request.authUser) return;
  const parsed = billingConfigSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: "Datos de cobro inválidos", details: parsed.error.flatten() });
    return;
  }
  const config = await prisma.saasBillingConfig.upsert({
    where: { id: "default" },
    create: { id: "default", ...parsed.data, updatedByUserId: request.authUser.id },
    update: { ...parsed.data, updatedByUserId: request.authUser.id },
  });
  response.json({ config });
});

saasRouter.post("/gyms/:gymId/payments", requireRoles(UserRole.SUPER_ADMIN), async (request, response) => {
  if (typeof request.params.gymId !== "string") {
    response.status(400).json({ error: "Identificador de gimnasio inválido" });
    return;
  }
  if (!request.authUser) return;

  const parsed = z.object({
    amount: z.number().positive().max(10_000_000),
    paidAt: z.string().datetime().optional(),
    transferReference: z.string().trim().min(1).max(120),
    note: z.string().trim().max(500).optional(),
  }).safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: "Datos del pago SaaS inválidos", details: parsed.error.flatten() });
    return;
  }

  const gym = await prisma.gym.findUnique({
    where: { id: request.params.gymId },
    include: { saasPlan: true },
  });
  if (!gym) {
    response.status(404).json({ error: "Gimnasio no encontrado" });
    return;
  }
  if (!gym.saasPlan) {
    response.status(409).json({ error: "Asigná un plan SaaS antes de registrar un pago" });
    return;
  }

  const payment = await prisma.$transaction(async (transaction) => {
    const createdPayment = await transaction.saasPayment.create({
      data: {
        gymId: gym.id,
        saasPlanId: gym.saasPlan!.id,
        planName: gym.saasPlan!.name,
        planDurationDays: gym.saasPlan!.durationDays,
        amount: parsed.data.amount,
        paidAt: parsed.data.paidAt ? new Date(parsed.data.paidAt) : new Date(),
        transferReference: parsed.data.transferReference,
        note: parsed.data.note,
        recordedByUserId: request.authUser!.id,
      },
      include: { saasPlan: true },
    });
    await transaction.saasSubscriptionEvent.create({
      data: {
        gymId: gym.id,
        actorUserId: request.authUser!.id,
        eventType: SaasSubscriptionEventType.PAYMENT_RECORDED,
        newPlanId: createdPayment.saasPlanId,
        previousStatus: gym.subscriptionStatus,
        newStatus: gym.subscriptionStatus,
        saasPaymentId: createdPayment.id,
        note: parsed.data.note,
      },
    });
    return createdPayment;
  });
  response.status(201).json(payment);
});

saasRouter.post("/payments/:paymentId/renew", requireRoles(UserRole.SUPER_ADMIN), async (request, response) => {
  const paymentId = request.params.paymentId;
  if (typeof paymentId !== "string") {
    response.status(400).json({ error: "Identificador de pago inválido" });
    return;
  }
  if (!request.authUser) return;

  const outcome = await prisma.$transaction(async (transaction) => {
    const payment = await transaction.saasPayment.findUnique({
      where: { id: paymentId },
      include: { gym: true, saasPlan: true },
    });
    if (!payment) return { kind: "NOT_FOUND" as const };
    if (payment.appliedAt) return { kind: "ALREADY_APPLIED" as const };

    const now = new Date();
    const currentPeriodEnd = subscriptionPeriodEnd(payment.gym);
    const periodStartedAt = currentPeriodEnd > now
      ? payment.gym.subscriptionStartedAt ?? payment.gym.createdAt
      : now;
    const periodEndsAt = new Date(
      Math.max(currentPeriodEnd.getTime(), now.getTime()) + payment.planDurationDays * 86_400_000,
    );

    const applied = await transaction.saasPayment.updateMany({
      where: { id: payment.id, appliedAt: null },
      data: { appliedAt: now, periodStartedAt, periodEndsAt },
    });
    if (applied.count !== 1) return { kind: "ALREADY_APPLIED" as const };

    const updatedGym = await transaction.gym.update({
      where: { id: payment.gymId },
      data: {
        saasPlanId: payment.saasPlanId,
        subscriptionStatus: GymSubscriptionStatus.ACTIVE,
        subscriptionStartedAt: periodStartedAt,
        subscriptionEndsAt: periodEndsAt,
      },
      include: { saasPlan: true },
    });
    await transaction.saasSubscriptionEvent.create({
      data: {
        gymId: payment.gymId,
        actorUserId: request.authUser!.id,
        eventType: SaasSubscriptionEventType.RENEWED,
        previousPlanId: payment.gym.saasPlanId,
        newPlanId: payment.saasPlanId,
        previousStatus: payment.gym.subscriptionStatus,
        newStatus: GymSubscriptionStatus.ACTIVE,
        saasPaymentId: payment.id,
        note: `Renovación aplicada hasta ${periodEndsAt.toISOString()}`,
      },
    });
    return {
      kind: "APPLIED" as const,
      payment: { ...payment, appliedAt: now, periodStartedAt, periodEndsAt },
      gym: updatedGym,
    };
  });

  if (outcome.kind === "NOT_FOUND") {
    response.status(404).json({ error: "Pago SaaS no encontrado" });
    return;
  }
  if (outcome.kind === "ALREADY_APPLIED") {
    response.status(409).json({ error: "Este pago ya fue aplicado a una renovación" });
    return;
  }
  response.json({ payment: outcome.payment, gym: outcome.gym });
});

saasRouter.patch("/gyms/:gymId/status", requireRoles(UserRole.SUPER_ADMIN), async (request, response) => {
  if (typeof request.params.gymId !== "string") {
    response.status(400).json({ error: "Identificador de gimnasio inválido" });
    return;
  }
  if (!request.authUser) return;

  const parsed = z.object({ status: z.enum(["ACTIVE", "SUSPENDED"]) }).safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: "El estado debe ser ACTIVE o SUSPENDED" });
    return;
  }

  const gym = await prisma.gym.findUnique({ where: { id: request.params.gymId } });
  if (!gym) {
    response.status(404).json({ error: "Gimnasio no encontrado" });
    return;
  }
  const now = new Date();
  const periodEnd = subscriptionPeriodEnd(gym);
  if (parsed.data.status === GymSubscriptionStatus.ACTIVE && periodEnd <= now) {
    response.status(409).json({ error: "No se puede activar una suscripción vencida sin registrar una renovación" });
    return;
  }

  const nextStatus = parsed.data.status === GymSubscriptionStatus.ACTIVE
    ? gym.subscriptionEndsAt && gym.subscriptionEndsAt > now
      ? GymSubscriptionStatus.ACTIVE
      : GymSubscriptionStatus.FREE_TRIAL
    : GymSubscriptionStatus.SUSPENDED;

  const result = await prisma.$transaction(async (transaction) => {
    const updatedGym = await transaction.gym.update({
      where: { id: gym.id },
      data: { subscriptionStatus: nextStatus },
      include: { saasPlan: true },
    });
    await transaction.saasSubscriptionEvent.create({
      data: {
        gymId: gym.id,
        actorUserId: request.authUser!.id,
        eventType: SaasSubscriptionEventType.STATUS_CHANGED,
        previousPlanId: gym.saasPlanId,
        newPlanId: gym.saasPlanId,
        previousStatus: gym.subscriptionStatus,
        newStatus: nextStatus,
      },
    });
    return updatedGym;
  });
  response.json({ gym: result });
});

saasRouter.get("/gyms/:gymId/history", requireRoles(UserRole.SUPER_ADMIN), async (request, response) => {
  if (typeof request.params.gymId !== "string") {
    response.status(400).json({ error: "Identificador de gimnasio inválido" });
    return;
  }
  const gym = await prisma.gym.findUnique({
    where: { id: request.params.gymId },
    select: { id: true },
  });
  if (!gym) {
    response.status(404).json({ error: "Gimnasio no encontrado" });
    return;
  }
  const [payments, events] = await Promise.all([
    prisma.saasPayment.findMany({
      where: { gymId: gym.id },
      include: { saasPlan: true, recordedBy: { select: { id: true, firstName: true, lastName: true } } },
      orderBy: { paidAt: "desc" },
    }),
    prisma.saasSubscriptionEvent.findMany({
      where: { gymId: gym.id },
      include: {
        actor: { select: { id: true, firstName: true, lastName: true } },
        previousPlan: { select: { id: true, name: true } },
        newPlan: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  response.json({ payments, events });
});

saasRouter.get("/owner/subscription", requireRoles(UserRole.PROPIETARIO), async (request, response) => {
  const gymId = requireGym(request, response);
  if (!gymId) return;
  const gym = await prisma.gym.findUnique({
    where: { id: gymId },
    include: { saasPlan: true },
  });
  if (!gym) {
    response.status(404).json({ error: "No se encontró el gimnasio asociado" });
    return;
  }

  const now = new Date();
  const periodEnd = subscriptionPeriodEnd(gym);
  const [billing, latestPayment] = await Promise.all([
    prisma.saasBillingConfig.findUnique({ where: { id: "default" } }),
    prisma.saasPayment.findFirst({
      where: { gymId, appliedAt: { not: null } },
      orderBy: { appliedAt: "desc" },
      select: { appliedAt: true },
    }),
  ]);
  response.json({
    plan: gym.saasPlan
      ? {
        id: gym.saasPlan.id,
        name: gym.saasPlan.name,
        description: gym.saasPlan.description,
        price: gym.saasPlan.price,
        durationDays: gym.saasPlan.durationDays,
      }
      : null,
    status: effectiveStatus(gym.subscriptionStatus, periodEnd, now),
    startedAt: gym.subscriptionStartedAt ?? latestPayment?.appliedAt ?? gym.createdAt,
    endsAt: periodEnd,
    daysRemaining: daysRemaining(periodEnd, now),
    billing: billing ? { alias: billing.alias, cbu: billing.cbu, contact: billing.contact } : null,
  });
});
