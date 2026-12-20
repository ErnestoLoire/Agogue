import { MembershipStatus, PaymentMethod, PaymentStatus, UserRole } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { sendPaymentConfirmedEmail } from "../lib/mailer";
import { prisma } from "../lib/prisma";
import { panelRoles, requireGym, requireRoles } from "../middleware/auth";

export const panelRouter = Router();

panelRouter.get("/plans", requireRoles(...panelRoles), async (request, response) => {
  const gymId = requireGym(request, response);
  if (!gymId) return;
  const plans = await prisma.plan.findMany({
    where: { gymId },
    orderBy: { createdAt: "desc" },
  });
  response.json(plans);
});

const createPlanSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(500).optional(),
  price: z.number().positive().max(10_000_000),
  durationDays: z.number().int().min(1).max(3650),
  gracePeriodDays: z.number().int().min(0).max(30).default(3),
});

panelRouter.post("/plans", requireRoles(...panelRoles), async (request, response) => {
  const gymId = requireGym(request, response);
  if (!gymId) return;
  const parsed = createPlanSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: "Datos de plan inválidos", details: parsed.error.flatten() });
    return;
  }
  const plan = await prisma.plan.create({
    data: { gymId, ...parsed.data },
  });
  response.status(201).json(plan);
});

panelRouter.get("/members", requireRoles(...panelRoles), async (request, response) => {
  const gymId = requireGym(request, response);
  if (!gymId) return;

  const members = await prisma.user.findMany({
    where: { gymId, role: UserRole.SOCIO, isActive: true },
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    include: {
      memberships: {
        where: { gymId },
        orderBy: { createdAt: "desc" },
        take: 1,
        include: { plan: { select: { name: true, gracePeriodDays: true } } },
      },
    },
  });

  const now = new Date();
  response.json(members.map((member) => {
    const membership = member.memberships[0];
    const expired = membership ? membership.expiresAt < now : false;
    const graceEndsAt = membership
      ? new Date(membership.expiresAt.getTime() + membership.plan.gracePeriodDays * 86_400_000)
      : null;
    return {
      id: member.id,
      firstName: member.firstName,
      lastName: member.lastName,
      email: member.email,
      membershipStatus: !membership
        ? "NO_MEMBERSHIP"
        : expired || membership.status === MembershipStatus.OVERDUE
          ? "OVERDUE"
          : "ACTIVE",
      expiresAt: membership?.expiresAt ?? null,
      planName: membership?.plan.name ?? null,
      withinGracePeriod: Boolean(expired && graceEndsAt && graceEndsAt >= now),
    };
  }));
});

panelRouter.post("/members/:memberId/payments/cash", requireRoles(...panelRoles), async (request, response) => {
  const gymId = requireGym(request, response);
  if (!gymId) return;
  const memberId = request.params.memberId;
  if (typeof memberId !== "string") {
    response.status(400).json({ error: "Identificador de socio inválido" });
    return;
  }
  const member = await prisma.user.findFirst({
    where: { id: memberId, gymId, role: UserRole.SOCIO, isActive: true },
    select: { id: true, email: true, firstName: true },
  });
  if (!member) {
    response.status(404).json({ error: "Socio no encontrado en este gimnasio" });
    return;
  }
  const membership = await prisma.membership.findFirst({
    where: { userId: member.id, gymId },
    include: { plan: true },
    orderBy: { createdAt: "desc" },
  });
  if (!membership) {
    response.status(409).json({ error: "El socio todavía no tiene una membresía asignada" });
    return;
  }

  const paidAt = new Date();
  const startsAt = membership.expiresAt > paidAt ? membership.expiresAt : paidAt;
  const expiresAt = new Date(startsAt.getTime() + membership.plan.durationDays * 86_400_000);
  const result = await prisma.$transaction(async (transaction) => {
    const payment = await transaction.payment.create({
      data: {
        gymId,
        membershipId: membership.id,
        amount: membership.plan.price,
        method: PaymentMethod.CASH,
        status: PaymentStatus.APPROVED,
        planDurationDays: membership.plan.durationDays,
        paidAt,
      },
      select: { id: true, amount: true, paidAt: true, status: true },
    });
    const updatedMembership = await transaction.membership.update({
      where: { id: membership.id },
      data: { startsAt, expiresAt, status: MembershipStatus.ACTIVE },
      select: { id: true, expiresAt: true, status: true },
    });
    return { payment, membership: updatedMembership };
  });
  const gym = await prisma.gym.findUnique({ where: { id: gymId }, select: { name: true } });
  void sendPaymentConfirmedEmail({
    to: member.email,
    firstName: member.firstName,
    gymName: gym?.name ?? "Tu gimnasio",
    planName: membership.plan.name,
    amount: Number(result.payment.amount),
    expiresAt: result.membership.expiresAt.toISOString(),
  });
  response.status(201).json(result);
});

