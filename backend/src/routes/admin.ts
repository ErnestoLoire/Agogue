import { GymPlanTier, GymSubscriptionStatus } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { requireRoles } from "../middleware/auth";

export const adminRouter = Router();

adminRouter.get("/gyms", requireRoles("SUPER_ADMIN"), async (_request, response) => {
  const now = new Date();
  const gyms = await prisma.gym.findMany({ orderBy: { createdAt: "desc" } });
  response.json(
    gyms.map((gym) => {
      const periodEnd = gym.subscriptionStatus === "FREE_TRIAL"
        ? gym.trialEndsAt
        : gym.subscriptionEndsAt ?? gym.trialEndsAt;
      return {
        id: gym.id,
        name: gym.name,
        slug: gym.slug,
        address: gym.address,
        subscriptionPlan: gym.subscriptionPlan,
        subscriptionStatus: gym.subscriptionStatus,
        trialEndsAt: gym.trialEndsAt,
        subscriptionEndsAt: gym.subscriptionEndsAt,
        bonusDays: gym.bonusDays,
        daysRemaining: Math.max(0, Math.ceil((periodEnd.getTime() - now.getTime()) / 86_400_000)),
      };
    }),
  );
});

const patchSchema = z.object({
  subscriptionPlan: z.nativeEnum(GymPlanTier).optional(),
  status: z.enum(["FREE_TRIAL", "ACTIVE", "ACTIVO", "SUSPENDED", "SUSPENDIDO", "EXPIRED"]).optional(),
  extendDays: z.number().int().min(1).max(3650).optional(),
}).refine((value) => Object.keys(value).length > 0, "Debe enviarse al menos un cambio");

adminRouter.patch("/gyms/:id", requireRoles("SUPER_ADMIN"), async (request, response) => {
  const gymId = request.params.id;
  if (typeof gymId !== "string") {
    response.status(400).json({ error: "Identificador de gimnasio inválido" });
    return;
  }

  const parsed = patchSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: "Cambios inválidos", details: parsed.error.flatten() });
    return;
  }

  const gym = await prisma.gym.findUnique({ where: { id: gymId } });
  if (!gym) {
    response.status(404).json({ error: "Gimnasio no encontrado" });
    return;
  }

  const { subscriptionPlan, status, extendDays } = parsed.data;
  const normalizedStatus = status === "ACTIVO"
    ? "ACTIVE"
    : status === "SUSPENDIDO"
      ? "SUSPENDED"
      : status;
  const nextStatus: GymSubscriptionStatus | undefined = normalizedStatus as GymSubscriptionStatus | undefined;
  const data: {
    subscriptionPlan?: GymPlanTier;
    subscriptionStatus?: GymSubscriptionStatus;
    trialEndsAt?: Date;
    subscriptionEndsAt?: Date;
    bonusDays?: { increment: number };
  } = {};

  if (subscriptionPlan) {
    data.subscriptionPlan = subscriptionPlan;
  }
  if (nextStatus) data.subscriptionStatus = nextStatus;

  if (extendDays) {
    const now = new Date();
    const currentEnd = gym.subscriptionStatus === "FREE_TRIAL"
      ? gym.trialEndsAt
      : gym.subscriptionEndsAt ?? gym.trialEndsAt;
    const newEnd = new Date(Math.max(now.getTime(), currentEnd.getTime()) + extendDays * 86_400_000);
    if ((subscriptionPlan ?? gym.subscriptionPlan) === "FREE_TRIAL") data.trialEndsAt = newEnd;
    else data.subscriptionEndsAt = newEnd;
    data.bonusDays = { increment: extendDays };
  }

  const updated = await prisma.$transaction(async (transaction) => {
    const updatedGym = await transaction.gym.update({
      where: { id: gym.id },
      data,
      select: {
        id: true,
        name: true,
        slug: true,
        subscriptionPlan: true,
        subscriptionStatus: true,
        trialEndsAt: true,
        subscriptionEndsAt: true,
        bonusDays: true,
      },
    });

    if (status && nextStatus !== gym.subscriptionStatus) {
      await transaction.saasSubscriptionEvent.create({
        data: {
          gymId: gym.id,
          actorUserId: request.authUser!.id,
          eventType: "STATUS_CHANGED",
          previousPlanId: gym.saasPlanId,
          newPlanId: gym.saasPlanId,
          previousStatus: gym.subscriptionStatus,
          newStatus: nextStatus,
        },
      });
    }

    if (extendDays) {
      await transaction.saasSubscriptionEvent.create({
        data: {
          gymId: gym.id,
          actorUserId: request.authUser!.id,
          eventType: "BONUS_DAYS_GRANTED",
          previousPlanId: gym.saasPlanId,
          newPlanId: gym.saasPlanId,
          previousStatus: gym.subscriptionStatus,
          newStatus: nextStatus ?? gym.subscriptionStatus,
          note: `Se otorgaron ${extendDays} días de bonificación`,
        },
      });
    }

    return updatedGym;
  });
  response.json({ gym: updated });
});