panelRouter.post("/members/:memberId/membership", requireRoles(UserRole.PROPIETARIO), async (request, response) => {
  const gymId = requireGym(request, response);
  if (!gymId) return;
  const memberId = request.params.memberId;
  if (typeof memberId !== "string") {
    response.status(400).json({ error: "Identificador de socio inválido" });
    return;
  }
  const parsed = z.object({ planId: z.string().min(1) }).safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: "Seleccioná un plan para el socio" });
    return;
  }
  const [member, plan] = await Promise.all([
    prisma.user.findFirst({ where: { id: memberId, gymId, role: UserRole.SOCIO, isActive: true }, select: { id: true, email: true, firstName: true } }),
    prisma.plan.findFirst({ where: { id: parsed.data.planId, gymId, isActive: true } }),
  ]);
  if (!member) {
    response.status(404).json({ error: "Socio no encontrado en este gimnasio" });
    return;
  }
  if (!plan) {
    response.status(404).json({ error: "Plan activo no encontrado en este gimnasio" });
    return;
  }

  const now = new Date();
  const currentMembership = await prisma.membership.findFirst({
    where: { gymId, userId: member.id, status: MembershipStatus.ACTIVE, expiresAt: { gt: now } },
    select: { id: true },
  });
  if (currentMembership) {
    response.status(409).json({ error: "El socio ya tiene una membresía vigente" });
    return;
  }

  const expiresAt = new Date(now.getTime() + plan.durationDays * 86_400_000);
  const result = await prisma.$transaction(async (transaction) => {
    await transaction.membership.updateMany({
      where: { gymId, userId: member.id, status: { in: [MembershipStatus.ACTIVE, MembershipStatus.OVERDUE] } },
      data: { status: MembershipStatus.CANCELLED },
    });
    const membership = await transaction.membership.create({
      data: { gymId, userId: member.id, planId: plan.id, startsAt: now, expiresAt, status: MembershipStatus.ACTIVE },
      select: { id: true, startsAt: true, expiresAt: true, status: true, planId: true },
    });
    const payment = await transaction.payment.create({
      data: {
        gymId,
        membershipId: membership.id,
        amount: plan.price,
        method: PaymentMethod.CASH,
        status: PaymentStatus.APPROVED,
        planDurationDays: plan.durationDays,
        paidAt: now,
      },
      select: { id: true, amount: true, method: true, status: true, paidAt: true },
    });
    return { membership, payment };
  });
  const gym = await prisma.gym.findUnique({ where: { id: gymId }, select: { name: true } });
  void sendPaymentConfirmedEmail({
    to: member.email,
    firstName: member.firstName,
    gymName: gym?.name ?? "Tu gimnasio",
    planName: plan.name,
    amount: Number(result.payment.amount),
    expiresAt: result.membership.expiresAt.toISOString(),
  });
  response.status(201).json(result);
});

panelRouter.get("/members/:memberId/payments", requireRoles(...panelRoles), async (request, response) => {
  const gymId = requireGym(request, response);
  if (!gymId) return;
  const memberId = request.params.memberId;
  if (typeof memberId !== "string") {
    response.status(400).json({ error: "Identificador de socio inválido" });
    return;
  }
  const member = await prisma.user.findFirst({ where: { id: memberId, gymId, role: UserRole.SOCIO }, select: { id: true } });
  if (!member) {
    response.status(404).json({ error: "Socio no encontrado en este gimnasio" });
    return;
  }
  const payments = await prisma.payment.findMany({
    where: { gymId, membership: { userId: member.id, gymId } },
    select: {
      id: true,
      amount: true,
      method: true,
      status: true,
      planDurationDays: true,
      paidAt: true,
      createdAt: true,
      membership: { select: { plan: { select: { name: true } } } },
    },
    orderBy: { createdAt: "desc" },
  });
  response.json(payments);
});

panelRouter.get("/dashboard/metrics", requireRoles(...panelRoles), async (request, response) => {
  const gymId = requireGym(request, response);
  if (!gymId) return;

  const [totalMembers, memberships] = await Promise.all([
    prisma.user.count({ where: { gymId, role: UserRole.SOCIO, isActive: true } }),
    prisma.membership.findMany({
      where: { gymId, user: { role: UserRole.SOCIO, isActive: true } },
      orderBy: { createdAt: "desc" },
      distinct: ["userId"],
      include: { plan: { select: { gracePeriodDays: true } } },
    }),
  ]);
  const now = new Date();
  let activeMembers = 0;
  let overdueMembers = 0;
  let withinGracePeriod = 0;

  for (const membership of memberships) {
    if (membership.expiresAt >= now && membership.status === MembershipStatus.ACTIVE) {
      activeMembers += 1;
    } else {
      overdueMembers += 1;
      const graceEndsAt = new Date(
        membership.expiresAt.getTime() + membership.plan.gracePeriodDays * 86_400_000,
      );
      if (graceEndsAt >= now) withinGracePeriod += 1;
    }
  }

  response.json({
    totalMembers,
    activeMembers,
    overdueMembers,
    withinGracePeriod,
  });
});